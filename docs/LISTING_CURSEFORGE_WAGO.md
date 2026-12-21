# CzAI AH Companion (WoW Forever Market Charts & T2 Checklist)

CzAI AH Companion brings 14-day Auction House price curves, 7-day medians, 3-hour sell-window bars, and an optional 1:1 crafting and shopping checklist directly inside World of Warcraft Forever via `/wowah`. No configuration or external copy-paste is required to start seeing market context on item tooltips.

## Key Features

- **Zero-Click Item Tooltips:** Hover any item in your bags, bank, or Auction House to see its current buyout, 7-day median, % difference vs median, and best 3-hour buy/sell windows.
- **Native In-Game Price Charts (`/wowah`, Chart tab):** Search any item by name or Shift-Click an item link to inspect its 14-day price curve, 7-day median line, and 8 intraday 3-hour blocks directly inside the game.
- **All 4 US Houses Included & Auto-Detected:** Ships with `MarketData` for US PvP (Houses 110 Alliance / 113 Horde) and US Normal (Houses 111 Alliance / 114 Horde). You can switch houses directly in `/wowah` without reloading.
- **Live 1-Hour Overrides & Local AH Scan Cache:** Paste a compact `!WCHART|v1|...` string from the web radar for an instant 1-hour snapshot override, or let passive AH browsing update local prices automatically.
- **1:1 T2 Order Checklist (`/wowah` or `/t2`):** Paste compact `T2|v1|...` shopping and crafting lists for click-assisted AH searches, vendor quantity prep, and profession recipe selection.
- **Read-Only Character Context Export:** Passively saves character professions, known recipes, and bag counts to `WowAhCompanionDB` on `/reload` or logout.

## Blizzard ToS & Privacy Guarantee

- 100% open-source, readable MIT Lua (no obfuscation, no `loadstring`, no memory reading).
- Strict 1:1 manual gameplay: every purchase, craft, and listing requires an explicit player click, with zero automation and zero background network calls.
- Uses strictly official Blizzard Game Data API snapshots (30-day rolling window) and standard UI frames.

## Quick Start

1. Install `WowAhCompanion` into `Interface/AddOns/WowAhCompanion/`.
2. Log into any WoW Forever US character (US PvP or US Normal, Alliance or Horde).
3. Hover any item for instant 7-day median tooltips, or type `/wowah` and open the **Chart** tab to search items.

## Links & Companion Web Radar

- Interactive Web Radar & Remote MCP: https://wow.czai.dev
- Source Code (MIT License): https://github.com/TomasCzentner/wow-ah-mcp
- 55s Architecture Walkthrough: https://youtu.be/5FOSfxItKYY
