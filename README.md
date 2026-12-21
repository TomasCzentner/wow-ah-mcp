# wow-ah-mcp

[![CI](https://github.com/TomasCzentner/wow-ah-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/TomasCzentner/wow-ah-mcp/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
![Cloudflare Workers + D1](https://img.shields.io/badge/Edge-Cloudflare%20Workers%20%2B%20D1-f38020)
![MCP 2025-03-26](https://img.shields.io/badge/MCP-Streamable%20HTTP%202025--03--26-2558d9)

I built **wow-ah-mcp** as a serverless **Cloudflare Workers + D1 (delta-only)** market radar and **Remote MCP (`Streamable HTTP 2025-03-26`)** for World of Warcraft Forever, combining **Dual UX/AX (`/llms.txt` + `AGENTS.md`)** with a **strict read-only local character context boundary**.

- **Live Portal & Bilingual Guide (`EN | ES`):** [wow.czai.dev](https://wow.czai.dev) ([`#guia`](https://wow.czai.dev/#guia))
- **Video Walkthrough (YouTube):** [WoW Forever AH + Remote MCP + WowAhCompanion](https://youtu.be/5FOSfxItKYY)
- **Remote MCP Endpoint (no OAuth required):** `https://wow.czai.dev/mcp`
- **MCP Server Card (SEP-2127):** [`https://wow.czai.dev/.well-known/mcp/server-card.json`](https://wow.czai.dev/.well-known/mcp/server-card.json)
- **Agent Discovery Manifests:** [`llms.txt`](https://wow.czai.dev/llms.txt) · [`llms-full.txt`](https://wow.czai.dev/llms-full.txt)
- **Guides:** [Getting Started (5 min)](./docs/GETTING_STARTED.md) · [Agent Playbook](./docs/AGENT_PLAYBOOK.md) · [FAQ](./docs/FAQ.md) · [Architecture](./ARCHITECTURE.md)

---

## Engineering Highlights

- **Delta-only D1 ingestion pipeline:** hourly official Blizzard Game Data API snapshots compute exact price/stock deltas per `market_id` (`US PvP Alliance/Horde`, `US Normal Alliance/Horde`), keeping writes lean and automatically purging data older than 30 days.
- **Dual Human UI + Agent AX (`/llms.txt` + 9-tool Remote MCP):** serves a responsive dark-first web dashboard for players alongside a stateless JSON-RPC 2.0 MCP server and `/llms.txt` for autonomous agents.
- **Strict read-only privacy boundary (`player_context.v1`):** personal professions, gold budget, and bag/bank stock stay on the player's machine via portable `SKILL.md` instructions (`Auctionator`, `Baganator`, `Bagnon`, `BagBrother`, `WowMcp`), never uploaded to the cloud database.

```mermaid
flowchart LR
  B["Blizzard Game Data API (Hourly)"] -->|"Delta SQL per market_id"| D1[("Cloudflare D1 <= 30d")]
  D1 --> W["Cloudflare Worker (wow.czai.dev)"]
  W --> UI["Web UI (EN/ES) & /api/*"]
  W --> AX["/llms.txt & /mcp (9 Tools)"]
  L["Local SavedVariables (Read-Only Skill)"] -->|"player_context.v1"| AI["ChatGPT / Claude / Codex / Cursor / Antigravity"]
  AX <-->|"Streamable HTTP JSON-RPC 2.0"| AI
```

---

## Visual Overview

### Live Multi-AH Market Radar
![wow.czai.dev Live Multi-AH Market Radar](./docs/assets/market-radar-annotated.png)

### How It Works (Spotlight Visual Walkthrough)
![How the Market Radar Works](./docs/assets/walkthrough/01-how-radar-works.png)

Follow the full 3-step illustrated setup (connecting your AI client, linking your Auction House and local SavedVariables safely, and reading 3-hour buy/sell windows) in [Getting Started (Visual Guide)](./docs/GETTING_STARTED.md).

### Bilingual Guide, Remote MCP & Read-Only Local Boundary
![wow.czai.dev Guide & Remote MCP](./docs/assets/guide-mcp-annotated.png)

---

## Key Capabilities

- **Multi-AH Support (`GET /api/markets` + `listar_mercados`):** switch seamlessly across `forever-us-alliance-110` (`US PvP Alliance`), `forever-us-horde-113` (`US PvP Horde`), `forever-us-alliance-111` (`US Normal Alliance`), and `forever-us-horde-114` (`US Normal Horde`). REST endpoints accept `?market=<market_id>`, while MCP tools accept `market_id`.
- **Fake Reset Detection:** isolates genuine demand-driven price spikes from artificial buyout resets with near-zero recent sales.
- **Estimated Sales vs Expired Auctions:** uses Blizzard API `time_left` bands across consecutive hourly snapshots to separate likely sales from expired listings.
- **3-Hour Intraday & Weekday vs Weekend Windows:** surfaces optimal buy/sell 3h blocks and compares 4-day weekday vs 3-day weekend medians.
- **Remote MCP Tools (`https://wow.czai.dev/mcp`):** `listar_mercados`, `precio_item`, `tendencia_item`, `top_mercado`, `tramos_horarios`, `guia_contexto_local`, `evaluar_oportunidades_jugador` (returns `ah_action.v1` net of the 5% AH cut), and `reportar_feedback`.

---

## Quick Start (Connect Your AI in 60 Seconds)

- **ChatGPT Connectors / Developer Mode:** add URL `https://wow.czai.dev/mcp` (no OAuth required).
- **Claude Desktop / Claude Web:**
  ```json
  { "mcpServers": { "wow-forever-ah": { "type": "http", "url": "https://wow.czai.dev/mcp" } } }
  ```
- **Codex CLI / Cursor (`mcp.json`):**
  ```json
  { "mcpServers": { "wow-forever-ah": { "url": "https://wow.czai.dev/mcp" } } }
  ```
- **Antigravity:**
  ```json
  { "mcpServers": { "wow-forever-ah": { "serverUrl": "https://wow.czai.dev/mcp" } } }
  ```

For local character awareness (professions, budget, bags), copy [`skills-portables/wow-ah-copilot/SKILL.md`](./skills-portables/wow-ah-copilot/SKILL.md) into your agent skills folder.

---

## Local Development & Self-Hosting

Requires **Node.js >= 22.13.0** (uses built-in `node:sqlite` for zero-dependency local testing):

```bash
npm test
npm run verify
npm run demo
```

To preview the Worker locally, copy `wrangler.toml.example` to `wrangler.toml`, bind a D1 database (`npx wrangler d1 create wow-ah-db`), apply `schema.sql` (`npx wrangler d1 execute wow-ah-db --local --file=schema.sql`), load the SQL path printed by `npm run demo` (`npx wrangler d1 execute wow-ah-db --local --file=<demo.sql>`), and run `npx wrangler dev --local`. See [`ARCHITECTURE.md`](./ARCHITECTURE.md) and [`AGENTS.md`](./AGENTS.md).

---

## Privacy, Blizzard ToS & Legal Notice

- **Official API only:** consumes strictly the official Blizzard Entertainment Game Data API (`Auction data from the Blizzard Entertainment Game Data API`). No in-game scraping or client automation is performed.
- **30-day rolling retention & ephemeral rate-limit hashes:** market snapshots purge automatically after 30 days. MCP rate-limiting (`5/hour`) and aggregate telemetry store only a daily-salted truncated SHA-256 hash (`30`-day TTL) with zero plaintext IPs or personal character data. See [`SECURITY.md`](./SECURITY.md).
- **No affiliation & informational use:** this is an independent open-source project provided "AS IS" for informational and gameplay purposes only, with no guarantee of availability or in-game market outcomes. World of Warcraft and Blizzard Entertainment are trademarks or registered trademarks of Blizzard Entertainment, Inc.

---

## Author

Built by **Tomas Czentner** ([czai.dev](https://czai.dev) · [LinkedIn](https://www.linkedin.com/in/tomasczentner/))  
Licensed under the [MIT License](./LICENSE).
