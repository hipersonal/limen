---
title: "Consumer sign-up with an emailed one-time code"
labels: roadmap, help wanted, area: api
---
Blocked on the consumer-auth decision issue.

Add the email path consumers use to create an account: request a code, verify it,
get a token. Needs:

- An email backend setting (`EMAIL_BACKEND` and the sender settings) with a
  console backend for development.
- Short-lived, single-use, hashed codes with attempt and request limits.
- Endpoints, schemas, tests, and the Flutter onboarding wired to them.
