# Portable Skills for WoW Forever Auction House (`wow-ah-mcp`)

This folder contains agent-agnostic skills that pair your local game state (read-only) with live Multi-AH market intelligence from `https://wow.czai.dev/mcp`.

## 1. Connect the Remote MCP (`https://wow.czai.dev/mcp`)

- **ChatGPT Connectors / Developer Mode:** add a new MCP connector with URL `https://wow.czai.dev/mcp` (no OAuth required).
- **Claude Desktop / Claude Web:**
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
- **Codex CLI / Cursor / VS Code (`mcp.json`):**
  ```json
  {
    "mcpServers": {
      "wow-forever-ah": {
        "url": "https://wow.czai.dev/mcp"
      }
    }
  }
  ```
- **Antigravity:**
  ```json
  {
    "mcpServers": {
      "wow-forever-ah": {
        "serverUrl": "https://wow.czai.dev/mcp"
      }
    }
  }
  ```

## 2. Install the Portable Skill (`wow-ah-copilot`)

Copy `skills-portables/wow-ah-copilot/SKILL.md` into your agent's skills directory (for example `~/.claude/skills/wow-ah-copilot/SKILL.md`, `~/.codex/skills/wow-ah-copilot/SKILL.md`, or `.agents/skills/wow-ah-copilot/SKILL.md`).
