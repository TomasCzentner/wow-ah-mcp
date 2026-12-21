// actualizar_desde_foto.mjs -- Genera SQL incremental delta-only para Cloudflare D1 desde un .json.gz horario de subasta.
// Autocontenido para poder correr en GitHub Actions sin dependencias externas ni datos privados.
// Uso: node scripts/actualizar_desde_foto.mjs --foto <ruta.json.gz> [--market <market_id>] [--salida <ruta.sql>]

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const DEFAULT_MARKET_ID = 'forever-us-alliance-110';

const EXTRA_PATRONES = String(process.env.PRIVATE_PII_PATTERNS || '')
  .split(',')
  .map(s => s.trim().toLowerCase())
  .filter(Boolean);

const PATRONES_PROHIBIDOS = [
  'example-private-char',
  'private-account-dump',
  ...EXTRA_PATRONES,
];

export function sanearSqlPublico(texto) {
  const bajo = String(texto || '').toLowerCase();
  for (const pat of PATRONES_PROHIBIDOS) {
    if (bajo.includes(pat)) {
      throw new Error(`Privacy check failed in generated SQL: "${pat}"`);
    }
  }
  return texto;
}

export function inferirMarketId(fotoCompacta, explicitMarket = null) {
  if (explicitMarket && /^[a-z0-9-]+$/i.test(String(explicitMarket).trim())) {
    return String(explicitMarket).trim();
  }
  const casa = Number(fotoCompacta?.casa || 110);
  const map = {
    110: 'forever-us-alliance-110',
    113: 'forever-us-horde-113',
    111: 'forever-us-alliance-111',
    114: 'forever-us-horde-114',
    116: 'forever-us-neutral-116',
  };
  return map[casa] || DEFAULT_MARKET_ID;
}

export function descompactarFoto(x) {
  if (!x || !Array.isArray(x.it) || !Array.isArray(x.un) || !Array.isArray(x.c)) {
    throw new Error('Invalid compact snapshot format');
  }
  if (x.it.length !== x.un.length || x.it.length !== x.c.length) {
    throw new Error('Mismatched column lengths in compact snapshot');
  }
  const pubs = [];
  let item = 0;
  let unidad = 0;
  for (let i = 0; i < x.it.length; i++) {
    if (typeof x.it[i] !== 'number' || typeof x.un[i] !== 'number' || typeof x.c[i] !== 'number' || (x.b?.[i] != null && typeof x.b[i] !== 'number')) {
      throw new Error(`Non-integer value at snapshot row ${i}`);
    }
    const dIt = x.it[i];
    const dUn = x.un[i];
    const cant = x.c[i];
    const banda = x.b?.[i] ?? 0;
    if (!Number.isSafeInteger(dIt) || !Number.isSafeInteger(dUn) || !Number.isSafeInteger(cant) || !Number.isSafeInteger(banda)) {
      throw new Error(`Non-integer value at snapshot row ${i}`);
    }
    const mismo = i > 0 && dIt === 0;
    item += dIt;
    unidad = mismo ? unidad + dUn : dUn;
    if (!Number.isSafeInteger(item) || !Number.isSafeInteger(unidad)) {
      throw new Error(`Unsafe integer overflow at snapshot row ${i}`);
    }
    pubs.push({ item, unidad, banda, cant });
  }
  const t = Number(x.t || 0);
  const casa = Number(x.casa ?? 110);
  const publicaciones = Number(x.publicaciones ?? pubs.length);
  if (!Number.isFinite(t) || t < 1577836800 || t > 4102444800 || !Number.isSafeInteger(casa) || !Number.isFinite(publicaciones)) {
    throw new Error('Invalid snapshot header metadata');
  }
  return { t, casa, publicaciones, pubs };
}

