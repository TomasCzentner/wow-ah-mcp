# Security & Privacy Policy

## Privacy Guarantees
- **Zero private account data:** No Battle.net tokens, character names, or local `SavedVariables` files are ever uploaded or stored.
- **Ephemeral rate-limit & funnel telemetry:** `/mcp` rate limiting (`5` feedback reports/hour), `mcp_uso`, and aggregate daily route/actor counters (`telemetria_diaria`, e.g. `llms_txt`, `mcp_init`, `oai_searchbot`, `claudebot`) store only daily-salted truncated SHA-256 hashes or aggregate counts (`<= 30`-day rolling retention), never plaintext IP addresses or raw User-Agent strings.
- **Read-only local skills:** `skills-portables/wow-ah-copilot/SKILL.md` forbids modifying or deleting any game files.

## Reporting a Vulnerability
Please report security issues privately using **GitHub Private Vulnerability Reporting / Security Advisories** in this repository. Do not open public issues for security vulnerabilities or submit personal credentials.
