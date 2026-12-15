# Architecture

## Design Decisions

### 1. Hourly Delta Ingestion vs Daily Rollups
`scripts/actualizar_desde_foto.mjs` runs hourly to refresh spot minimum price, posted stock, `delta_7d`, and signal classification (`ON CONFLICT(market_id, item_id) DO UPDATE`, marking absent items `publicadas = 0`), while `item_historia_dia` and `mercado_resumen_dia` accumulate 24h sales/expired estimates and 3h intraday window aggregates.

### 2. Stateless Streamable HTTP MCP (`2025-03-26`)
The `/mcp` handler in `src/index.js` runs completely stateless on Cloudflare Workers with zero sticky session storage, supporting `initialize`, `tools/list`, `tools/call`, `prompts/list`, `prompts/get`, `DELETE /mcp`, and `Mcp-Session-Id` echo.

### 3. Strict Cloud vs Local Boundary
Cloudflare D1 stores only public aggregated market data (`<= 30` days). Player professions, gold budget, and bag/bank stock live strictly on the user machine and are inspected read-only via `skills-portables/wow-ah-copilot/SKILL.md` (`player_context.v1`).

### 4. Unknown Item Bootstrap & Wire Compatibility
New or faction-exclusive items encountered on Horde or Normal houses fall back to `INSERT OR IGNORE INTO item_catalogo` so no item is silently dropped. Existing Spanish MCP tool/signal identifiers (`precio_item`, `VALLE`, `PICO`, `RESET_FALSO`) are preserved intentionally for client backwards compatibility while UI and docs support EN/ES.
