---
title: "Listings read side: categories, filters, and the clients' feed"
labels: roadmap, help wanted, area: api
---
The `listings` app exists: signed-in users publish a listing with photos
(`POST /api/listings`), and `GET /api/listings` and `GET /api/listings/{id}`
return them. The rest of the marketplace still runs on demo fixtures in the
clients. Extend the app with:

- `Category`: a model and `GET /api/categories`, replacing the web and Flutter
  category fixtures. A listing's `category` is a slug today and is only checked
  for shape.
- Filters on `GET /api/listings`: map area (a bounding box over the existing
  `lng` and `lat` columns), exchange mode, and text. City and category already
  work.
- A stable public identifier (a slug) beside the numeric id.

Follow [apps/api/README.md](https://github.com/hipersonal/limen/blob/main/apps/api/README.md):
typed schemas, a migration, tests, regenerated Flutter client.

Acceptance: the web home page renders its feed from the API, a listing
published through `/publish` shows up in it, and an empty or unreachable server
shows an empty state rather than made-up listings. (Demo content will come from
an installable sample dataset, not from fixtures in the clients.)
