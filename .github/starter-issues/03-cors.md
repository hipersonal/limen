---
title: "Send CORS headers for configured origins"
labels: roadmap, good first issue, area: api
---
The API sends no CORS headers, so a browser app on another origin (a Flutter web
build, a separately hosted site) cannot call it.

Add support, driven by an environment variable:

- `LIMEN_CORS_ORIGINS`: a comma-separated allowlist. Unset means no cross-origin
  access (today's behaviour).
- Only the public, cookie-free endpoints need it today (`GET /api/server`,
  `GET /api/layouts/{page}`, `/api/tiles`). Operator endpoints keep their
  same-origin session and CSRF rules; do not enable credentials by default.
- Document the variable in `apps/api/.env.example` and `docs/DEPLOYMENT.md`.

Tests: an allowed origin gets the headers, any other does not, and unset sends
none. Add a line to `CHANGELOG.md`.
