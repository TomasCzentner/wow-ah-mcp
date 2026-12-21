// verificar_publicable.mjs -- Scans the package for secrets, PII, local paths, emojis, and CurseForge/Wago/Blizzard compliance.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');
const IGNORAR_DIRS = new Set(['node_modules', '.wrangler', '.git']);
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico', '.gif', '.woff2', '.zip']);
const FORBIDDEN_ADDON_EXTS = new Set(['.exe', '.dll', '.bat', '.ps1', '.sh', '.cmd', '.vbs', '.scr', '.msi']);

const EXTRA = String(process.env.PRIVATE_PII_PATTERNS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean)
  .map((pat, i) => ({ nombre: `env_pattern_${i + 1}`, re: new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }));

const PROHIBIDOS = [
  { nombre: 'win_user_path', re: /[A-Za-z]:\\Users\\[^\\\s]+/i },
  { nombre: 'win_dev_path', re: /[A-Za-z]:\\Projects\\[^\\\s]+/i },
  { nombre: 'unix_user_path', re: /\/Users\/[^/\s]+/i },
  { nombre: 'token_gh', re: /\bgh[pousr]_[A-Za-z0-9]{10,}/ },
  { nombre: 'secret_op', re: /\bop:\/\/[^\s"']+/i },
  { nombre: 'personal_email', re: /[A-Za-z0-9._%+-]+@(gmail|hotmail|yahoo|outlook)\.com/i },
  { nombre: 'emoji', re: /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u },
  { nombre: 'wrong_brand_wow_classic', re: /\b(?:WoW|World of Warcraft)\s+Classic\b|\bClassic\s+AH\b|\bClassic\s+Era\b|\b20th\s+Anniversary\b|\bSeason\s+of\s+Discovery\b|\bSoD\b/i },
  { nombre: 'wrong_realm_non_forever', re: /\b(?:Nightslayer|Dreamscythe|Spineshatter|Thunderstrike|Whitemane|Faerlina|Crusader\s+Strike|Living\s+Flame)\b/i },
  { nombre: 'hardcoded_tz_art', re: /\bART\b/ },
  { nombre: 'hardcoded_geo_tz', re: /\b(?:UTC-3|hora\s+AR|Argentina)\b/i },
  ...EXTRA,
];

function listarArchivos(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORAR_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listarArchivos(full));
    else out.push(full);
  }
  return out;
}

const hallazgos = [];
const warnings = [];
for (const file of listarArchivos(RAIZ)) {
  const rel = path.relative(RAIZ, file).replace(/\\/g, '/');
  if (rel === 'scripts/verificar_publicable.mjs') continue;
  if (BINARY_EXTS.has(path.extname(file).toLowerCase())) continue;
  const txt = fs.readFileSync(file, 'utf8');
  for (const rule of PROHIBIDOS) {
    if (rule.re.test(txt)) {
      hallazgos.push(`${rel}: matched rule "${rule.nombre}"`);
    }
  }
}

