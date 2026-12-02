# Merkado product evolution · progress

This is the resumable work log for the product evolution described in
[PRODUCT-VISION.md](PRODUCT-VISION.md). It distinguishes verified code from
earlier handover notes. The clone's upstream extension rules remain in
[INSTANCES.md](INSTANCES.md); this Merkado fork intentionally changes tracked
Limen files where the behavior belongs to the shared product.

## Initial diagnosis

Audit started from `abc5a23` (`Docs`), on top of the Merkado staging commit
`04f9ae0` and upstream Limen `deb7af4`. The worktree was clean at the start.
The current code, migrations and API tests were inspected; no staging or
production data was changed.

### Architecture and dependencies

- **API:** Django 5.2, django-ninja, cookie sessions, Pillow, Gunicorn and
  WhiteNoise. `dj-database-url` selects SQLite by default and supports
  PostgreSQL through Psycopg. There is no GeoDjango/PostGIS, Redis, task queue,
  email provider, AI SDK or WhatsApp dependency. The comment in
  `config/settings.py` describing PostgreSQL + PostGIS as the long-term anchor
  is aspirational and stale; PostGIS is neither required nor installed.
- **Web:** React 19, TypeScript 6, Vite 8, Tailwind 4 and MapLibre GL 6, in an
  npm workspace with a committed lockfile. The web mirrors API schemas by hand.
- **Mobile:** Flutter 3.38.9 CI, Riverpod, Dio, GoRouter and MapLibre. Its API
  client is generated from Django Ninja's OpenAPI schema. The app connects to
  independent instances but has no member sign-in or marketplace parity.
- **Storage and deployment:** listing photos are re-encoded JPEG bytes in the
  relational database; no external media service is required. The web is a
  static build and Django serves the API. Instance identity, city catalogue,
  tile configuration and extension points keep a deployment independent.

### Feature matrix

| Area | Verified state | Gap, dependency or risk |
| --- | --- | --- |
| Goods listings | Create, edit, publish/hide, photos, tags, city and approximate location work through the API and web. | Model is a single `Listing`; service/request/capability types are not represented. |
| Search and scale | `GET /api/listings` filters city/category and accepts `limit`/`offset` (max 50). | It returns a bare list without total. Web repeatedly downloads every page, then filters text, distance, sorts and paginates locally. Map and Explorer depend on this full in-memory catalogue. There are no feed or geographic indexes. |
| Geography and privacy | Exact owner coordinates are retained privately; public listings expose a deterministic grid center and 225 m radius. Map search supports distance and approximate zones. | Radius matching runs in the browser after full feed download. Performance at large catalogues is unmeasured. No PostGIS dependency is justified yet. |
| Categories and tags | Category is a validated slug; tags are up to eight slug strings in a JSON field. | The category catalogue is hard-coded in web code. Server only validates slug shape, so unknown categories can enter through direct API calls. JSON tags are not a normalized or indexed taxonomy. |
| Money and barter | Listings allow cash, barter or both; price and descriptive barter text are stored. Private messages and replies work. | No offer/counter-offer state, offered listing, bilateral confirmation, transaction history or ratings. A message reply is not a durable conversation/transaction model. |
| Direct/reverse push | No demand, capability, matching or notification model exists. | Depends on demand/capability records, configurable opt-in, deterministic matching, delivery history, deduplication and rate/frequency policies. No external push provider is needed for an initial in-app inbox. |
| Community and trust | Operator-managed, single-use invitation tokens are hashed, expire and are revocable. Seller profiles and private favorites exist. | No member invitation relationships/quotas, reports, moderation workflow, transaction reputation or trust levels. Login, registration and TOTP attempts have no shared rate limit; TOTP count is per pre-auth session. |
| Karma | No model or API. | Reward rules and abuse controls depend on completed exchanges; economic value is intentionally undecided. |
| Semantic discovery | Text matching is substring search in the browser. | No multiple persisted categories, visible/shadow-tag model, semantic matching provider interface or local-model integration. Basic exchange must remain independent of AI. |
| Mobile and channels | Flutter has server discovery, branding, layouts, map and a publishing wizard. | No member sign-in, favorites, messages, structured exchange, internal notifications or parity feed. No WhatsApp integration. |
| Operations and quality | Django tests and UI tests run in CI. Migrations are checked. SQLite is the local/default test database; Psycopg is installed. | No PostgreSQL CI job, performance fixture/benchmark, query budget for search, metrics or shared login throttling. Media bytes in the DB are simple and portable, but increase backup and database costs. |

### Baseline checks

Run on the audited tree before goal changes:

- API: 237 tests passed on the local Python 3.13 environment using SQLite.
- UI design-system tests: 24 passed.
- Django migration consistency: passed (`makemigrations --check --dry-run`).
- Ruff: **failed** on a duplicate `settings` import and missing `__str__` on
  `MapSearchOrigin` in `accounts/models.py`. This predates the first goal
  increment and should be cleared before adding further API work.
- API startup emitted a non-fatal warning that the local `staticfiles/`
  directory did not exist. Flutter and the full web lint suite were not run in
  this baseline audit.

## Prioritized execution plan

The sequence may change when implementation evidence warrants it. Every item
must include an end-to-end user flow before it is called complete.

1. **Restore a clean quality baseline.** Fix the existing Ruff errors and add
   regression coverage for the account-owned saved map center.
