# Changelog

All notable changes to `wow-ah-mcp` are documented in this file using [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-12-15
### Added
- Multi-AH support across 4 US houses (`forever-us-alliance-110`, `forever-us-horde-113`, `forever-us-alliance-111`, `forever-us-horde-114`) with `GET /api/markets` and `listar_mercados`.
- Stateless Streamable HTTP Remote MCP (`2025-03-26`) with 8 tools (including `evaluar_oportunidades_jugador` and `guia_contexto_local`), MCP `readOnlyHint` annotations, and 2 prompts.
- AI discovery & SEO suite: `/llms.txt`, `/llms-full.txt`, `/.well-known/mcp/server-card.json`, `server.json`, `robots.txt`, `sitemap.xml`, and JSON-LD.
- Bilingual `EN | ES` web portal with 4 spotlight visual walkthrough guides and zero-dependency SQLite test suite.
- Privacy-safe Day-1 funnel telemetry (`telemetria_diaria`) with `<= 30`-day rolling retention.
