// generar_market_data_lua.mjs -- Generates compact MarketData_<house>.lua files for WowAhCompanion from wow.czai.dev.
// 100% public aggregated Blizzard API snapshots (<= 30 days ToS), zero secrets, zero PII.
// Usage: node scripts/generar_market_data_lua.mjs [--base https://wow.czai.dev] [--out addon/WowAhCompanion]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const BASE_DEFAULT = 'https://wow.czai.dev';
const OUT_DEFAULT = path.join(AQUI, '..', 'addon', 'WowAhCompanion');

export const HOUSES = [
  { market_id: 'forever-us-alliance-110', house_id: 110, label: 'US PvP Alliance' },
  { market_id: 'forever-us-horde-113', house_id: 113, label: 'US PvP Horde' },
  { market_id: 'forever-us-alliance-111', house_id: 111, label: 'US Normal Alliance' },
  { market_id: 'forever-us-horde-114', house_id: 114, label: 'US Normal Horde' },
];

export function escapeLuaString(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n]/g, ' ');
}

export function buildMarketLua(payload, houseInfo) {
  const updated = Math.floor(Date.now() / 1000);
  const items = Array.isArray(payload?.items) ? payload.items : [];
  const lines = [
    `-- Auto-generated MarketData for ${houseInfo.label} (House ${houseInfo.house_id})`,
    `-- Source: ${payload?.fuente || 'Blizzard Game Data API'} via wow.czai.dev (<= 30d rolling)`,
    'WowAhMarketDataByHouse = WowAhMarketDataByHouse or {}',
    `WowAhMarketDataByHouse[${houseInfo.house_id}] = {`,
    `  _updated = ${updated},`,
    `  _market = "${escapeLuaString(houseInfo.market_id)}",`,
  ];
  for (const row of items) {
    const id = Number(row[0]);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    const name = String(row[1] || `Item #${id}`).replace(/\|/g, ' ').trim();
    const min = Math.round(Number(row[2] || 0));
    const med = Math.round(Number(row[3] || 0));
    const sig = String(row[4] || 'ESTABLE');
    const buy = String(row[5] || '-');
    const sell = String(row[6] || '-');
    const prices = Array.isArray(row[7]) ? row[7].join(',') : '';
    const blocks = Array.isArray(row[8]) ? row[8].join(',') : '';
    const compact = `${name}|${min}|${med}|${sig}|${buy}|${sell}|${prices}|${blocks}`;
    lines.push(`  [${id}] = "${escapeLuaString(compact)}",`);
  }
  lines.push('}');
  lines.push('');
  return { lua: lines.join('\n'), count: items.length };
}

export function formatFetchError(err) {
  if (!err) return 'unknown error';
  const msg = err?.message || String(err);
  const cause = err?.cause;
  if (!cause) return msg;
  const parts = [cause.code, cause.message].filter(Boolean);
  const detail = parts.length > 0 ? parts.join(' - ') : String(cause);
  return `${msg} (cause: ${detail})`;
}

export async function fetchJsonWithRetry(
  url,
  {
    retries = 4,
    baseDelayMs = 1500,
    timeoutMs = 20000,
    fetchImpl = fetch,
    sleepImpl = ms => new Promise(resolve => setTimeout(resolve, ms)),
  } = {}
) {
  const maxAttempts = Math.max(1, Number(retries) + 1);
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const signal =
      typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(timeoutMs)
        : undefined;
    try {
      const res = await fetchImpl(url, signal ? { signal } : {});
      if (res.ok) {
        return await res.json();
      }
      const err = new Error(`HTTP ${res.status} fetching ${url}`);
      err.status = res.status;
      if (res.status !== 429 && (res.status < 500 || res.status > 599)) {
        err.noRetry = true;
      }
      throw err;
    } catch (err) {
      if (err?.noRetry || attempt >= maxAttempts - 1) {
        throw err;
      }
      const delay = baseDelayMs * 2 ** attempt;
      console.warn(`[WARN] Retry ${attempt + 1}/${retries} for ${url} in ${delay}ms: ${formatFetchError(err)}`);
      await sleepImpl(delay);
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const arg = k => {
    const i = args.indexOf(`--${k}`);
    return i >= 0 ? args[i + 1] : null;
  };
  const baseUrl = (arg('base') || BASE_DEFAULT).replace(/\/+$/, '');
  const outDir = path.resolve(arg('out') || OUT_DEFAULT);
  fs.mkdirSync(outDir, { recursive: true });

  const stats = [];
  for (const h of HOUSES) {
    const url = `${baseUrl}/api/export/addon?market=${encodeURIComponent(h.market_id)}`;
    const data = await fetchJsonWithRetry(url);
    const { lua, count } = buildMarketLua(data, h);
    const filePath = path.join(outDir, `MarketData_${h.house_id}.lua`);
    fs.writeFileSync(filePath, lua, 'utf8');
    const kb = Math.round((Buffer.byteLength(lua, 'utf8') / 1024) * 10) / 10;
    stats.push({ house_id: h.house_id, items: count, kb, file: path.basename(filePath) });
    console.log(`[OK] ${path.basename(filePath)}: ${count} items (${kb} KB)`);
  }
  return stats;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => {
    console.error('[X]', formatFetchError(err));
    process.exit(1);
  });
}
