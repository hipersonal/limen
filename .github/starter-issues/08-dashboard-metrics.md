---
title: "Real metrics and activity feed for the admin dashboard"
labels: roadmap, help wanted, area: api, area: web
---
The dashboard shows hardcoded figures. Add a superuser-only endpoint returning
counts with period deltas (users, invites and listings) and a
recent-activity feed, then render them in the dashboard blocks
(`apps/web/src/data/dashboard-blocks.tsx`) in place of the fixtures.

Everything it needs already exists on the server: users, invites and listings.
