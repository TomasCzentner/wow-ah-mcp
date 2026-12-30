// fetch_blizzard_snapshot.mjs -- Hourly Blizzard Game Data API snapshot fetcher (0 PII, 0 secrets in repo).
// Usage: node scripts/fetch_blizzard_snapshot.mjs --nube <dir> [--casa 110] [--ruleset 1] [--region us]

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const DEFAULT_CLIENT_ID = '5629db211aec46509e2645fa485435ac';
const FUENTE = 'Auction data from the Blizzard Entertainment Game Data API';
const BANDA = { SHORT: 1, MEDIUM: 2, LONG: 3, VERY_LONG: 4 };

export function publicaciones(auctions = [], commodities = []) {
  const out = [];
  for (const a of auctions) {
    if (!a?.item?.id || !a.buyout || !a.quantity) continue;
    out.push({
      item: a.item.id,
      unidad: Math.floor(a.buyout / a.quantity),
      cant: a.quantity,
      banda: BANDA[a.time_left] ?? 9,
    });
  }
  for (const a of commodities) {
    if (!a?.item?.id || !a.unit_price || !a.quantity) continue;
    out.push({
      item: a.item.id,
      unidad: a.unit_price,
      cant: a.quantity,
      banda: BANDA[a.time_left] ?? 9,
    });
  }
  return out;
}

export function compactar(pubs, t, casa = 110) {
  const g = new Map();
  for (const x of pubs) {
    const k = `${x.item}|${x.unidad}|${x.banda}`;
    g.set(k, (g.get(k) || 0) + x.cant);
  }
  const filas = [...g]
    .map(([k, cant]) => [...k.split('|').map(Number), cant])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const it = [];
  const un = [];
  const b = [];
  const c = [];
  filas.forEach(([item, unidad, banda, cant], i) => {
    const mismo = i > 0 && filas[i - 1][0] === item;
    it.push(i ? item - filas[i - 1][0] : item);
    un.push(mismo ? unidad - filas[i - 1][1] : unidad);
    b.push(banda);
    c.push(cant);
  });
  return { v: 2, casa: Number(casa || 110), t, publicaciones: pubs.length, fuente: FUENTE, it, un, b, c };
}

export function nombreNube(t) {
  const d = new Date(t * 1000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `subasta-${yyyy}-${mm}-${dd}-${hh}${mi}`;
}

export function escribirNube(c, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const nombre = nombreNube(c.t);
  const archivo = path.join(dir, `${nombre}.json.gz`);
  fs.writeFileSync(archivo, zlib.gzipSync(JSON.stringify(c), { level: 9 }));
  return {
    ok: true,
    nombre,
    archivo,
    bytes: fs.statSync(archivo).size,
    filas: c.it.length,
    publicaciones: c.publicaciones,
  };
}

async function fetchToken(clientId, clientSecret) {
  const r = await fetch('https://oauth.battle.net/token', {
    method: 'POST',
    body: 'grant_type=client_credentials',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
    },
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 401) throw new Error('HTTP 401 from Blizzard OAuth: BLIZZARD_SECRET expired or invalid');
  if (!r.ok) throw new Error(`HTTP ${r.status} from Blizzard OAuth`);
  const data = await r.json();
  return data.access_token;
}

async function fetchApiJson(tok, ruta, region = 'us') {
  const reg = String(region || 'us').toLowerCase() === 'eu' ? 'eu' : 'us';
  for (let i = 0; i < 3; i += 1) {
    const r = await fetch(
      `https://${reg}.api.blizzard.com${ruta}?namespace=dynamic-forever-${reg}&locale=en_US`,
      {
        headers: { Authorization: `Bearer ${tok}` },
        signal: AbortSignal.timeout(30000),
      }
    );
    if (r.ok) return { json: await r.json(), modificado: r.headers.get('last-modified') };
    if (r.status !== 429 && r.status < 500) throw new Error(`${ruta}: HTTP ${r.status}`);
    await new Promise(ok => setTimeout(ok, 5000 * (i + 1)));
  }
  throw new Error(`${ruta}: failed after 3 attempts`);
}

export async function nube(dir, { casa = 110, ruleset = 1, region = 'us' } = {}) {
  const clientSecret = (process.env.BLIZZARD_SECRET || '').trim();
  if (!clientSecret) {
    throw new Error('Missing BLIZZARD_SECRET environment variable');
  }
  const clientId = (process.env.BLIZZARD_CLIENT_ID || DEFAULT_CLIENT_ID).trim();
  const tok = await fetchToken(clientId, clientSecret);
  const a = await fetchApiJson(tok, `/data/wow/ruleset/${ruleset}/auctions/${casa}`, region);
  const c = await fetchApiJson(tok, `/data/wow/ruleset/${ruleset}/auctions/${casa}/commodities`, region);
  const t = Math.floor(Date.parse(a.modificado || '') / 1000) || Math.floor(Date.now() / 1000);
  return escribirNube(compactar(publicaciones(a.json.auctions, c.json.auctions), t, casa), dir);
}

async function main() {
  const args = process.argv.slice(2);
  const arg = k => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args[i + 1] : null;
  };
  const dir = arg('nube');
  if (!dir) {
    throw new Error('Usage: node scripts/fetch_blizzard_snapshot.mjs --nube <dir> [--casa 110] [--ruleset 1] [--region us]');
  }
  const casa = Number(arg('casa') || 110);
  const ruleset = Number(arg('ruleset') || 1);
  const region = arg('region') || 'us';
  const res = await nube(dir, { casa, ruleset, region });
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `nombre=${res.nombre}\n`);
  }
  console.log(JSON.stringify(res));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => {
    console.error('[X]', err?.message || err);
    process.exit(1);
  });
}
