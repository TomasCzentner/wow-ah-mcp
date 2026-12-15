# Contributing

Contributions are welcome for new MCP tools, market analytics improvements, and UI enhancements.

## Prerequisites
- Node.js `>= 22.13.0` (built-in `node:sqlite`, zero npm dependencies required for tests).

## Local Checks
```bash
npm test
npm run demo
```

All pull requests must pass `npm test` (including `scripts/verificar_publicable.mjs`) with zero secrets, PII, local filesystem paths, or emojis.
