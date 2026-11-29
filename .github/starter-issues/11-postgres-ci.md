---
title: "Run the API tests against PostgreSQL in CI"
labels: roadmap, good first issue, area: api
---
CI runs the API suite on SQLite only, but deployments are expected to use
PostgreSQL (`DATABASE_URL`). Add a job (or matrix entry) that runs
`manage.py test` against a PostgreSQL service container, and fix anything it
finds.

See `.github/workflows/ci.yml`. Actions are pinned to a commit SHA; keep that.
