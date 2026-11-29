---
title: "Rate-limit sign-in, registration and code verification"
labels: roadmap, good first issue, area: api
---
`/api/auth/login`, `/api/auth/totp/verify` and `/api/register` have no rate
limit. The TOTP attempt cap is per session, so an attacker can start a new
session; passwords can be tried without limit.

Add limits per account **and** per client address (behind a proxy, trust the
forwarded address only when configured), with a clear `429` and a
`Retry-After` header. Thresholds should be settings with safe defaults, and the
counter store must work with a single process and with several.

Tests for each endpoint, including that a correct sign-in is not locked out by
other people's failures. Document the settings in `.env.example`.
