# Roadmap

## Near Term (Silent Launch to Month 1)
- Observe AI crawler and MCP client discovery funnel (`llms.txt` -> `server-card.json` -> `initialize` -> `tools/call`).
- Submit `server.json` to the Official MCP Registry, Smithery, and Glama once initial production telemetry is validated.
- Refine profession evaluation heuristics based on player feedback.

## Mid Term (Year 1)
- Add EU WoW Forever Auction Houses as needed.
- Keep Cloudflare Workers `compatibility_date`, Wrangler, and Node LTS dependencies current.

## Long Term & Sustainability
- Maintain minimal-footprint serverless architecture with strict `<= 30`-day data retention and annual secret rotation.
- **Explicit Sunset Policy:** If the upstream Blizzard Game Data API or WoW Forever realm structure is discontinued, scheduled ingestion will be disabled, tokens revoked, and this repository archived read-only with a clear notice.

## Non-Goals
- Never require Battle.net OAuth or user logins.
- Never automate in-game actions, modify addon files, or inject into the game client.