// CurseForge / Wago / Blizzard ToS Addon Compliance
const addonDir = path.join(RAIZ, 'addon', 'WowAhCompanion');
if (fs.existsSync(addonDir)) {
  for (const file of listarArchivos(addonDir)) {
    const ext = path.extname(file).toLowerCase();
    const rel = path.relative(RAIZ, file).replace(/\\/g, '/');
    if (FORBIDDEN_ADDON_EXTS.has(ext)) {
      hallazgos.push(`${rel}: forbidden executable/script extension "${ext}"`);
    }
    if (ext === '.lua') {
      const luaTxt = fs.readFileSync(file, 'utf8');
      if (/\b(?:loadstring|RunScript)\s*\(/i.test(luaTxt)) {
        hallazgos.push(`${rel}: forbidden dynamic Lua execution (loadstring/RunScript)`);
      }
    }
  }

  const tocPath = path.join(addonDir, 'WowAhCompanion.toc');
  if (!fs.existsSync(tocPath)) {
    hallazgos.push('addon/WowAhCompanion/WowAhCompanion.toc: missing .toc file');
  } else {
    const toc = fs.readFileSync(tocPath, 'utf8');
    if (!/^##\s*Interface:\s*16001\b/m.test(toc)) {
      hallazgos.push('WowAhCompanion.toc: must declare "## Interface: 16001" for WoW Forever');
    }
    const entries = toc.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    for (const ent of entries) {
      if (!fs.existsSync(path.join(addonDir, ent))) {
        hallazgos.push(`WowAhCompanion.toc: listed file "${ent}" not found in addon/WowAhCompanion/`);
      }
    }
  }
}

// Validate CurseForge / Wago listing copy
const listingPath = path.join(RAIZ, 'docs', 'LISTING_CURSEFORGE_WAGO.md');
if (fs.existsSync(listingPath)) {
  const listing = fs.readFileSync(listingPath, 'utf8');
  if (!listing.includes('/wowah')) {
    hallazgos.push('docs/LISTING_CURSEFORGE_WAGO.md: must document /wowah command');
  }
  const paras = listing.split(/\r?\n\r?\n/).map(p => p.trim()).filter(p => p && !p.startsWith('#'));
  if (paras[0] && /https?:\/\//i.test(paras[0])) {
    hallazgos.push('docs/LISTING_CURSEFORGE_WAGO.md: external links must be at the bottom, never in the first paragraph');
  }
  if (!listing.includes('https://wow.czai.dev')) {
    hallazgos.push('docs/LISTING_CURSEFORGE_WAGO.md: missing footer link to https://wow.czai.dev');
  }
}

// Optional --zip <path> audit
const zipIdx = process.argv.indexOf('--zip');
if (zipIdx >= 0 && process.argv[zipIdx + 1]) {
  const zipPath = path.resolve(process.argv[zipIdx + 1]);
  if (!fs.existsSync(zipPath)) {
    hallazgos.push(`Zip not found: ${zipPath}`);
  } else {
    const mb = fs.statSync(zipPath).size / (1024 * 1024);
    if (mb > 100) hallazgos.push(`Zip exceeds 100 MB CurseForge/Wago limit (${mb.toFixed(2)} MB)`);
    else if (mb > 10) warnings.push(`Zip exceeds 10 MB soft threshold (${mb.toFixed(2)} MB)`);
    const names = listarEntradasZip(zipPath);
    for (const name of names) {
      const ext = path.extname(name).toLowerCase();
      if (FORBIDDEN_ADDON_EXTS.has(ext)) {
        hallazgos.push(`Zip contains forbidden file: ${name}`);
      }
    }
  }
}

function listarEntradasZip(zipPath) {
  const buf = fs.readFileSync(zipPath);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error(`Invalid zip (EOCD not found): ${zipPath}`);
  const total = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let k = 0; k < total; k++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error(`Invalid zip CD header at ${pos}`);
    const nLen = buf.readUInt16LE(pos + 28);
    const eLen = buf.readUInt16LE(pos + 30);
    const cLen = buf.readUInt16LE(pos + 32);
    out.push(buf.subarray(pos + 46, pos + 46 + nLen).toString('utf8'));
    pos += 46 + nLen + eLen + cLen;
  }
  return out;
}

// D-012 GitHub Actions workflow YAML & expression lint (prevents 0.0s parse failures)
const wfDir = path.join(RAIZ, '.github', 'workflows');
if (fs.existsSync(wfDir)) {
  for (const f of fs.readdirSync(wfDir).filter((n) => /\.(yml|yaml)$/i.test(n))) {
    const wfPath = path.join(wfDir, f);
    const wfText = fs.readFileSync(wfPath, 'utf8');
    if (/\t/.test(wfText)) {
      hallazgos.push(`.github/workflows/${f}: contains tab character (invalid YAML)`);
    }
    if (!/^on:/m.test(wfText) || !/^jobs:/m.test(wfText)) {
      hallazgos.push(`.github/workflows/${f}: missing top-level 'on:' or 'jobs:' key`);
    }
    if (/^\s+if:\s*.*\bsecrets\./m.test(wfText)) {
      hallazgos.push(`.github/workflows/${f}: invalid 'secrets.*' inside 'if:' expression (expose via job env:)`);
    }
  }
}

for (const w of warnings) console.warn('[!]', w);
if (hallazgos.length) {
  console.error('[X] Publish & Compliance scan failed:');
  for (const h of hallazgos) console.error('  -', h);
  process.exit(1);
}

console.log('[OK] verificar_publicable.mjs: 0 secrets, 0 PII, 0 local paths, 0 emojis, CurseForge/Wago/Blizzard compliance OK.');
