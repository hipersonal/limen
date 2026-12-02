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
| Search and scale | Legacy `GET /api/listings` remains for compatibility; paginated search and aggregate heatmap APIs serve homepage and Explorer. | Category tag aggregation scans published tag JSON; query-count and large-catalog performance are unmeasured. |
| Geography and privacy | Exact owner coordinates are retained privately; public listings expose a deterministic grid center and 225 m radius. Map and feed radius search run on the server. | Performance at large catalogues is unmeasured. No PostGIS dependency is justified yet. |
| Categories and tags | Categories are stored per instance, operator-editable, and listing writes require an active configured slug. Existing category slugs are preserved by the migration. | The web now consumes the public category API. Tags remain up to eight slug strings in JSON; multi-category assignment and a normalized tag taxonomy are still absent. |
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
2. **Server-side marketplace search.** The typed, backward-compatible search,
   index and aggregate-density APIs power map search and Explorer. Homepage
   feeds now page on the server across layouts; category tag directories use
   real API aggregates. Keep the legacy list API for older clients. Remaining
   work: query-count and reproducible scale checks before claiming catalogue
   scalability.
3. **Persistent category taxonomy.** Implemented and checkpointed as a
   per-instance catalogue with operator controls, safe inactive state for
   existing listing slugs and web category filters. Multi-category listing
   relationships remain future domain work; this increment deliberately keeps
   the existing single-slug contract. Full verification and checkpoint are
   pending.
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
- Cap search API pages at 200 and radius at 50 km, matching Explorer/radius
  choices. The map will request smaller pages. Revisit only after performance
  measurement and a rendering design that can handle the resulting density.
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
- Added `GET /api/market/listing-density`, which aggregates by the same
  privacy-preserving public grid and returns only cell centers and counts.
- The map-only layout now fetches nearest listings from server pages (bounded
  by the selected radius's map display cap), uses server totals for result
  counts, and opens the Explorer on server-paginated search. The heatmap uses
  aggregate points. Explorer refinement, sort and page-size controls are
  server-backed; area-specific map results keep their local scope. The next
  increment replaced full-feed reads in the other homepage layouts.
- Search treats whitespace-separated terms as AND across searchable fields,
  preserving the Explorer's previous refinement semantics.
- Focused API tests cover density aggregation, multi-term refinement and larger
  search page sizes. The web repository has no component test runner; typecheck,
  lint and production build are used for this UI integration.
- Verification for this integration: all 246 API tests pass; Ruff, Django
  system checks and migration consistency pass; web typecheck, lint and
  production build pass; the UI design-system suite passes all 24 tests. The
  build still reports the existing large MapLibre chunk warning. OpenAPI and
  the generated Dart API client now include the density operation (50 schemas,
  50 operations); Flutter analyze remains unavailable because the SDK is not
  installed. No database migration was needed for this integration. PostgreSQL
  behavior and performance at catalog scale remain unverified.

### 3. Persist the instance category taxonomy

- Added `ListingCategory` and migration `listings.0004_listingcategory`.
  It seeds the current nine public categories and creates safe active entries
  for any other non-reserved category slugs already used by listings. Existing
  listing rows retain their string slugs; no category relationship is dropped.
- Added public `GET /api/market/categories` with configured labels, icons,
  order, active state and real published-listing counts. Protected admin GET
  and PUT endpoints allow the superuser to add, rename, order, activate and
  deactivate categories. `all` and `trueque` are reserved identifiers.
- New listing creation accepts only active configured slugs. Existing owners
  can still edit a listing without changing a now-inactive category. Inactive
  taxonomy rows are retained so old listing data stays interpretable.
- Added `/admin/categories` for the catalogue editor. The web home grid, map
  category panel and publishing form read the active API catalogue. Flutter's
  home block, onboarding interests, drawer shortcuts and publish picker now
  read the same API provider; its static category fixture was removed. The
  old web list remains only for design-inventory examples and the special
  “all” filter.
- Added API coverage for real counts, visibility, superuser authorization,
  duplicates, reserved slugs, unknown/inactive write rejection and editing a
  legacy listing. The admin API prevents deactivating every category. A fresh
  full API run passed all 253 tests; Ruff, Django
  checks and migration checks passed. Web typecheck and lint passed; the
  production build passed with the known large MapLibre chunk warning. The UI
  design-system suite passed all 24 tests. OpenAPI/Dart generation now has 53
  models and 53 operations. The Flutter data-flow integration is implemented,
  but Flutter analysis/tests could not run because neither Flutter nor Dart is
  installed. PostgreSQL verification is also unavailable here.
- No production or staging database was migrated. Deployments must apply
  `listings.0004_listingcategory` before serving these clients.

### 4. Paginate all homepage feeds and source directory tags from the API

- Replaced the non-map homepage's complete catalogue request and browser-side
  text/radius filtering with 24-item server-search pages and a working “load
  more” action. City, category, text, and 5/10 km filters are sent to the API;
  “any” leaves the radius unbounded. Loading, empty and failure states are
  visible in the feed.
- Map search and heatmap fetches now run in any published layout containing a
  map, not only the map-only preset.
- The category directory receives real tags aggregated from published rows
  by the taxonomy endpoint, ranked by frequency. Unpublished listings do not
  contribute. This avoids downloading listing records just to render tags.
- Added API coverage for tag ranking and exclusion of unpublished tags.
- Verification: all 253 API tests pass, including published tag aggregation
  and hidden-listing exclusion. Ruff, Django system checks and migration
  consistency pass. Web typecheck, ESLint and production build pass; UI tests
  pass (24). OpenAPI and the generated Dart client were refreshed from the
  running Django schema (53 models, 53 operations). Flutter/Dart analysis and
  PostgreSQL checks were not available. The existing large MapLibre chunk
  warning remains. No migration was needed and no staging/production state
  was changed.

## Current blockers

No technical blocker prevents work. Product policy is still needed before
setting invitation quotas, identity verification, karma economics, notification
reach defaults, transaction rating rules, paid features or external channel
behavior. Work on independent, reversible foundations continues meanwhile.

## Next concrete objective

Checkpoint the verified homepage pagination and category-tag aggregate
increment locally. Next, model demand/capability and deterministic opportunity
matching without choosing external notification policy.
