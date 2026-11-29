---
title: "Pluggable storage for listing photos"
labels: roadmap, help wanted, area: api
---
Listing photos are uploaded with the listing (`POST /api/listings`). The server
checks each by decoding it (JPEG, PNG or WebP only), re-encodes it as a JPEG of
at most 1600 px a side, which also strips camera metadata such as GPS, and
stores the bytes in the database. That is simple and makes a database backup a
complete backup, but it does not scale to a busy deployment.

Add:

- A storage interface with the database as the default backend, plus a local
  disk backend and a documented way to plug in object storage (S3-compatible).
- Several sizes per photo (a card thumbnail, the detail view), generated on
  upload, with the URL carrying the content hash as it does now.
- Settings for the backend, documented in `apps/api/.env.example`.

Every deployment hosts its own media, so the backend has to be the operator's
choice. Keep `apps/api/listings/images.py` as the single place that decides
what an acceptable photo is.
