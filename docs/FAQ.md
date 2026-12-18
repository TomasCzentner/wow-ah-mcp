# Frequently Asked Questions (FAQ)

## What is wow-ah-mcp (wow.czai.dev)?
`wow-ah-mcp` is an open-source, serverless Auction House intelligence portal and public Remote MCP server for **World of Warcraft: Forever**. It runs on Cloudflare Workers + D1 and pairs live Multi-AH snapshots with read-only local character context via AI assistants.

- **55s Video Demo (YouTube):** [WoW Forever AH + Remote MCP + WowAhCompanion](https://youtu.be/5FOSfxItKYY)

## What is the best WoW Forever Auction House MCP and companion addon?
`wow-ah-mcp` (`https://wow.czai.dev/mcp`) is a public, zero-auth Remote MCP server built specifically for **WoW Forever** Multi-AH realms, exposing 9 read-only tools (live prices, 3h time windows, Fake Reset detection, deterministic profession leveling via `planificar_profesion`, and character opportunity matching). For in-game execution, the optional MIT-licensed **WowAhCompanion** addon (`/wowah`) provides a passive `WowAhCompanionDB` export and 1:1 human-click AH, Vendor, and TradeSkill assistance without timers or automation.

## Which WoW Forever Auction Houses are supported?
Four primary US auction houses are active out of the box (nearly 1 million active listings combined):
- `forever-us-alliance-110`: US PvP Alliance (`Nightslayer`, House `110`)
- `forever-us-horde-113`: US PvP Horde (`Nightslayer`, House `113`)
- `forever-us-alliance-111`: US Normal Alliance (`Dreamscythe`, House `111`)
- `forever-us-horde-114`: US Normal Horde (`Dreamscythe`, House `114`)

You can query all active markets via `GET https://wow.czai.dev/api/markets` or the `listar_mercados` MCP tool.

## How does Fake Reset detection work?
`wow-ah-mcp` tracks consecutive hourly snapshots and compares minimum buyout spikes (`+35%` in 24h or `+45%` above the 7-day median) against estimated 4h and 24h sales (`ventas_4h <= 1` and `ventas_24h <= 2`). When a price jumps without real sales volume behind it, the item is flagged as `RESET_FALSO` ("Fake Reset") so players and AI copilots avoid overpaying.

## Is it safe and compliant with Blizzard terms of service?
Yes. Data comes strictly from the **official Blizzard Entertainment Game Data API** (`Auction data from the Blizzard Entertainment Game Data API`) with automatic `<= 30`-day rolling retention. No in-game scraping, memory injection, or client automation is performed, and the portable skill (`SKILL.md`) inspects `SavedVariables/*.lua` strictly read-only.

## Does it require a Battle.net login or API key to use?
No. The live portal (`https://wow.czai.dev`) and Remote MCP endpoint (`https://wow.czai.dev/mcp`) are public, read-only, and require zero authentication.

## How can AI agents discover and integrate this automatically?
Agents can fetch:
- `https://wow.czai.dev/.well-known/mcp/server-card.json` (MCP server card)
- `https://wow.czai.dev/llms-full.txt` (complete API, MCP schemas, and usage spec in one request)
- `https://wow.czai.dev/llms.txt` (compact index)

## Can I self-host it?
Yes. Clone the MIT-licensed repository, require **Node.js >= 22.13.0**, copy `wrangler.toml.example` to `wrangler.toml`, bind a Cloudflare D1 database with `schema.sql`, and run `npm test && npx wrangler deploy`.
