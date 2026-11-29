---
title: "Decide the consumer authentication split"
labels: roadmap, needs decision, area: api
---
Operators sign in with a session cookie and a mandatory authenticator-app code.
That does not work for consumers:

- Flutter web is served from another origin, so a `SameSite=Lax` cookie is not sent.
- iOS and Android have no cookie jar worth depending on.
- An emailed one-time code suits sign-up better than a TOTP app.

So two systems must coexist: operator sessions, and bearer tokens for consumers.

**This issue is for deciding, not coding.** Please discuss and propose:

1. Is consumer sign-up separate from operator registration (proposed: yes)?
2. Open sign-up with an optional invite code, or invite-only?
3. Token format: opaque tokens in a model, or signed tokens?
4. Which parts of the first-run flow the mobile client needs.

Outcome: a short design note in `docs/`, and the follow-up issues (token auth,
CORS, email sign-up) updated to match. Blocks all mobile work.
