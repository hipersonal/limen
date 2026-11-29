---
title: "Design roles beyond operator"
labels: roadmap, needs decision, area: api
---
Today there are operators (superusers) and nobody else. The product needs
roles such as consumer, vendor, moderator, community leader and platform
administrator, each with permissions that a deployment can adjust.

This is a design issue. Please propose:

- The permission model (groups and permissions, or a small role table).
- Which permissions are on by default, and which an operator may change.
- How it interacts with invites (who may send how many).
- How the admin panel exposes it.

Outcome: a design note in `docs/` and the follow-up issues.
