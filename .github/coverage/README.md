# Stacklight authored coverage

With Node 24, run `npm ci --prefix .github/coverage --ignore-scripts`, then `node .github/coverage/report.cjs`.

This instruments the authored game source before TypeScript emit and combines shipped mechanics tests with deterministic UI tests. It does not measure browser raster output. Reports are informational; existing tests and Pages are unchanged.