2. **Server-side marketplace search.** Add a typed, backward-compatible search
   response with text, category, city, mode, geographic radius and sort filters;
   stable page metadata; exact radius filtering after an indexed bounding-box
   candidate query; and indexes. Keep the legacy list API for generated and
   older clients. Then migrate web Explorer/map reads in bounded increments so
   browser-side full-catalog downloads can be removed without losing map
   behavior. Add query-count and reproducible scale checks.
3. **Persistent category taxonomy.** Add an operator-manageable category
   catalogue and validated listing relationships, with a safe transition for
   existing category slugs and client support. Preserve deployment autonomy.
4. **Demand and capacity, then reverse/direct circulation.** Model goods and
   service needs and declared capacities, add deterministic explainable
   matching, and deliver an opt-in in-app opportunity inbox with expiry,
   deduplication, frequency controls and audit history. Do not send external
   notifications by default.
5. **Structured barter and transaction lifecycle.** Build explicit offers,
   counter-offers, valid state transitions, bilateral completion and private
   message context. Add transaction history and ratings only after both sides
   confirm. Keep listing messages usable independently.
6. **Community safety and trust.** Add configurable member invitations,
   reporting/moderation, abuse controls and reputation based on confirmed
   exchanges. Do not collect identity documents. Introduce persistent,
   deployment-appropriate login/TOTP throttling after validating proxy/IP
   assumptions.
7. **Mobile parity.** Add member authentication and then implement browse,
   search, publishing, messages, opportunity inbox and transactions against the
   same instance-neutral APIs. Generate and commit API clients from OpenAPI.
8. **Optional semantic matching and sustainability hooks.** Add multi-label
   and shadow-tag foundations and a provider-neutral optional semantic
   interface. Keep local/deterministic operation complete. Defer karma value,
   payments, logistics, guarantees and external channels until policies are
   defined; add reversible interfaces only where they reduce later work.
9. **Operational confidence.** Add a PostgreSQL CI matrix, load fixtures and
   reproducible search/matching benchmarks; instrument privacy-safe aggregate
   performance and notification delivery. Add optional infrastructure only
   when measurements establish a need.

## Decisions and hypotheses

- Keep the current Django monolith and relational database. Use ordinary
  latitude/longitude plus bounding-box indexes first; add a portable exact
  distance calculation before considering PostGIS.
- Keep the existing list/detail routes and their contracts for deployed and
  generated clients. New paginated contracts can be adopted client by client.
- Model notifications as in-app first. Email, WhatsApp, push services, paid
  APIs and other external providers remain disabled unless an operator opts
  in and configures them.
- Preserve invitation-only sign-up until the community chooses a policy. Make
  quotas and geographic reach instance-configurable rather than hard-coding
  one community's rules.
- Do not handle national identity documents, create transferable currency or
  set commercial/reputation policy without explicit privacy and community
  decisions.
- Keep exact listing coordinates private and use minimum-necessary data in
  matching and notification payloads.
- Cap one search API page at 50 and radius at 50 km, matching current client
  choices. Revisit only after performance measurement and a rendering design
  that can handle the resulting density.
- Price ordering puts barter-only (null-price) listings last. `both` means a
  listing accepts both cash and barter; selecting cash or barter also includes
  `both` listings.
- Offset pagination is retained for compatibility and simplicity. If
  concurrent writes make page drift visible, evaluate keyset pagination before
  adding another pagination abstraction.

## Completed increments

### 1. Restore the quality baseline

- Removed a duplicate import and added a display representation to
  `MapSearchOrigin`.
- Added API tests for saving a member's map center, isolating it by account,
  rejecting unknown cities and rejecting out-of-range coordinates.
- Removed pre-existing web lint failures in the geolocation permission effect,
  home search observer, and pagination hook/component module boundary.
- Result: Ruff, Django system checks and migration checks pass; the API suite
  passes 244 tests; UI tests pass 24; web lint and production build pass. A
  warning remains for the large MapLibre bundle. The local test environment
  reports a harmless missing `staticfiles/` directory warning. PostgreSQL and
  Flutter checks were not run. The generated OpenAPI snapshot and Dart client
  were refreshed to include existing marketplace routes and the new search
  contract, but Flutter analysis/tests could not run because Flutter is not
  installed in this environment.

### 2. Add a paginated server-side listing search contract

- Added public `GET /api/market/listings` with typed result metadata, stable
  offset paging, text search over listing fields/tags/member name, category,
  city, cash/barter mode, newest/oldest/price/distance ordering and optional
  radius matching. The existing bare-list `GET /api/listings` remains intact.
- Added feed and geographic database indexes in
  `listings.0003_listing_listing_feed_created_idx_and_more`.
- Geographic search uses a database bounding-box candidate filter, then exact
  Haversine distance against the same rounded public location the API exposes.
  This keeps SQLite/PostgreSQL behavior aligned and avoids using inclusion in
  a result radius to reveal a member's exact stored point.
- Added tests for text search, page boundaries, barter mode matching, nearest
  radius results, public coordinate rounding and invalid search bounds.
- This increment is **API-only**. The web still downloads all feed pages and
  filters them in memory, so the scalability objective is not complete.

## Current blockers

No technical blocker prevents work. Product policy is still needed before
setting invitation quotas, identity verification, karma economics, notification
reach defaults, transaction rating rules, paid features or external channel
behavior. Work on independent, reversible foundations continues meanwhile.

## Next concrete objective

Integrate the new search API into the web Explorer and map so their text,
category, distance and sort filters are server-backed and the UI requests only
the needed pages. Preserve map counts, nearby result caps, popup groups,
Explorer refinement and Favorites behavior. Add focused web tests before
moving on to persistent categories and demand/capability matching.
