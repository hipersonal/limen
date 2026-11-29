---
title: "Bearer-token authentication for the mobile client"
labels: roadmap, help wanted, area: api, area: flutter
---
Blocked on the consumer-auth decision issue.

Add bearer tokens beside the operator sessions, so the Flutter apps can sign in
without cookies:

- A token model (hash only stored, revocable, with an expiry), issued at sign-in
  and sent as `Authorization: Bearer …`.
- An auth class next to `session_auth` in `apps/api/accounts/auth.py`, used by
  endpoints that consumers call. Operator endpoints stay session-only.
- A Dart interceptor in `apps/flutter/lib/api/dio_provider.dart`.

Tests for expiry, revocation and the refusal paths. Update the OpenAPI document
and regenerate the Flutter client.
