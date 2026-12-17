// verificar_publicable.mjs -- Scans the package for secrets, PII, local filesystem paths, emails, or emojis.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');
const IGNORAR_DIRS = new Set(['node_modules', '.wrangler', '.git']);
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico', '.gif', '.woff2']);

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
  { nombre: 'wrong_brand_wow_classic', re: /\b(?:WoW|World of Warcraft)\s+Classic\b|\bClassic\s+AH\b/i },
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

if (hallazgos.length) {
  console.error('[X] Publish safety scan failed:');
  for (const h of hallazgos) console.error('  -', h);
  process.exit(1);
}

console.log('[OK] verificar_publicable.mjs: 0 secrets, 0 PII, 0 local paths, 0 emojis.');
