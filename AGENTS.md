# AGENTS.md

Technical map for coding agents working on `wow-ah-mcp`.

## Repository Layout
- `README.md`, `ARCHITECTURE.md`, `SECURITY.md`, `CONTRIBUTING.md`: Project overview, design decisions, privacy policy, and contribution guide.
- `src/index.js`: Cloudflare Worker entry point (REST `/api/*`, Streamable HTTP `/mcp`, `/llms.txt`, static assets).
- `src/markets.js`: Declarative Multi-AH registry (`DEFAULT_MARKET_ID`, `MARKETS`, `resolveMarketOrDefault`).
- `schema.sql` & `migrations/001-multi-ah.sql`: Cloudflare D1 schema (`<= 30`-day rolling retention, no `BEGIN/COMMIT` in wrangler `--file` scripts).
- `scripts/actualizar_desde_foto.mjs`: Converts compact Blizzard API hourly `.json.gz` snapshots into delta-only D1 SQL per `market_id`.
- `scripts/seed_demo.mjs`: Generates synthetic demo SQL for local/self-hosted testing.
- `scripts/verificar_publicable.mjs`: Safety scanner blocking secrets, PII, local filesystem paths, emails, or emojis.
- `public/`: Bilingual (`EN | ES`) dark-first UI and `#guia` MCP integration guide.
- `skills-portables/wow-ah-copilot/SKILL.md`: Portable read-only skill for ChatGPT, Claude, Codex, Cursor, and Antigravity.
- `probar.mjs`: Zero-dependency test suite using Node `>= 22.13.0` built-in `node:sqlite`.

## API & MCP Conventions
- REST endpoints (`/api/estado`, `/api/mercado`, `/api/buscar`, `/api/item/<id>`) accept `?market=<market_id>` (default `forever-us-alliance-110`). `GET /api/markets` lists all markets.
- Market query/eval MCP tools (`precio_item`, `tendencia_item`, `top_mercado`, `tramos_horarios`, `evaluar_oportunidades_jugador`) accept `market_id`; utility tools are `listar_mercados`, `guia_contexto_local`, and `reportar_feedback`.

## Verification Commands
- `npm test`: Runs `probar.mjs` and `scripts/verificar_publicable.mjs`.
- `npm run verify`: Runs `scripts/verificar_publicable.mjs`.
- `npm run demo`: Generates synthetic demo SQL.

## Guardrails
- Never commit `wrangler.toml`, `.wrangler/`, `.dev.vars`, `.env*`, or personal character names.
- Keep all D1 migrations free of explicit `BEGIN TRANSACTION` / `COMMIT` statements.
- Keep raw auction data retention `<= 30` days to comply with Blizzard Game Data API terms.
