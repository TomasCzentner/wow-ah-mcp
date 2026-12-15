# Getting Started (5-Minute Visual Setup)

Connect your AI assistant to live **WoW Forever Multi-AH** market data in under 5 minutes, with zero Battle.net credentials and zero risk to your game client.

---

## How the Market Radar Works

![How the Market Radar Works](./assets/walkthrough/01-how-radar-works.png)

1. **Pick your Auction House:** switch between US PvP and US Normal (Alliance or Horde) anytime from the top selector.
2. **Read the 24h Market Pulse:** compare active listings, 24h gold turnover, and real dips below the 7-day baseline.
3. **Spot real deals, skip traps:** use the tabs to separate genuine **Dips** from **Fake Resets** where someone raised the buyout with 0 or 1 sales.

---

## Step 1: Connect the Remote MCP Endpoint

![Step 1: Connect Your AI Assistant in 60 Seconds](./assets/walkthrough/02-step1-connect-mcp.png)

Endpoint URL: `https://wow.czai.dev/mcp` (Streamable HTTP, public read-only, no OAuth or Battle.net password required).

Choose your AI client:

### ChatGPT (Connectors / Developer Mode)
1. Open **Settings -> Connectors** (or **Developer Mode**).
2. Add a new MCP connector with URL `https://wow.czai.dev/mcp`.
3. Select **No Authentication** (public read-only server).

### Claude Desktop / Claude Web
- **Claude Web (Custom Connectors):** paste the URL `https://wow.czai.dev/mcp` directly (no JSON needed).
- **Claude Desktop:** edit `claude_desktop_config.json`:
  - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
  - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "wow-forever-ah": {
      "type": "http",
      "url": "https://wow.czai.dev/mcp"
    }
  }
}
```

### Codex CLI / Cursor
Add to `mcp.json`:
```json
{
  "mcpServers": {
    "wow-forever-ah": {
      "url": "https://wow.czai.dev/mcp"
    }
  }
}
```

### Antigravity
Add to your MCP configuration:
```json
{
  "mcpServers": {
    "wow-forever-ah": {
      "serverUrl": "https://wow.czai.dev/mcp"
    }
  }
}
```

---

## Step 2: Link Your Auction House & Character (Optional, Read-Only)

![Step 2: Link Your Auction House and Character Safely](./assets/walkthrough/03-step2-house-and-context.png)

Pick the option that fits your setup:

- **Option A: No files needed (ChatGPT Web, Claude Web, or quick start):** simply tell your AI your realm/faction, professions, and gold budget in chat. Your assistant passes `player_context.v1` directly to `evaluar_oportunidades_jugador`.
- **Option B: Auto-read your WoW bags & professions (Desktop/CLI agents):** copy [`skills-portables/wow-ah-copilot/SKILL.md`](../skills-portables/wow-ah-copilot/SKILL.md) into your agent's skills folder so your AI knows how to:
  1. Pick your `market_id` via `listar_mercados` (`forever-us-alliance-110`, `forever-us-horde-113`, `forever-us-alliance-111`, `forever-us-horde-114`).
  2. Read your local `SavedVariables` (`Auctionator.lua`, `Baganator.lua`, `Bagnon.lua`, `BagBrother.lua`, `WowMcp.lua`) **strictly read-only** without touching game memory or addon code.
  3. Compute net margins after the 5% Auction House cut and filter out Fake Resets.

---

## Step 3: Verify a Real Deal & Dodge Fake Resets

![Step 3: Verify Price History, Volume and 3h Windows](./assets/walkthrough/04-step3-spot-real-deal.png)

Click any item on `wow.czai.dev` (or ask your AI) to check its 7-day median, real 24h sales volume, and 3-hour buy/sell windows before spending gold.

Copy and paste this starter prompt into your AI chat:

```text
Use wow-forever-ah (https://wow.czai.dev/mcp).
1) Call listar_mercados and select US PvP Alliance (or my realm/faction).
2) Evaluate opportunities for my professions (Alchemy, Tailoring) with a 25g budget.
3) Highlight any Fake Reset traps I should avoid today.
```

If you use ChatGPT Web or Claude Web without disk access, simply type your professions, gold budget, and optional bag items in chat and the agent will pass `player_context.v1` directly to `evaluar_oportunidades_jugador`.