export function generarSqlDesdeFoto(fotoCompacta, { marketId = null } = {}) {
  const { t, casa, publicaciones, pubs } = descompactarFoto(fotoCompacta);
  if (!t || t <= 0) throw new Error('Invalid snapshot timestamp');
  const mId = inferirMarketId(fotoCompacta, marketId);
  const tRound = Math.round(t);
  const pubsRound = Math.round(publicaciones);

  const porItem = new Map();
  for (const p of pubs) {
    if (!p.item || p.item <= 0 || !p.unidad || p.unidad <= 0 || !p.cant || p.cant <= 0) continue;
    const prev = porItem.get(p.item);
    if (!prev) {
      porItem.set(p.item, { min: p.unidad, pub: p.cant });
    } else {
      if (p.unidad < prev.min) prev.min = p.unidad;
      prev.pub += p.cant;
    }
  }

  const iso = new Date(tRound * 1000).toISOString();
  const diaIso = iso.slice(0, 10);
  const bloqueIdx = Math.floor(((new Date(tRound * 1000).getUTCHours() + 21) % 24) / 3);
  const bloqueInit = JSON.stringify(Array.from({ length: 8 }, (_, idx) => (idx === bloqueIdx ? 1 : 0)));
  const stmts = [
    `INSERT OR REPLACE INTO meta_estado (market_id, clave, valor) VALUES ('${mId}', 'casa', '${Math.round(casa)}');`,
    `INSERT OR REPLACE INTO meta_estado (market_id, clave, valor) VALUES ('${mId}', 'ultima_foto_t', '${tRound}');`,
    `INSERT OR REPLACE INTO meta_estado (market_id, clave, valor) VALUES ('${mId}', 'ultima_hora_iso', '${iso}');`,
    `INSERT OR REPLACE INTO meta_estado (market_id, clave, valor) VALUES ('${mId}', 'publicaciones', '${pubsRound}');`,
    `INSERT OR REPLACE INTO meta_estado (market_id, clave, valor) VALUES ('${mId}', 'items_total', '${porItem.size}');`,
    `UPDATE markets SET publicaciones = ${pubsRound}, items_activos = ${porItem.size}, ultima_foto_t = ${tRound}, ultima_hora_iso = '${iso}', updated_at = ${tRound} WHERE market_id = '${mId}';`,
    `INSERT INTO mercado_resumen_dia (market_id, dia, indice, publicaciones, ventas_totales, oro_total, fotos) VALUES ('${mId}', '${diaIso}', 100.0, ${pubsRound}, 0, 0, 1) ON CONFLICT(market_id, dia) DO UPDATE SET publicaciones = excluded.publicaciones, fotos = COALESCE(mercado_resumen_dia.fotos, 0) + 1;`,
  ];

  // Upsert estrictamente delta-only con fallback en item_catalogo para items exclusivos de Horde/Normal
  for (const [itemId, agg] of porItem) {
    const idRound = Math.round(itemId);
    const minRound = Math.round(agg.min);
    const pubRound = Math.round(agg.pub);
    stmts.push(
      `INSERT OR IGNORE INTO item_catalogo (item_id, nombre, sector) VALUES (${idRound}, 'Item #${idRound}', 'Equipo y Otros');`
    );
    stmts.push(
      `INSERT INTO items_mercado (market_id, item_id, nombre, sector, precio_min, publicadas, ventas_24h, vencidas_24h, oro_24h, ventas_4h, reset_falso, senal, actualizado_t) `
      + `SELECT '${mId}', c.item_id, c.nombre, c.sector, ${minRound}, ${pubRound}, 0, 0, 0, 0, 0, 'ESTABLE', ${tRound} `
      + `FROM item_catalogo c WHERE c.item_id = ${idRound} `
      + `ON CONFLICT(market_id, item_id) DO UPDATE SET `
      + `precio_min = excluded.precio_min, `
      + `publicadas = excluded.publicadas, `
      + `ventas_4h = CASE WHEN excluded.actualizado_t > items_mercado.actualizado_t THEN ROUND(COALESCE(items_mercado.ventas_4h, 0) * 0.75 + MAX(0, COALESCE(items_mercado.publicadas, excluded.publicadas) - excluded.publicadas)) ELSE items_mercado.ventas_4h END, `
      + `delta_7d = CASE WHEN items_mercado.precio_med_7d > 0 THEN ROUND(((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d, 2) ELSE items_mercado.delta_7d END, `
      + `reset_falso = CASE `
      + `WHEN items_mercado.precio_med_7d > 0 AND (((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d) >= 500 THEN 1 `
      + `WHEN items_mercado.precio_med_7d > 0 AND (((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d) >= 200 AND items_mercado.ventas_4h <= 1 THEN 1 `
      + `WHEN items_mercado.precio_med_7d > 0 AND (((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d) < 80 THEN 0 `
      + `ELSE items_mercado.reset_falso END, `
      + `senal = CASE `
      + `WHEN (items_mercado.precio_med_7d > 0 AND (((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d) >= 500) THEN 'RESET_FALSO' `
      + `WHEN (items_mercado.precio_med_7d > 0 AND (((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d) >= 200 AND items_mercado.ventas_4h <= 1) THEN 'RESET_FALSO' `
      + `WHEN (CASE WHEN items_mercado.precio_med_7d > 0 AND (((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d) < 80 THEN 0 ELSE items_mercado.reset_falso END) = 1 THEN 'RESET_FALSO' `
      + `WHEN items_mercado.precio_med_7d > 0 AND (((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d) <= -15 AND items_mercado.ventas_24h >= 3 THEN 'VALLE' `
      + `WHEN items_mercado.precio_med_7d > 0 AND (((excluded.precio_min - items_mercado.precio_med_7d) * 100.0) / items_mercado.precio_med_7d) >= 15 AND items_mercado.ventas_24h >= 3 THEN 'PICO' `
      + `ELSE 'ESTABLE' END, `
      + `actualizado_t = excluded.actualizado_t `
      + `WHERE items_mercado.actualizado_t <= excluded.actualizado_t;`
    );
  }

  // Poblar item_historia_dia.bloques_min para los items mas activos (top 1500 por publicadas) para mantener 3h blocks vivos sin inflar filas D1
  const topBloques = [...porItem.entries()]
    .filter(([, agg]) => agg.pub >= 3)
    .sort((a, b) => b[1].pub - a[1].pub)
    .slice(0, 1500);
  for (const [itemId, agg] of topBloques) {
    const idRound = Math.round(itemId);
    const minRound = Math.round(agg.min);
    const pubRound = Math.round(agg.pub);
    const initArr = bloqueInit.replace('1', String(minRound));
    stmts.push(
      `INSERT INTO item_historia_dia (market_id, item_id, dia, normal, minimo, maximo_min, apertura, cierre, publicadas, ventas, vencidas, oro_ventas, bloques_min, bloques_ventas) `
      + `VALUES ('${mId}', ${idRound}, '${diaIso}', ${minRound}, ${minRound}, ${minRound}, ${minRound}, ${minRound}, ${pubRound}, 0, 0, 0, '${initArr}', '[0,0,0,0,0,0,0,0]') `
      + `ON CONFLICT(market_id, item_id, dia) DO UPDATE SET `
      + `minimo = MIN(COALESCE(item_historia_dia.minimo, excluded.minimo), excluded.minimo), `
      + `maximo_min = MAX(COALESCE(item_historia_dia.maximo_min, excluded.maximo_min), excluded.maximo_min), `
      + `cierre = excluded.cierre, `
      + `publicadas = excluded.publicadas, `
      + `ventas = COALESCE(item_historia_dia.ventas, 0) + MAX(0, COALESCE(item_historia_dia.publicadas, excluded.publicadas) - excluded.publicadas), `
      + `oro_ventas = COALESCE(item_historia_dia.oro_ventas, 0) + (MAX(0, COALESCE(item_historia_dia.publicadas, excluded.publicadas) - excluded.publicadas) * excluded.minimo), `
      + `bloques_ventas = json_set(COALESCE(item_historia_dia.bloques_ventas, '[0,0,0,0,0,0,0,0]'), '$[${bloqueIdx}]', COALESCE(CAST(json_extract(COALESCE(item_historia_dia.bloques_ventas, '[0,0,0,0,0,0,0,0]'), '$[${bloqueIdx}]') AS INTEGER), 0) + MAX(0, COALESCE(item_historia_dia.publicadas, excluded.publicadas) - excluded.publicadas)), `
      + `bloques_min = json_set(COALESCE(item_historia_dia.bloques_min, '[0,0,0,0,0,0,0,0]'), '$[${bloqueIdx}]', `
      + `CASE WHEN CAST(json_extract(COALESCE(item_historia_dia.bloques_min, '[0,0,0,0,0,0,0,0]'), '$[${bloqueIdx}]') AS INTEGER) > 0 `
      + `THEN MIN(CAST(json_extract(COALESCE(item_historia_dia.bloques_min, '[0,0,0,0,0,0,0,0]'), '$[${bloqueIdx}]') AS INTEGER), excluded.minimo) `
      + `ELSE excluded.minimo END);`
    );
  }

  // Recomputar resumen diario (ventas_totales, oro_total, indice) y delta_24h desde item_historia_dia
  stmts.push(
    `UPDATE mercado_resumen_dia SET `
    + `ventas_totales = COALESCE((SELECT SUM(ventas) FROM item_historia_dia WHERE market_id = '${mId}' AND dia = '${diaIso}'), 0), `
    + `oro_total = COALESCE((SELECT SUM(oro_ventas) FROM item_historia_dia WHERE market_id = '${mId}' AND dia = '${diaIso}'), 0), `
    + `indice = COALESCE((SELECT ROUND((SUM(h.oro_ventas) * 100.0) / MAX(1, COALESCE((SELECT r0.oro_total FROM mercado_resumen_dia r0 WHERE r0.market_id = '${mId}' AND r0.oro_total > 0 AND r0.dia < '${diaIso}' ORDER BY r0.dia ASC LIMIT 1), SUM(h.oro_ventas))), 2) FROM item_historia_dia h WHERE h.market_id = '${mId}' AND h.dia = '${diaIso}'), 100.0) `
    + `WHERE market_id = '${mId}' AND dia = '${diaIso}';`
  );
  stmts.push(
    `UPDATE items_mercado SET `
    + `delta_24h = COALESCE((SELECT ROUND(((items_mercado.precio_min - y.minimo) * 100.0) / y.minimo, 2) FROM item_historia_dia y WHERE y.market_id = '${mId}' AND y.item_id = items_mercado.item_id AND y.dia = date('${diaIso}', '-1 day') AND y.minimo > 0), delta_24h), `
    + `ventas_24h = MAX(ventas_24h, COALESCE((SELECT t.ventas FROM item_historia_dia t WHERE t.market_id = '${mId}' AND t.item_id = items_mercado.item_id AND t.dia = '${diaIso}'), 0)), `
    + `oro_24h = MAX(oro_24h, COALESCE((SELECT t.oro_ventas FROM item_historia_dia t WHERE t.market_id = '${mId}' AND t.item_id = items_mercado.item_id AND t.dia = '${diaIso}'), 0)) `
    + `WHERE market_id = '${mId}';`
  );

  // Marcar agotados (publicadas = 0) y cumplir retencion <= 30 dias (incluye TTL 30d en mcp_uso)
  stmts.push(`UPDATE items_mercado SET publicadas = 0, actualizado_t = ${tRound} WHERE market_id = '${mId}' AND actualizado_t < ${tRound} AND publicadas > 0;`);
  stmts.push(`DELETE FROM items_mercado WHERE market_id = '${mId}' AND actualizado_t < strftime('%s', 'now', '-30 days');`);
  stmts.push(`DELETE FROM item_historia_dia WHERE market_id = '${mId}' AND dia < date('now', '-30 days');`);
  stmts.push(`DELETE FROM mercado_resumen_dia WHERE market_id = '${mId}' AND dia < date('now', '-30 days');`);
  stmts.push(`DELETE FROM mcp_uso WHERE t < strftime('%s', 'now', '-30 days');`);

  const sql = sanearSqlPublico(stmts.join('\n'));
  return { sql, items: porItem.size, t: tRound, iso, publicaciones: pubsRound, market_id: mId };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const arg = k => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args[i + 1] : null;
  };
  const fotoPath = arg('foto');
  if (!fotoPath) {
    console.error('Uso: node actualizar_desde_foto.mjs --foto <archivo.json.gz> [--market <market_id>] [--salida <ruta.sql>]');
    process.exit(1);
  }
  const raw = fs.readFileSync(fotoPath);
  const jsonStr = fotoPath.endsWith('.gz') ? zlib.gunzipSync(raw).toString('utf8') : raw.toString('utf8');
  const res = generarSqlDesdeFoto(JSON.parse(jsonStr), { marketId: arg('market') });
  const salida = arg('salida') || path.join(os.tmpdir(), `wow-czai-update-${res.market_id}.sql`);
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  fs.writeFileSync(salida, res.sql, 'utf8');
  console.log(`[OK] SQL delta-only generado (${res.market_id}): ${res.items} items (${res.iso}) -> ${salida}`);
}
