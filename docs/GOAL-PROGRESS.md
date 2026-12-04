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
| Goods and service listings | Create/edit, hide, photos, tags, city and approximate location work through the API and web; server-side search pages the public feed. Listing kind (`goods`/`services`) is explicit and searchable. Service offers also carry an optional free-form arrangement/schedule note. | Structured service mode, duration, qualifications and coverage are not modeled. Flutter cannot publish service-kind listings yet. |
| Search and scale | Legacy `GET /api/listings` remains for compatibility; paginated search and aggregate heatmap APIs serve homepage and Explorer. The 3,000-listing PostgreSQL CI fixture returned a 24-item nearest page in 4 SQL queries (50 ms); the local SQLite run returned 25 ms. Category filters use an indexed assignment-ID subquery. Five text queries against staging (390–988 matches) measured 19.6–21.4 ms median via CT108 and 27.9–29.0 ms via the public proxy. | PostgreSQL text search at 30,000 synthetic listings still scans the city/kind feed. Staging's current response times do not establish behavior for a much larger catalog; no extra index or search service is justified yet. |
| Geography and privacy | Exact owner coordinates are retained privately; public listings expose a deterministic grid center and 225 m radius. Map and feed radius search run on the server. The public staging density endpoint read 3,000 listings, returned 616 privacy cells and measured a 23.0 ms median over five requests through the public proxy. The web homepage now falls back to text/category/distance search and the database-backed feed if WebGL2 is unavailable or the map fails to initialize. | Staging and its database remain SQLite. The staging request timing includes the public network/proxy path; it is not an isolated API-server measurement. A read-only CT108 SQL microbenchmark found 1.3–2.2 ms catalogue/bounding-box reads at 3,000 listings. Automated browser verification with WebGL2 disabled remains outstanding; no PostGIS dependency is justified by current evidence. |
| Categories and tags | Categories are stored per instance, operator-editable, and listing writes require active configured slugs. Listings support up to ten category assignments while retaining the primary slug for old clients. The web consumes the catalog API and displays all assigned category labels across discovery surfaces. Tags remain up to eight slug strings in JSON, with a normalized relational projection used for aggregation and matching. PostgreSQL CI now runs migrations and the API suite. A 30,000-listing PostgreSQL fixture measured category filtering and informed an indexed candidate-ID subquery. | Staging latency and larger real-catalog behavior remain unmeasured. A first-class, operator-managed tag taxonomy is absent; tags are still free-form validated slugs. |
| Money and barter | Listings allow cash, barter or both. Structured barter has private offers, counteroffers, state transitions and bilateral completion. Listing-linked cash/service closure has seller report and buyer confirmation. Accepted barter reserves one-time listings, cancellation releases reservations, and bilateral completion marks one-time listings sold while ongoing listings remain available. `/my-transactions` now combines both transaction types for either participant and links back to Messages. | Reciprocal ratings and Karma are absent; quantity, partial fulfillment and correction policies remain undefined. |
| Direct/reverse push | Private needs, capacities and explicit interests; deterministic type/category/cash-or-barter/tag/city/approximate-radius matching; opted-in published goods and service listings; deduplicated notices and private need replies. A separate community-offer opt-in reaches members with saved map centers within their configured 1–50 km radius, without requiring a saved interest. Both offer paths honor blocks and share the rolling daily cap. Notices track their matching sources separately so opt-outs and listing changes preserve any still-valid reason while delivered notices remain history. Need and capacity creation have configurable daily member limits. PostgreSQL CI verifies bounded 3,000-record matching and notification fan-out. Need discussions are grouped with listing and barter activity in `/messages`, carry per-recipient read state and contribute to the global unread badge. Opportunity cards remain the matching and first-contact path; the web inbox progressively loads pages from both notice streams. | Community offers currently cover all categories in configured cities where a member saved a map center; category-specific community campaigns, background delivery and semantic matching are not implemented. Matching remains synchronous and database-local. A manual report-only cleanup for never-delivered notices from closed/expired needs is available; delivered-history retention remains intentionally undefined. |
| Community and trust | Operator and member invitations are single-use, hashed, expiring and revocable; member inviter/redeemer relations are tracked with a configurable rolling quota. Members can silence/un-silence other members to stop direct contact and push notices. Listing reports and private reports for listing, barter and opportunity messages have superuser hide/dismiss/restore moderation with audit history. Auth failures use shared DB-backed limits. PostgreSQL 16 CI verifies API tests and row-lock concurrency cases. | Appeals, member/profile reporting, waitlist, transaction reputation and trust levels are absent. Staging currently leaves `LIMEN_TRUSTED_PROXY_CIDRS` empty, so address limits share the local Gunicorn peer; the exact two-hop client-address policy needs configuration. |
| Karma | No model or API. | Reward rules and abuse controls depend on completed exchanges; economic value is intentionally undecided. |
| Semantic discovery | Text matching and refinement run in the API; visible tags and multiple persisted categories support deterministic search and matching. | Private shadow tags, a semantic matching provider interface and local-model integration are absent. Basic exchange must remain independent of AI. |
| Mobile and channels | Flutter has server discovery, branding, layouts, map, a publishing wizard, public paginated browsing and detail. Its feed and detail now resolve all assigned category labels from the instance catalog, with slug fallback. OpenAPI exposes revocable bearer auth for member endpoints. | Flutter does not yet persist or send member tokens, so favorites, messages, structured exchange and internal notifications are not available in the app. No WhatsApp integration. |
| Operations and quality | CI run `47216452203` passed API tests on Python 3.12/3.14, PostgreSQL 16 (including all benchmarks), and web/design checks. Public staging redirects HTTP to HTTPS, returns one-year HSTS, and applies `nosniff` and frame denial to static and API responses. A read-only 2026-12-03 audit verified SQLite integrity and measured the real staging catalog/storage. | The overall CI run remains red because this instance repo has not configured the Neutrality job's `LIMEN_DENYLIST` or `LIMEN_INSTANCE=true` variable, and Flutter analysis reports 24 issues; Flutter work is paused by owner request. Do not bypass the Neutrality guard in source or change GitHub variables without owner authorization. `manage.py check --deploy` reports W008 because HTTPS redirect is handled at CT100, and W005/W021 because HSTS does not include subdomains or preload. Those broader HSTS policies remain off pending domain-wide operator decisions. Synthetic CI timings are not staging latency or runtime metrics. Staging has no scheduled `cleanup_auth_throttles` job. Monitor database/media growth as the catalog expands. |

### Baseline note

The checks below are the initial baseline. The matrix above is maintained as a
current-state summary and the incremental sections retain historical
checkpoints. Flutter's original browsing gap was partly closed by section 8:
it now has public feed/detail browsing, but Flutter runtime verification is
pending because the SDK is absent here. Member authentication and private
marketplace parity remain incomplete in Flutter.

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
   work: inspect PostgreSQL plans and deployment timings. Local SQLite search
   and multi-category fixtures are recorded in sections 29 and 34; they do not
   establish production scale.
3. **Persistent category taxonomy.** Implemented and checkpointed as a
   per-instance catalogue with operator controls, safe inactive state for
   existing listing slugs and web category filters. Section 34 adds persisted
   multi-category listings while retaining the old primary-slug contract;
   PostgreSQL query plans and mobile authoring remain to verify.
4. **Demand and capacity, then reverse/direct circulation.** The first
   end-to-end layer is implemented: needs/capacities, deterministic matching,
   opt-in listing matches, queued in-app notices with expiry/deduplication and
   private replies. Three-thousand-row SQLite fan-out fixtures now cover the
   main matching directions. Broad direct offers now use member opt-in, saved
   map centers, a configurable radius and the shared delivery cap. Remaining:
   category-specific community campaigns and external notifications, which
   remain off.
5. **Structured barter and transaction lifecycle.** Implemented: explicit
   offers, counter-offers, valid state transitions, bilateral barter
   completion and private message context. Cash/service completion is now
   reported by the seller and confirmed by the buyer in the listing-linked
   Messages thread. One-off listings are reserved while pending and hidden
   after confirmation; ongoing listings remain available. Accepted barter now
   reserves one-time listings; cancellation releases them, and bilateral
   completion marks them sold. A private unified history view is implemented.
   Ratings, Karma, partial quantities and correction policy remain pending.
6. **Community safety and trust.** Add configurable member invitations,
   reporting/moderation, abuse controls and reputation based on confirmed
   exchanges. Do not collect identity documents. Verify the new shared
   login/registration/TOTP throttles with PostgreSQL and staging proxy settings.
7. **Paused by owner — mobile parity.** Keep Flutter feature work paused until
   the owner explicitly resumes it. When resumed, add member authentication
   first, then browse, search, publishing, messages, opportunity inbox and
   transactions against the same instance-neutral APIs; generate and commit
   API clients from OpenAPI.
8. **Optional semantic matching and sustainability hooks.** Listing
   multi-category assignment is implemented; add shadow-tag foundations and a
   provider-neutral optional semantic interface. Keep local/deterministic
   operation complete. Defer karma value, payments, logistics, guarantees and
   external channels until policies are defined; add reversible interfaces
   only where they reduce later work.
9. **Operational confidence.** The PostgreSQL 16 CI job already runs
   migrations, the API suite and load fixtures. Obtain a passing run for the
   current checkpoint and inspect query plans; extend privacy-safe aggregate
   performance or delivery metrics only where they answer an operational
   question. Add optional infrastructure only when measurements establish a
   need.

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

### 5. Add needs, capacities and the internal opportunity loop

- Added `MarketNeed`, `MemberCapacity`, `OpportunityNotice`,
  `OpportunityMessage`, and `OpportunityPreference`, with migrations
  `listings.0005` through `listings.0009`. Need requests support goods/services,
  one configured category, optional tags and city, a private optional point,
  a 1–50 km radius and member-selected expiry from 1 to 30 days. Members can
  close needs and pause/reactivate capacities.
- Matching is deterministic and provider-neutral. Type, category and city must
  match; when both records have tags, at least one tag must overlap. A need
  with a point matches providers with a point inside its radius, using rounded
  public grid centers; exact points never leave owner-only endpoints. A
  city-wide need can match a located listing. Services match declared
  capacities; goods match capacities and, when a listing owner opted in,
  published listings.
- Publishing a need notifies matching active capacity owners and opted-in
  listing owners. Creating/updating a listing sends an opportunity to owners
  with a matching open need. Need publication itself is the requester's
  explicit opt-in; capacities default active and can be paused; listing
  matching defaults off and has a member control on `/opportunities`.
- Added a private in-app opportunity inbox and reply threads. Only the request
  owner and matched members can read/respond. A new reply reopens the
  recipient's notice. Notices deduplicate per need/member and remain queued
  until delivered. Closed/expired needs leave the inbox; needs expire after a
  selected number of days.
- Added per-instance settings: daily notice delivery defaults to 10 per rolling
  24 hours, need creation to 10/day and opportunity replies to 20/hour. These
  are environment-configurable and zero disables that action. No external
  notification provider or AI service is used.
- Added the `/opportunities` web page with needs, capacities, inbox,
  conversations and listing opt-in, linked from the avatar menu and mobile
  drawer. Added English and Spanish strings and generated Flutter API methods;
  Flutter screens do not yet consume these endpoints.
- Verification: all 267 API tests pass, including matching, deduplication,
  geographic privacy, opt-in, private conversations, expiry/rate-limit
  behavior. Ruff, Django checks and migration consistency pass. Web typecheck,
  ESLint and production build pass; the UI design-system suite passes all 24
  tests. OpenAPI and generated Dart now include 63 models and 65 operations.
  Flutter/Dart analysis and PostgreSQL verification were unavailable. Build
  retains the existing large MapLibre chunk warning. Migrations were applied
  only to isolated test databases, never staging or production.
- Known gaps: matching candidate scans and notice fan-out have not been
  benchmarked at large scale; no background worker or external push exists;
  notification settings are deployment environment values rather than
  operator-editable rows; broad direct-offer campaigns and message moderation
  implemented. Turning listing opt-in off does not retract notices already
  queued while it was on.

### 6. Implement structured barter negotiations

- Added `BarterTransaction`, `BarterOffer` and `BarterMessage` with migration
  `listings.0010_bartertransaction_barteroffer_bartermessage_and_more`. The
  transaction retains listing titles if a listing is later deleted; each
  counteroffer is a separate history record and supersedes only the pending
  offer. A pending offer can be accepted or rejected by the other participant.
- Either participant may cancel while the exchange is pending or accepted.
  Once accepted, each member confirms independently; the exchange becomes
  completed only after both confirmations. Endpoints check participant access,
  ownership and publication status, reject cash-only target listings and lock
  transaction state during updates. Messages are private and cannot be added
  after rejection, cancellation or completion.
- A private paginated `/market/barter-listings` endpoint returns only IDs and
  titles from the signed-in member's published listings. The web's former
  disabled “offer barter” action uses it to let a member choose any of their
  listings without fetching photos. `/exchanges`, linked from desktop and
  mobile account navigation, shows proposal history,
  accept/reject/counteroffer controls, private messages,
  cancellation and bilateral confirmation. English/Spanish strings and the
  generated Flutter API contract were updated; Flutter screens still do not
  consume these methods.
- Deliberate product boundaries: completing a barter does not reserve or hide
  either listing, transfer money, or award karma/reputation. Ratings remain
  pending a defined policy and abuse controls. Conversation messages are
  limited to 20/hour per member by default, configurable per instance.
  Proposal notices are not sent; parties see proposals in the exchange inbox.
  The API list is capped at the latest 100 exchanges.
- Verification: all 272 API tests pass, including barter state transitions,
  participant privacy, the full owner-only listing picker and configurable
  message limits. Ruff, Django checks and migration consistency pass. Web
  typecheck, ESLint and production build pass; UI suite passes all 24 tests.
  The build retains its existing large MapLibre chunk warning. Generated
  OpenAPI and Dart client contain 70 models and 71 operations. PostgreSQL and
  Flutter/Dart runtime checks are unavailable. No staging/production data or
  services were touched.

### 7. Add community listing reports and operator review

- Added `ListingReport` with migration `listings.0011_listingreport` and
  `ListingReportReview` plus restoration tracking in
  `listings.0012_listingreport_listing_hidden_by_report_and_more`. Members can
  report another member's published listing under spam/scam, misleading,
  prohibited content, privacy or other. Each member can have one open report
  per listing; the default limit is five reports per rolling day and is
  configurable as `LIMEN_LISTING_REPORTS_PER_DAY` (zero disables submissions).
- Reports snapshot listing title and owner display name, but include no
  coordinates. Only superusers can read the paginated moderation queue or
  resolve reports. Dismissal, hiding and restoration are audited with reviewer
  and timestamp. A report can restore only a listing that this report itself
  hid, preventing a report action from republishing a listing hidden earlier.
- The public listing detail now offers a report form to signed-in members. The
  admin console has a translated reports queue with status filters, server
  pagination, and hide/dismiss/restore actions. No email, external provider or
  automatic moderation model is involved. Report submitters do not yet have a
  status or appeal screen; moderation currently covers listings only.
- Verification: all 278 API tests pass, including six report-specific cases
  covering duplicate and
  self-report rejection, hidden listings, submission limit, superuser-only
  review, hide/dismiss/restore audit, safe restoration and 50-item pagination.
  Ruff, Django checks and migration consistency pass. Web typecheck, ESLint,
  production build and the UI suite (24 tests) pass; the existing large
  MapLibre chunk warning remains. Generated OpenAPI and Dart contain 75 models
  and 74 operations. PostgreSQL and Flutter/Dart runtime checks remain
  unavailable. No staging/production database was migrated.

### 8. Replace the Flutter listing feed placeholder with real browse data

- The mobile home feed now calls `GET /api/market/listings` for 24-item pages,
  sending the selected city, active category and submitted text query. It uses
  API totals and next-page metadata, and displays real title, price, exchange
  mode, author, description and first photo. Category controls now update the
  live feed instead of being decorative.
- Feed cards open the new public `/listings/:id` mobile detail screen, which
  loads `GET /api/listings/{id}` and shows the real photo, exchange terms,
  details, tags, availability and pickup area. No synthetic listing fixtures
  are used in these screens.
- Native authentication remains undefined, so detail stays read-only: no
  contact, favorite, report or transaction actions are shown. MapLibre still
  does not draw listing markers or search results; results are visible in the
  feed. No new package dependency was added; Intl and GoRouter were already
  dependencies.
- Verification is incomplete: Flutter/Dart are not installed in this
  environment, so `flutter analyze`, `flutter test` and app builds could not be
  run. The API suite verifies backend contracts but does not compile this
  client change. Do not treat mobile compilation as passing. No API schema or
  database migration changed.

### 9. Make listing type (good/service) a persisted, searchable field

- Added `Listing.kind` (`goods` or `services`) with migration
  `listings.0013_listing_kind`; existing records receive the backwards
  compatible `goods` default. Added a city/type/category/publication/date index
  for the type-filtered feed.
- The server validates and returns `kind`, and `/api/market/listings` accepts
  the type filter. The web publication flow now asks Product/Service and keeps
  the value while editing. The full-body Explorer exposes an all/products/
  services filter and sends it to the server. The dashboard service KPI now
  counts this explicit type instead of inferring from category. Spanish and
  English copy are included.
- Verification: all 281 API tests pass; Ruff lint and formatting, Django system
  and migration checks pass.
  Web typecheck, lint, production build and UI tests (24) pass. OpenAPI and the
  generated Dart client were regenerated (75 models, 74 operations). Flutter
  analyze/test/build could not run because Flutter/Dart are not installed;
  PostgreSQL compatibility was not exercised. The production web build still
  reports the known large MapLibre chunk warning.
- The migration is additive and defaults old rows to goods. It was checked for
  model/migration consistency but was not applied to any staging or production
  database.
- This does not yet add service-specific fields (format, duration,
  qualifications) or an actionable availability schedule; those need domain
  design and remain follow-up work.

### 10. Let members track their listing reports

- Added authenticated, paginated `GET /api/market/my-reports`, scoped to the
  current reporter. Its response includes only the report's listing snapshot,
  reason/details, status, submission time and resolution time; it omits
  reporter/reviewer identities, review history and coordinates.
- Added a responsive web page reachable from the account dropdown and mobile
  navigation. It shows submitted reports, current state, and the date an
  operator resolved them. Existing reports remain private to their submitter.
- Verification: all 282 API tests pass, including anonymous rejection,
  reporter isolation, response-field minimization, no-store, pagination and
  status changes after moderator action. Ruff lint/format, Django checks and
  migration consistency pass. Web typecheck, lint, production build and UI
  tests (24) pass. OpenAPI/Dart regenerated (77 models, 75 operations).
  Flutter/Dart runtime verification remains unavailable. This is status
  visibility, not an appeal workflow; appeal policy remains undefined.

### 11. Deliver new offers to members with saved interests

- Added private `MarketInterest` records with listing type, category, tags,
  optional city, optional saved search center and radius. Members can add,
  pause/reactivate and remove them. The active-interest limit is configurable
  as `LIMEN_OPPORTUNITY_INTERESTS_PER_MEMBER` (default 20).
- Added the independent `receive_offers` opt-in. Both offer notices and
  need-match notices remain disabled until explicitly enabled. Turning off
  offer delivery discards still-pending offer notices. Enabling preferences or
  creating an interest does not fan out historical listings; only future
  publications generate offer notices.
- Generalized deduplicated `OpportunityNotice` to reference exactly one need
  or listing. Need notices still expire with the need; offer notices remain
  available while the listing is published. Both share the existing rolling
  daily delivery cap. New offer cards link to listing detail so members can
  contact the publisher through the established flow. No external channel or
  provider is used.
- Matching is synchronous and deterministic on listing type, category, tag
  overlap, city (blank means all cities) and approximate public-area radius.
  Exact interest coordinates remain private and notifications expose the
  listing's already-approximate point. Matching a listing now also respects
  `Listing.kind` for open service needs.
- Verification: all 80 API listing tests pass; Ruff, `makemigrations --check`,
  and Django system checks pass. Web typecheck, lint and production build pass.
  OpenAPI and the generated Dart client were refreshed (80 operations). The
  build reports the existing large MapLibre chunk warning. Flutter/Dart and
  PostgreSQL runtime environments are unavailable here. No real database has
  been migrated.
- Compatibility: `/market/opportunities` retains its need-only response
  contract; `/market/offers` is additive and the web inbox combines both. Old
  preference clients may omit `receive_offers`; omission preserves its stored
  value.

### 12. Reconcile the product vision with implemented flows

- Updated `docs/PRODUCT-VISION.md` to distinguish target concepts from current
  behavior: structured barter and need/capacity/interest matching now exist;
  ratings, Karma, member-issued invitations, background delivery and external
  channels remain gaps. It records that needs do not express exchange-mode
  preference and that matching uses visible listing tags, not shadow tags.
- Documentation-only update; no runtime behavior changed.

### 13. Service fulfillment notes and matching query fixture

- Added optional `Listing.service_details` (240 characters), stored and exposed
  through listing responses. It is accepted only for service offers; goods
  always return an empty value. Older create clients may omit it. Older edit
  clients that omit the field preserve the saved value.
- The web publisher labels the field for service arrangement/availability,
  includes it in the preview, edit form and listing detail; the Flutter public
  detail displays it. The Flutter publishing wizard still has no service-kind
  selection, so it cannot author this field yet.
- Migration: `listings.0015_listing_service_details`, additive with an empty
  default. It has not been applied to a real instance.
- Added a deterministic matching fixture with 250 compatible interest rows
  across one member. It asserts one deduplicated notice and at most four SQL
  queries, guarding against per-interest query growth. This is a query-count
  regression check, not a wall-clock benchmark; PostgreSQL measurements remain
  necessary before choosing indexes or an external matching service.
- Verification: all 287 API tests pass, including legacy edit preservation and
  the 250-interest bounded-query fixture. Ruff, formatter, migration
  consistency and Django checks pass. Web typecheck, lint and production build
  pass. OpenAPI/Dart client regenerated (80 operations). Flutter SDK is
  unavailable for analyzer/runtime verification; PostgreSQL performance and
  migration execution remain unverified.

### 14. Shared authentication throttles and PostgreSQL CI coverage

- Added persistent `AuthThrottleBucket` rows keyed by a secret HMAC of account
  identifiers or addresses. Password failures are limited by account and
  address; registration plus invite validation are limited by address; TOTP
  failures are limited by operator account and address, in addition to the
  existing five-attempt pre-auth session window. Responses include `429` and
  `Retry-After`. Successful password/TOTP checks clear only the relevant
  account bucket; successful users do not reset shared address counters.
- Default windows and thresholds are configurable through `.env.example`.
  Forwarded addresses are ignored unless the app-facing peer matches an
  explicitly configured `LIMEN_TRUSTED_PROXY_CIDRS` network; malformed chains
  fall back to the peer address. No real proxy configuration was changed.
- Added `cleanup_auth_throttles`, intended to run daily, to prune bucket rows
  idle for 30 days. Stored keys are HMACs, not raw emails, usernames or IPs.
- Migration: `accounts.0003_auththrottlebucket`; not applied to a real DB.
- Added a PostgreSQL 16 CI job that applies migrations and runs the API suite,
  plus a PostgreSQL-only concurrent row-lock test. This environment has no
  PostgreSQL server or Docker runtime, so that job and test have not run here.
- Verification: all 295 discovered local API tests pass with one
  PostgreSQL-specific test skipped (294 executed); Ruff, formatting, migration
  consistency and Django system checks pass. `check --deploy` also ran and
  reports expected local-development warnings for DEBUG, secret key and TLS
  flags; this is not evidence of deployment readiness.

### 15. Make listing privacy areas visible on the map

- Clarified the visual target: this concerns the soft area that represents a
  listing's approximate public location, not the numeric result counters.
- The existing radial image already fades to transparency and has no outline;
  it was only drawn for a group after selection. The map now draws that same
  privacy halo for nearby listing groups by default. Numeric counters remain
  separate and continue opening the matching listings.
- No API, stored location or privacy radius changed. The map still uses the
  server-provided approximate coordinates and radius.
- Verification: web TypeScript production build and ESLint pass. Vite retains
  the known large MapLibre bundle warning. No browser visual regression test is
  configured for this component.

### 16. Add service listings to the Flutter publisher

- The Flutter draft now has a goods/services kind (defaults to goods for
  compatibility) and an optional 240-character service arrangement note.
- The publisher selects the kind, shows the appropriate pickup or service
  details field, previews the service note, and submits `kind` plus
  `service_details` through the existing multipart endpoint. English and
  Spanish copy is in the web dictionaries and Flutter localization snapshots.
- Added a repository test for the multipart fields. Flutter/Dart is not
  installed in this environment, so the mobile analyzer and test suite have
  not run. API compatibility follows existing optional form fields; no
  backend migration is needed.

### 17. Filter the Flutter feed by listing type

- Added an all/products/services selector to the feed. It passes `kind` to
  `GET /api/market/listings`, which filters before pagination on the server.
  Changing kind clears old rows and restarts at offset zero, alongside the
  existing city, category and text filters.
- Added an API-client test for the request path and filter query parameter.
- Flutter tests and analyzer could not run because Flutter/Dart are absent.

### 18. Measure spatial search at 3,000 listings

- Added an opt-in Django `TestCase` benchmark that builds 3,000 nearby rows in
  its rollback-only test database, requests a 24-item nearest page, checks the
  total and pagination metadata, enforces at most four SQL queries, and prints
  elapsed time plus backend name. It cannot modify the configured instance DB.
- Local in-memory SQLite result: 18.8 ms, three SQL queries, 3,000 matches and
  24 returned rows. This is a reproducible local baseline, not a production
  latency claim.
- Added a dedicated PostgreSQL 16 CI step to run the same benchmark after the
  API suite. It will provide the cross-backend measurement once that workflow
  runs; it has not run from this local checkout.
- Verification: local benchmark passed at 18.8 ms / 3 SQL queries; the full API
  suite found 296 tests (294 executed, two expected skips). Ruff, formatter,
  migration consistency, Django checks, workflow formatting and `git diff
  --check` passed. The full API suite's standard run did not include the
  opt-in benchmark; that was run separately as described above.

## Current blockers

No technical blocker prevents work. Product policy is still needed before
setting invitation quotas, identity verification, karma economics, transaction
rating rules, paid features or external channel behavior. Work on independent,
reversible foundations continues meanwhile.

### 19. Establish revocable member bearer authentication for native clients

- Added `MobileAccessToken`, an expiring and revocable bearer credential. The
  database stores only SHA-256 digests; raw secrets are returned once and token
  responses are non-cacheable. Last-use timestamps are throttled to one write
  per five minutes per token.
- Added `POST /auth/token` and `POST /auth/token/logout`. Issuance shares the
  existing account/address password throttles, refuses inactive/operator
  accounts, creates no Django browser session, and defaults to a 30-day
  lifetime configurable from 1–90 days. Existing member endpoints accept
  either verified cookie sessions or bearer credentials. Operator APIs remain
  on the separate TOTP-verified session auth.
- Added `cleanup_mobile_tokens` for daily pruning after 30 days of revocation
  or expiry; recent revoked/expired rows remain available for short-term audit.
- Added the `accounts.0004_mobileaccesstoken` migration, generated OpenAPI and
  Flutter API client updates, and deployment/API documentation. Native client
  use over HTTPS is the expected deployment; Flutter Web requires separate
  exact-origin CORS and token-storage decisions. No CORS policy was widened.
- Security coverage checks token hashing, non-cacheable/no-cookie issuance,
  authenticated reads and writes, expiry, revocation, operator refusal,
  shared throttles, token cleanup and OpenAPI schemes. Targeted auth tests
  passed (21 tests). Full API suite passed (302 discovered, 300 run, 2 skips).
  Ruff, Django checks and migration consistency passed. PostgreSQL CI has not
  yet run this migration, and Flutter analyzer/tests remain unavailable because
  the SDK is not installed.
- Remaining vertical slice: add OS-backed token persistence and bearer
  injection to Flutter, then expose sign-in/sign-out and member screens. Do not
  store the token in plain preferences. Current secure-storage package choice
  remains unverified in this environment.

### 20. Let members invite people into their community

- Added owner-scoped invitation history and creation/revocation endpoints.
  The existing single-use token model now records member inviter and redeemer
  as a traceable relationship; the raw token remains returned once only.
- Added a per-instance rolling quota (`LIMEN_MEMBER_INVITES_PER_30_DAYS`,
  default 3, range 0–50; 0 disables member invitations). Used and revoked
  invitations consume quota for their 30-day window. The quota check is
  serialized by locking the issuer row, and `Retry-After` indicates when an
  invite slot is expected to reopen. Admin invite controls remain separate.
- Hypothesis: a small initial cap supports trusted local growth without making
  the invite graph an irreversible gate. Communities can change the quota or
  disable it, so this does not establish a permanent cascade policy.
- Added the member-facing invitation page, account-menu and drawer links,
  optional email binding, copyable invite URL, status/history and pending-link
  revocation. The UI makes clear that links expire in seven days and no email
  is sent. Private invite listing responses are `private, no-store`.
- No new dependency or migration was needed. Email addresses are validated;
  invitation history is scoped to its issuer. A member can see the email of a
  person who redeemed their invite, as already exposed in the operator history.
- Tests cover quota enforcement, revocation, owner isolation, validation,
  cache policy, one-time token handling and the complete registration path.
  Full API suite passed (307 discovered, 305 run, 2 expected skips); Ruff,
  formatting, migration consistency and Django checks passed. Web lint and
  production build passed; Vite still reports the existing large MapLibre
  bundle warning.

### 21. Measure reverse-push matching fan-out

- Added an opt-in rollback-only benchmark that creates 3,000 published listings
  in one city/category, opens a matching need, checks that one supplier receives
  one notice regardless of listing count and enforces a maximum of six SQL
  queries. No configured instance data is touched.
- Local SQLite run: 29.6 ms, five SQL queries, 3,000 candidate listings and one
  recipient. This is a local baseline, not a production latency claim. No
  optimization was justified by this single measurement; matching remains
  deterministic and privacy-safe.
- Added a PostgreSQL CI step for the same fixture so backend latency/query
  behavior can be compared when CI runs. No PostgreSQL result is claimed yet.
- Verification: benchmark passed locally at 29.6 ms / five queries. Full API
  suite passed (308 discovered, 305 run, 3 expected skips); Ruff, formatting,
  migration consistency, Django checks and `git diff --check` passed. Prettier
  validated the edited CI workflow; PostgreSQL CI has not yet run.

### 22. Audit barter lifecycle transitions

- Added `BarterEvent` records for the initial offer, counteroffers, acceptance,
  rejection, cancellation and each member's completion confirmation. Events
  retain the actor name snapshot, actor reference, associated offer when
  relevant, status before/after and timestamp. They are created in the same
  transaction as each exchange mutation.
- Participant-only barter responses include the event history; the exchange
  page now shows attributed status changes and localized timestamps alongside
  the existing offer list and private conversation. Repeating a completion
  confirmation is now rejected instead of creating an ambiguous duplicate.
- Migration `listings.0016_barterevent` adds the history table. Existing rows
  are not backfilled because prior cancellation/rejection actor attribution
  cannot be reconstructed reliably; their current status, offers and messages
  remain available, and new actions are fully attributed.
- No rating values, public reputation or economic rewards were introduced.
  These remain subject to community policy and abuse controls.
- Verification: barter lifecycle tests passed (6 tests); full API suite passed
  (309 discovered, 306 run, 3 expected skips). Ruff, formatting, migration
  consistency and Django checks passed. Web lint and production build passed;
  Vite retains the known large MapLibre bundle warning. OpenAPI and the
  generated Dart client were refreshed. The migration ran only in the isolated
  test database; it was not applied to an instance. Flutter analysis and
  PostgreSQL CI remain unverified here.

### 23. Let members manage lost mobile sessions

- Added a private active-session inventory and owner-scoped revocation API.
  The raw bearer secret is never returned; timestamps and whether the caller's
  bearer matches the session are the only session details exposed.
- Added an account page linked from the avatar menu and navigation drawer.
  Members can revoke tokens from a web session or another active bearer token,
  so a lost device does not need to be available to sign it out.
- Capped simultaneous active mobile tokens per member (default 10, configurable
  from 1–50). Issuance serializes the cap check on the member row. When at the
  cap, a member can revoke an old session before obtaining a new one. Session
  rows continue to be pruned after the 30-day audit retention period.
- No migration or dependency was needed. Full API suite passed (313 discovered,
  310 run, 3 expected skips); Ruff, formatting, migration consistency and
  Django checks passed. Web lint and build passed; Vite retains its known large
  MapLibre bundle warning. OpenAPI and generated Dart API client were refreshed.
  Flutter still does not persist or send tokens, and Flutter analysis is not
  available in this environment.

### 24. Add member reporting and reversible moderation for private listing messages

- Added `MessageReport` and `MessageReportReview`, with migration
  `listings.0017_listingmessage_is_hidden_messagereport_and_more`. Only a
  message participant can report it. Duplicate open reports are refused, and
  the existing per-member daily report quota is shared with listing reports.
- The superuser-only `/admin/message-reports` queue shows the reported message
  snapshot, reporter, participants, reason and optional details. It does not
  expose surrounding conversation history. Hiding removes the message from
  participant inboxes and prevents replies; restoring is allowed only when
  this report itself hid the message. Dismiss, hide and restore are timestamped
  and attributed in an audit trail.
- Added a report action in the member inbox. The inbox is now marked
  `private, no-store`. Other message channels (barter and opportunity messages)
  still have no reporting/moderation interface; appeals and retention policy
  remain undecided and were not invented in this increment.
- Verification: all 315 API tests passed (312 run, 3 expected skips), including
  participant authorization, duplicate report prevention, moderator-only
  access, hiding and restoration. Ruff, formatting, migration consistency,
  Django checks, web lint and production build passed. The build retains the
  existing large MapLibre chunk warning. Flutter/PostgreSQL CI remain
  unavailable locally. Migration was exercised only against the isolated test
  database and has not been applied to any instance.

### 25. Extend private-message moderation to barter and opportunity conversations

- Generalized the report target with explicit nullable foreign keys for listing
  inquiry, barter and opportunity messages, a target discriminator, a
  same-target uniqueness key and a database check requiring exactly one target.
  Migration `listings.0018_remove_messagereport_one_open_msg_report_member_and_more`
  classifies preexisting reports as listing inquiries and leaves existing
  messages visible.
- Added participant-scoped report endpoints and report forms inside barter and
  opportunity conversations. The existing admin queue identifies the message
  channel while retaining one review flow, daily quota, audit trail and
  reversible hide/restore behavior. Hiding removes only the target message from
  its conversation response; it does not expose adjacent conversation history
  to the moderator.
- API coverage checks both channel types, queue context, moderation dispatch
  and removal from participant conversation responses. Appeals and retention
  policy remain undefined and out of scope until product policy is decided.
- Verification: full API suite passed (316 discovered, 313 run, 3 expected
  skips); Ruff, formatting, migration consistency and Django checks passed. Web
  lint and production build passed; the existing large MapLibre bundle warning
  remains. OpenAPI and the generated Dart API client were refreshed. The
  migration was exercised against the isolated test database only; it has not
  been applied to any deployed instance. Flutter analysis and PostgreSQL CI are
  still unavailable locally.

### 26. Let members track all of their report types in one private history

- Extended `GET /market/my-reports` to merge the member's listing and message
  reports into a single newest-first page. Pagination is applied after merging;
  each source query is bounded to the requested offset plus page size.
- The response uses explicit target/channel discriminators. It does not include
  message body snapshots, reporter or reviewer identities, review history or
  location data. Existing listing-report fields remain available for older web
  consumers; the current web page now labels message reports by channel.
- Added coverage for the merged pagination and response minimization. This is
  report tracking only; members cannot yet appeal a decision or report another
  member profile. Appeals and identity-linked profile moderation need policy.
- Verification: all 317 API tests passed (314 run, 3 expected skips), including
  merged pagination, target discrimination and response minimization. Ruff,
  formatting, migration consistency and Django checks passed. Web lint and
  production build passed; the existing large MapLibre bundle warning remains.
  OpenAPI and generated Dart client were refreshed. This API-only response/UI
  increment requires no database migration. Flutter analysis/PostgreSQL CI
  remain unavailable locally.

### 27. Give members a reversible way to stop unwanted direct contact

- Added `MemberBlock`, unique per blocker/blocked pair and protected by a
  database constraint against self-blocking. Authenticated members can inspect
  their own paginated list, check one profile, and silence or un-silence an
  active member. The other member is not notified and cannot query who silenced
  them.
- A block prevents new listing messages, barter requests, counteroffers and
  conversation messages, opportunity replies, and matching notices in both
  directions. Pending/delivered opportunity notices between the pair are
  removed when the block is created. Existing listings and transaction history
  remain readable; reject/cancel actions remain available to close an existing
  barter exchange. Unblocking restores future matching/contact eligibility.
- Added a profile action, server-side enforcement, and coverage for private
  block state, idempotent updates, no self-block, clearing/suppressing notices,
  denied messages/barters, and restored matching after unblocking.
- Migrations `listings.0019_memberblock` and
  `listings.0020_memberblock_member_block_reverse_idx` add an empty block table
  and an index for reverse lookups; existing accounts and conversations are
  unchanged. Verification: all 319 API
  tests passed (316 run, 3 expected skips); Ruff, formatting, migration
  consistency and Django checks passed. Web lint and production build passed;
  the existing MapLibre bundle warning remains. The offer-matching query-count
  guard still passes with the pre-block query bound. OpenAPI and generated Dart
  client were refreshed. The migration ran only in the isolated test database;
  it has not been applied to any instance. Flutter analysis and PostgreSQL CI
  remain unavailable locally.

### 28. Aggregate category tags in the database

- Replaced the published-listing scan and Python JSON decoding in the category
  directory with a grouped database query over a normalized `ListingTag`
  projection. The public taxonomy response and the existing `Listing.tags`
  JSON field remain compatible; tags are still single-label strings rather
  than a separately managed taxonomy.
- Added an idempotent migration backfill for existing rows, unique per-listing
  tag constraints, and synchronization on ordinary model saves. The listing
  editor uses a bulk update, so it synchronizes this projection explicitly in
  the same transaction. Invalid historical values and duplicate tag strings
  are ignored by the projection; the source JSON is preserved.
- Added tests for published-only tag aggregation, SQL grouping and bounded
  query count with a 120-row fixture, duplicate values, model-save updates,
  and the editor's bulk-update path. No production or staging database was
  changed. Applying migration `listings.0021_listingtag` to a test/staging
  instance is required before it serves the updated code.
- Verification: all 321 API tests passed (318 run, 3 expected skips); Ruff,
  formatting, migration consistency and Django checks passed. The focused
  aggregation test confirms the endpoint uses one grouped query for tags and
  remains within four total queries with 120 listings. This uses the isolated
  SQLite test database; PostgreSQL performance and staging migration remain
  unverified.

### 29. Narrow reverse-push candidates by indexed tags

- Need-to-supply matching now asks the database for published listings with a
  matching indexed tag, while retaining untagged offers as eligible. The
  existing Python checks still apply approximate distance and validate each
  candidate before creating a notice. This keeps privacy filtering and notice
  deduplication unchanged while avoiding iteration over unrelated tagged
  listings in the same city/category.
- Added coverage that inspects the candidate SQL join and checks both matching
  and non-matching tags plus the untagged-offer rule. The 3,000-row performance
  fixture has 150 matching tagged listings and 2,850 unrelated-tag listings;
  the indexed candidate query returns exactly 150 and matching creates one
  deduplicated notice in six SQL queries (7.9 ms in this local SQLite run).
  The elapsed time is only a local synthetic measurement, not a production or
  PostgreSQL result.
- The performance fixture bulk-creates listings, so it explicitly populates
  the derived tag index just as migration `0021` does for existing records.
  Normal API writes synchronize it automatically. No external database was
  touched.
- Verification: all 322 API tests passed (319 run, 3 expected skips); Ruff,
  formatting, migration consistency and Django checks passed. The focused
  matching tests verify tag compatibility, the untagged-offer rule and an SQL
  join to the index. The isolated 3,000-row SQLite performance fixture passed;
  PostgreSQL query plans and real fan-out remain unverified.

### 30. Batch offer notifications across open needs

- New offers, newly opted-in listing suppliers and declared capacities now
  collect compatible needs in bounded batches, filter member blocks with a
  correlated database check, and bulk-create notices. Exact need/recipient
  pairs remain idempotent under the existing unique constraint; repeated
  publication produces no duplicate notice. Blocks work in both directions.
- Added a 3,000-open-need performance fixture. A matching offer created all
  3,000 notices in 41 SQL statements and 248.7 ms on local SQLite. The prior
  per-need path issued four notice/block statements for each match (up to
  12,000 for this fixture). This is synthetic local evidence, not PostgreSQL
  or deployment latency. Notice rows are accumulated only 400 at a time, and
  SQLite's bulk-insert parameter limit is handled by Django's batch sizing.
- Added checks for multi-need idempotency and block suppression/restoration.
  Existing approximate-radius checks remain in the candidate loop. No new
  migration or external service is required.
- Verification: all 324 API tests passed (320 run, 4 expected skips); Ruff,
  formatting, migration consistency and Django checks passed. The dedicated
  three SQLite performance fixtures passed: 3,000-row search (3 SQL queries,
  18.9 ms), 3,000-listing need matching (150 tag candidates, 6 queries,
  7.3 ms), and 3,000-need offer fan-out (41 queries, 248.7 ms). PostgreSQL
  execution and deployment latency remain unverified.

### 31. Confirm PostgreSQL CI coverage for the matching changes

- Inspected `.github/workflows/ci.yml`: its PostgreSQL 16 job applies the
  migrations to an ephemeral service database, runs the full API suite, then
  runs `ListingSearchScaleTests` and `OpportunityMatchingScaleTests` with
  `LIMEN_RUN_PERFORMANCE_TESTS=1`. At this checkpoint the latter class
  included the 3,000 listing-to-need and 3,000 need-to-listing fixtures; the
  job covered the initial `ListingTag` migration and both matching paths.
- Corrected `apps/api/README.md`, which incorrectly said PostgreSQL CI coverage
  was pending. Coverage is configured, but a passing run for the current local
  commits is not available: `main` is 34 commits ahead of `origin/main`, and
  these commits have not been pushed. No external service or database was
  changed.
- Local verification at that checkpoint was the 324-test SQLite suite and all three opt-in
  SQLite performance fixtures recorded above. PostgreSQL execution is still
  unverified until CI runs against these commits.

### 32. Pre-filter direct-offer interests by indexed tags

- Added `MarketInterestTag`, a private relational projection of each member's
  saved interest tags. Migration `listings.0022_marketinteresttag` backfills
  existing subscriptions in chunks and tolerates duplicate or malformed JSON
  entries. Normal saves and API-created interests keep the projection
  synchronized; the public API continues returning the existing JSON shape.
- Direct-offer matching now lets SQL exclude incompatible tagged interests
  before the application checks approximate distance. Members with an
  untagged interest remain eligible, and multiple matching interests still
  deduplicate to one notice per member.
- A local synthetic fixture models 3,000 interests at the configured maximum
  of 20 for each of 150 members. It returns 150 tag-compatible candidates and
  creates 150 notices in four queries (16.8 ms on SQLite). PostgreSQL query
  plans and production-scale latency remain unverified.
- Added a migration test that moves from `0021` to `0022` with pre-existing
  interest rows, confirms duplicate and malformed JSON values are filtered
  from the projection, and confirms the original JSON stays unchanged.
- The PostgreSQL CI step already runs the whole performance-test class, so it
  includes the direct-interest fixture too; I renamed the step to reflect the
  expanded coverage. Workflow coverage is configured, but no run exists for
  local, unpushed changes. Migration `0022` has only run in the isolated test
  DB.
- Verification: all 327 API tests passed (322 run, 5 expected skips); Ruff,
  formatting, migration consistency and Django checks passed. All four opt-in
  SQLite performance fixtures passed: search (3,000 rows, 3 queries,
  18.9 ms), reverse matching (3,000 listings, 150 candidates, 6 queries,
  7.6 ms), offer fan-out (3,000 needs, 41 queries, 254.3 ms) and direct
  interests (3,000 subscriptions, 150 candidates, 4 queries, 16.8 ms).
  PostgreSQL execution remains unverified for these unpushed commits.

### 33. Pre-filter need and capacity tags in both matching directions

- Added private relational projections `MarketNeedTag` and
  `MemberCapacityTag`. Migration `listings.0023_marketneedtag_membercapacitytag`
  backfills both JSON tag fields in batches and filters malformed/duplicate
  values without rewriting the original data. Model create and tag updates
  synchronize the projection.
- New offers now select only matching or untagged needs in SQL. A need likewise
  selects only matching or untagged member capacities. Existing approximate
  distance checks, owner exclusions, preferences, privacy and notice
  deduplication remain in place. QuerySet results use `DISTINCT` only when a
  tag join can duplicate rows.
- Added functional tests for candidate joins, excluded labels, untagged
  matches, model create/edit synchronization and a migration test with
  pre-existing need and capacity records.
- The 3,000-capacity synthetic fixture uses the same configured maximum of 20
  capacities across 150 members; it narrows to 150 matches and creates 150
  notices in six SQLite queries (16.2 ms). The 3,000-open-need fan-out
  benchmark still creates all notices in 41 queries (231.2 ms).
- Verification: all 332 API tests passed (326 run, 6 expected skips); Ruff,
  formatting, migration consistency and Django checks passed. All five
  performance fixtures passed: 3,000-row search (3 queries, 19.3 ms), reverse
  listing matching (150 candidates, 6 queries, 7.7 ms), capacity matching
  (150 candidates, 6 queries, 16.2 ms), offer-to-need fan-out (41 queries,
  231.2 ms) and direct interests (150 candidates, 4 queries, 15.4 ms).
  These are local SQLite synthetic results; PostgreSQL CI has not run against
  these unpushed commits. Migration `0023` ran only in isolated test databases.

### 34. Persist multiple categories per listing end to end

- Added `ListingCategoryAssignment` as a normalized many-to-many relation while
  retaining `Listing.category` as the primary string for old clients. Migration
  `listings.0024_listing_categories` backfills the primary slug in batches and
  leaves any unresolvable legacy slug available through the original field.
- The create/edit API accepts optional repeated `categories` multipart fields,
  validates active additions, retains saved assignments when an older editor
  omits them, and returns the full slug list. Public feed, search and heatmap
  category filters match primary or secondary assignments. Category counts and
  tag totals now include secondary assignments.
- The web publisher/edit form can assign more than one active category. The
  generated OpenAPI snapshot and Dart response/request models were regenerated;
  Flutter still has no signed-in member publishing path, so the UI there is not
  claimed complete.
- Direct and reverse deterministic opportunity matching now includes
  secondary listing categories. Existing tag, city, proximity, consent,
  deduplication and block checks remain applied.
- Added tests for multipart create/filter, legacy edit preservation, category
  replacement, real category/tag aggregates, matching through a secondary
  category and migration backfill. Verification: all 337 API tests passed (336
  run, 1 expected skip with performance mode enabled); Ruff, formatting,
  migration consistency, Django checks, web ESLint, TypeScript and Vite
  production build passed. Vite reports the existing large MapLibre bundle
  warning. These tests used local SQLite; PostgreSQL remains unverified and no
  migration was applied to a real/staging database.
- Opt-in SQLite performance run: 3,000 listings filtered through a secondary
  category returned 24 of 3,000 in 4 SQL queries (25.8 ms); listing-to-need
  matching narrowed 3,000 listings to 150 candidates in 6 queries (8.4 ms);
  capacity matching narrowed 3,000 capacities to 150 in 6 queries (16.0 ms);
  offer fan-out created 3,000 notices for 3,000 needs in 42 queries (225.0
  ms); direct-offer matching narrowed 3,000 interests to 150 candidates in 4
  queries (15.1 ms). These are synthetic local SQLite timings, not PostgreSQL
  or deployment measurements.
- The generated client script refreshed `apps/flutter/openapi.json` directly
  from Django's schema. Its `--refresh` HTTP mode was blocked by the sandbox's
  localhost network permission, so the supported local schema export and normal
  generator mode were used instead. Flutter/Dart SDK is unavailable, so no
  Dart analyzer run is claimed.

### 35. Bound multi-category validation work

- Category input is rejected above ten submitted values before any taxonomy
  lookup. Slug syntax is checked in memory, then all categories are checked
  against the active taxonomy in one query instead of one query per slug.
  Existing saved inactive assignments remain valid on an edit that preserves
  them; a new inactive/unknown category is still rejected.
- Added API coverage for unknown secondary categories and the size limit.
  Verification: all 338 API tests passed (332 run, 6 expected skips), along
  with targeted publishing/edit tests, Ruff, formatting, migration checks and
  Django system checks. This touches neither the schema nor any external
  database.

### 36. Show secondary categories across discovery surfaces

- Added instance-configured category labels to listing cards, the Explorer's
  list/cards, listing detail, and both single-item and paginated map popups.
  Cards show up to three labels and a titled `+N` badge for the remainder.
  Labels honor the current locale and fall back to a slug if a saved category
  has since been removed from the active catalogue.
- Explorer refinement now searches all assigned category slugs and localized
  names in addition to listing text and tags. The API does the same in SQL for
  paginated results, and retains `DISTINCT` to prevent category joins from
  duplicating a listing. The taxonomy hook shares in-flight lookups, caches
  for 30 seconds across cards/popups, and invalidates after an operator saves
  category changes.
- Verification: all 339 API tests passed (333 run, 6 expected skips), including
  a regression test that finds a listing by the configured name of a secondary
  category. Ruff, formatting, migration consistency and Django checks passed.
  Web ESLint, TypeScript and Vite production build passed; the existing large
  MapLibre bundle warning remains. No schema change or external DB write was
  made.

## Next concrete objective

Ask the owner to inspect the live staging checkpoint at
`https://merkado.datalab.ar` and collect feedback before beginning another
product increment. Keep every next increment visible there. Flutter work is
paused by the owner until an explicit resume instruction. PostgreSQL query
plans and deployment measurements remain unverified; staging uses SQLite.

### 37. Reconcile documentation and rerun locally available checks

- Updated the current-state matrix above to reflect the relational listing-tag
  projection and persisted multi-category assignments already implemented in
  sections 29–36. The earlier matrix text contradicted those later verified
  increments.
- Re-ran the web production build successfully; the existing large MapLibre
  chunk warning remains. Web ESLint passed. The repository-wide lint command
  stops at the Flutter workspace because `flutter` is not installed here.
- `npm run test:scripts` ran one passing script suite, but the neutral-language
  checker requires a project denylist configuration and exited before checks;
  this is an environment/configuration prerequisite, not a content finding.
- The API suite could not start because Django is not installed in the
  environment (`python3 manage.py test ...` reports `ModuleNotFoundError`). No
  dependency installation, external network access, database write, push or
  deployment was attempted. The working tree remains local to this clone.
- Next: resume the catalog query-plan and mobile session work when PostgreSQL
  CI and the Flutter SDK are available. Meanwhile, continue with independent
  web/API increments whose requirements and verification can be completed in
  this environment; do not treat the missing tools as evidence of a pass.

### 38. Surface configured secondary categories in Flutter browsing

- Added a shared Flutter category-badge widget that resolves category slugs
  against the connected instance's configured, localized taxonomy. Listing
  cards and public detail show up to three labels and a tooltip listing any
  remaining categories. If catalogue loading fails, stable slugs remain
  visible rather than hiding category information.
- Added widget coverage for localized labels, overflow disclosure and the
  offline slug fallback. Flutter/Dart are absent in this environment, so the
  test and analyzer could not be run here; this increment is not reported as
  runtime-verified. The web build and ESLint checks from section 37 still pass.

### 39. Correct the API guide's category and tag-index contract

- The API guide still described published tag aggregation as a JSON scan and
  omitted that category filters/search/matching include secondary assignments.
  Updated it to document the `ListingTag` projection, migration prerequisites,
  ten-category limit, primary-slug compatibility, inactive-category edit
  behavior and category-aware search semantics.
- `git diff --check` passed. The API tests could not run in this environment
  because Django is not installed; no schema or data changed.

### 40. Deploy the reviewed clone checkpoint to supervised staging

- Recorded the owner's workflow axioms in root `AGENTS.md`: each product
  increment must be visible in staging before moving to another, Flutter is
  paused, this environment is CT `merkado` (`192.168.0.108`), the clone/API/web
  paths are identified, `origin` is never a push target, and production is
  never deployed. Updated the roadmap to put Flutter work on hold.
- Corrected the environment model: the agent workspace runs on the staging CT.
  SSH to `192.168.0.108` would connect back to itself and is unnecessary. The
  separate deployed source and document root are `/srv/limen/app` and
  `/srv/limen/www`.
- Backed up the running API source, web root and SQLite database to the CT's
  private backup directory before deployment. The database backup passed
  `PRAGMA quick_check`; its baseline had 3,000 listings and 6 users.
- Synced the branch API source to `/srv/limen/app`, preserving the runtime env
  and database. Rehearsed all pending migrations on a copy of that exact
  database first. All migrations through `accounts.0004` and
  `listings.0024_listing_categories` passed, Django checks were clean, and the
  rehearsal retained all listings/users while creating 3,000 category
  assignments and 5,908 normalized listing-tag rows.
- Applied the same migrations to staging, restarted `limen-api`, and ran
  `check`, `makemigrations --check --dry-run` and `collectstatic`. All passed;
  127 static files were unchanged. The API test suite ran against a temporary
  database before deployment: 339 passed, with 6 expected skips.
- Built the web app with `VITE_BASE=/`, copied new hashed assets to Apache's
  root and switched `index.html` last. Apache smoke checks returned `200` for
  `/`, `/listings/8`, and both new bundles. Public-domain smoke checks returned
  `200` from `/api/server`, paginated search (3,000 results total), and the
  category catalog (9 active categories whose counts sum to 3,000).
- The public URL now serves this checkpoint. The owner reviewed the visible
  novelties and approved continuing with one product increment at a time.
  Flutter/Dart work remains paused. No production deploy or push to `origin`
  occurred.

### 41. Owner-controlled pause and reactivation for listings

- Added a dedicated `owner_paused` state and migration, separate from the
  operator's `is_published` moderation state. The owner can pause/reactivate
  from **Mis publicaciones**; only active, published listings remain in public
  search, category/tag counts, listing images, barter and direct/reverse
  matching. Reactivation never changes a moderation hide.
- Added owner-only `PATCH /api/listings/{id}/availability`, an explicit status
  badge and localized actions in the web UI, plus API coverage for permission,
  public hiding and moderation-state preservation.
- Verification: the complete API suite passed (340 tests, 6 expected skips),
  Django reported no model/migration drift, and web ESLint plus the production
  build passed. The build retains the existing MapLibre chunk-size warning.
- Staging deployment: backed up DB, API source and web root under
  `/srv/limen/backups/20261202-132842-owner-pause/`; the database backup passed
  `PRAGMA quick_check`. Applied `listings.0025_listing_owner_paused`, ran
  `check`, migration drift check and `collectstatic`, restarted `limen-api`,
  then published the hashed web assets before replacing `index.html`.
  Local-vhost and public-domain smoke checks returned HTTP 200 for the home
  page and `/api/server`. Before reviewing **Mis publicaciones**, the owner
  explicitly requested the unread-message badge as the next increment; both
  increments are now available in staging for review. Flutter remains paused;
  no production deploy or push to `origin` occurred.

### 42. Persistent unread-message badges in the header

- Added a private unread count for incoming listing messages, shown on both the
  header Messages icon and notifications bell. The bell now opens the Messages
  inbox. The count refreshes on sign-in, every 30 seconds, and immediately
  after read acknowledgements.
- Added per-message `read_at` state and a recipient-only read endpoint. In the
  web inbox, an incoming message is acknowledged once its row enters the
  viewport; sender's own messages do not count. Existing messages are
  backfilled as read because the prior app had no read-state evidence. The
  count currently covers listing inquiry messages, matching the existing
  `/messages` surface; barter and opportunity conversations remain separate.
- Verification: complete API suite passed (341 tests, 6 expected skips),
  `check` and migration drift check passed. Web ESLint and production build
  passed; the existing large MapLibre bundle warning remains. Staging backup,
  migration rehearsal and deployment completed. The exact staging DB copy
  passed `quick_check` after migration and retained 3,000 listings; its five
  historical messages were backfilled as read. The live DB also passes
  `quick_check` and retains 3,000 listings. `limen-api` is active; public
  `/`, `/api/server`, `/api/market/listings?limit=1` and `/api/openapi.json`
  returned 200. The protected unread-count endpoint returns 401 without a
  session, and the public OpenAPI document contains the new route. The built
  header bundle is live at `/assets/index-GzH3TKNO.js`. Backup is in
  `/srv/limen/backups/20261202-134157-unread-message-badges/`. Flutter remains
  paused; no production deploy or push to `origin` occurred.

### 43. Read-only query-plan audit on the staging data snapshot

- Inspected Django's category, geographic-box and substring-text query shapes
  against the 3,000-listing SQLite snapshot from staging. Connected to the
  private backup with SQLite `query_only=ON`; no staging records or services
  were changed.
- SQLite's planner uses `listing_city_geo_idx` for the category query's city
  equality, then the listing/category assignment unique index. It still builds
  temporary B-trees for distinctness and newest-first ordering. The geographic
  candidate query uses the same index for city and the latitude range; publish
  state, owner pause and longitude remain residual filters. The full text
  refinement plan scans `listings_listing`, looks up owners and assigned
  categories, and builds a temporary ordering B-tree, as expected for
  `%substring%` matching without a specialized text index.
- These are SQLite plans, not evidence about PostgreSQL. GitHub's PostgreSQL
  16 job runs on pull requests and `main`; the current fork branch has no
  associated workflow run, and this environment has no local PostgreSQL
  server/client. After the staging UI review, the next technical step is to
  obtain PostgreSQL CI evidence for these queries before adding database
  indexes or a text-search dependency.

### 44. Compact unread-message badge

- Following the owner's staging review, reduced the header badge's minimum
  size from 20 px to 16 px and set the digits to white. Count and read behavior
  are unchanged.
- Web ESLint and production build passed; the existing large MapLibre chunk
  warning remains. Staging's webroot was backed up at
  `/srv/limen/backups/20261202-135554-compact-unread-badge/`, new hashed assets
  were copied before `index.html`, and the public home and bundle returned
  HTTP 200. The bundle contains the 16 px minimum and white digit styles.
  Browser review of the size/color tweak is pending. Flutter remains paused;
  no API or database change is part of this adjustment.

### 45. Group listing messages into contact conversations

- Replaced the flat message list with a responsive two-pane inbox: one row per
  contact, latest-message preview/time, unread count and a chronological chat.
  Each message keeps its listing title in the bubble when the listing context
  changes. Replies stay linked to the last message, and older history loads in
  pages. On mobile, selecting a contact opens the thread with a back control.
- Added private conversation-summary and paginated-thread API endpoints while
  keeping the existing flat endpoint for compatibility. Summaries are bounded
  to 100 contacts and thread pages default to 50 (maximum 100). The current
  model already stores each message's listing snapshot, so no migration is
  required. API tests cover contact grouping across two listings, unread
  aggregation, pagination and private access.
- Verification: the complete API suite passed (343 tests, 6 expected skips),
  Django system checks and migration consistency passed; web typecheck, ESLint
  and root-hosted production build passed. The build retains the existing
  large MapLibre chunk warning. No database migration was needed.
- Staging deployment: backed up API source, web root and the live SQLite DB to
  `/srv/limen/backups/20261202-113515-messages-inbox/`; the DB backup passed
  `PRAGMA quick_check`. Synced the tracked API source, restarted `limen-api`,
  and published root-based hashed web assets before replacing `index.html`.
  Public home, both assets, `/api/server` and `/api/openapi.json` returned
  HTTP 200; both conversation routes are in OpenAPI, and anonymous access to
  the inbox returned 401. The owner can review `/messages` on staging; no
  production deploy, schema migration or `origin` push occurred. Awaiting the
  owner's product review before choosing the next increment.

### 46. Fix reviewed messages-inbox details

- The owner reported the reply placeholder exposing the translation key,
  publication references being plain text, and the open conversation becoming
  stuck on “Loading” after selecting its contact. Added the missing market
  placeholder translations, linked a live listing title to `/listings/{id}`
  (deleted listings retain a non-linked snapshot), and prevented clicking the
  already-selected contact from clearing the thread without triggering a new
  fetch.
- Read-only checks against the live staging database confirmed that Claudio's
  contact summary and Maria's three-message history return in milliseconds.
  This isolated the endless loading state to the frontend click handler: it
  cleared `items` while keeping `selectedId` unchanged, so the fetching effect
  did not run again.
- Verification: web typecheck and ESLint passed; the root-hosted production
  build passed with the known large MapLibre chunk warning. Read-only calls
  against staging confirmed Claudio and `clau` each receive Maria's three
  messages in about 1 ms, so the API and data are healthy.
- The correction was deployed as web-only staging assets after backing up the
  webroot to `/srv/limen/backups/20261202-115257-messages-chat-fixes/`.
  Public `/`, its JS/CSS bundles, `/api/server` and OpenAPI returned HTTP 200;
  the served JS contains the corrected translations and inbox code. No API
  restart or database change was needed. Awaiting the owner's re-check.

### 47. Return to the message thread from a listing

- Message bubbles now open listing details with the current `/messages?contact=…`
  location as their origin. Closing the detail returns to the same contact and
  conversation; the inbox restores selection from the URL. This also preserves
  the correct return destination across a page reload on the detail route.
- Web typecheck, ESLint and root-hosted production build passed; the existing
  large MapLibre chunk warning remains. Staging webroot was backed up to
  `/srv/limen/backups/20261202-115652-messages-return-to-thread/`. The public
  home, JS/CSS bundles and `/api/server` returned HTTP 200. This was a web-only
  deploy; API and database were untouched. Awaiting the owner's verification.

### 48. Dock map categories under the mobile header

- On viewports below 48rem, map categories now form a full-width collapsible
  strip at the top of the map, just below the fixed header. Its trigger shows
  the active category icon and localized name (including “Todas”); opening it
  reveals the horizontal, touch-scrollable category row, and choosing one
  closes the strip. When the city selector is enabled, it sits below the dock
  so the controls do not overlap. Desktop remains unchanged in this increment.
- Web typecheck, ESLint and root-hosted production build passed; the existing
  MapLibre bundle-size warning remains. The staging webroot was backed up to
  `/srv/limen/backups/20261202-122459-mobile-category-dock/`. Public home,
  JS/CSS bundles and `/api/server` returned HTTP 200; the served bundle has the
  mobile dock and selected-category label. No API or database changes were
  needed. Awaiting the owner's visual review on mobile.

### 49. Restore visibility of the mobile category dock

- The owner reported that the dock was invisible on mobile. The rail's mobile
  inset used `bottom: auto`, leaving its height unconstrained; the child panel
  caps its height at `100%`, which could collapse it to zero. Set the rail's
  bottom inset to 6rem so the panel has a real containing height while leaving
  the lower search area clear.
- Web typecheck, ESLint and root-hosted production build passed; the existing
  MapLibre bundle-size warning remains. Backed up the webroot to
  `/srv/limen/backups/20261202-122837-mobile-category-dock-height-fix/` and
  deployed the corrected assets. Public home, JS/CSS bundles and `/api/server`
  returned HTTP 200; the served CSS contains the bounded rail inset. Awaiting
  the owner's mobile re-check.

### 50. Dock the map categories panel on desktop

- Desktop users can dock the category panel to the left or right, resize it,
  collapse it to a narrow tab that retains the selected category, or switch it
  back to floating mode. The selected placement, collapse state and width are
  stored in browser local storage. Docking reserves a real column in the map
  viewport and recenters the floating search bar in the remaining map area.
  The mobile dock remains unchanged.
- Web typecheck, ESLint, root-hosted production build and `git diff --check`
  passed. The existing large MapLibre chunk warning remains. Backed up the
  staging webroot to `/srv/limen/backups/20261202T154417Z-desktop-category-dock/`
  and deployed only frontend assets; no API, database or production changes.
  The build's index and hashed JS/CSS assets are present in the active webroot.
  This shell could not resolve `merkado.datalab.ar`, so public HTTP smoke
  checks were unavailable here; the owner can verify the desktop behavior at
  `https://merkado.datalab.ar/`.

### 51. Align the desktop left dock with the map

- Chromium review showed the left dock had an unconditional 3.75rem top inset,
  leaving a gap even when the page had no city selector. Removed that inset;
  the panel now begins level with the map in the current staging layout.
- Rebuilt and deployed web-only assets after backing up the webroot to
  `/srv/limen/backups/20261202T155318Z-desktop-category-dock-left-alignment/`.
  Chromium E2E checks on staging passed for right and left docking, map/search
  geometry, collapse/expand, resizing, switching sides and absence of page
  errors. Web typecheck, ESLint, production build and `git diff --check` passed;
  the known large MapLibre chunk warning remains. No API or database changes.

### 52. Simplify desktop category docking controls

- Removed desktop collapse, floating-mode and horizontal-drag controls. The
  category panel now stays docked and offers only left/right placement; its
  width remains adjustable. Old browser preferences that said `floating` or
  `collapsed` safely fall back to the expanded right dock. The mobile dock is
  unchanged.
- Web typecheck, ESLint, root-hosted production build and `git diff --check`
  passed; the existing large MapLibre chunk warning remains. Backed up the
  staging webroot to
  `/srv/limen/backups/20261202T155913Z-desktop-category-dock-controls/` and
  deployed frontend assets only. Chromium checks verified the two docking
  controls, side switching and map/search alignment, the retained width
  control, removal of drag/fold/float controls, stale preference fallback, and
  the unchanged mobile dock. No API or database changes.

### 53. Remove desktop panel folding and resizing affordances

- The owner asked to remove the desktop caret and lower-right resize handle,
  along with their behaviors. Desktop now renders a non-collapsible category
  list at a fixed width; only the left/right dock controls remain, aligned in
  the same header row as “Categories”. Mobile keeps its collapsible category
  strip.
- Web typecheck, ESLint, root-hosted production build and `git diff --check`
  passed; the known large MapLibre chunk warning remains. Backed up the
  staging webroot to
  `/srv/limen/backups/20261202T160554Z-desktop-category-dock-no-fold-resize/`
  and deployed frontend assets only. Chromium verified header alignment, no
  desktop summary caret or resize handle, left/right docking, and the mobile
  category toggle. No API or database changes.

### 54. Minimize the desktop category dock and use two columns

- Restored a compact desktop minimize/expand affordance after review: the dock
  narrows to 48px and shows the selected category icon; clicking it restores
  the 256px panel. The minimized preference persists in local storage. The
  expanded desktop category grid now has two columns, and left/right docking
  controls share the title row. Mobile keeps its separate collapsible strip.
- Web typecheck, ESLint, root-hosted production build and `git diff --check`
  passed; the existing large MapLibre chunk warning remains. Backed up the
  staging webroot to
  `/srv/limen/backups/20261202T161214Z-desktop-category-minimize-two-columns/`
  and deployed web assets only. Chromium verified expanded/minimized widths,
  two-column grid, selected-category accessible name, preference persistence,
  both dock sides and unchanged mobile behavior. No API or database changes.

### 55. Unify barter negotiation with Messages

- Trueque activity is now part of the contact inbox. Offer and counteroffer
  cards link both publications, show their current state, and expose only the
  actions available to the participant for that transaction. Barter messages
  and lifecycle events are chronological with listing messages; the composer
  can target a listing conversation or an active barter. Creating an offer
  links back to Messages, `/exchanges` redirects there, and the redundant
  “Mensajes” page title is removed.
- Unread totals include incoming barter messages and lifecycle events alongside
  listing messages. They are marked read only when visible in the open thread;
  historic barter activity is backfilled as read by migration
  `listings.0027_bartermessage_read_at`, with indexes for unread lookups.
- Verification: all 344 API tests passed (6 skipped); the focused message and
  barter tests passed (13); Django checks and migration consistency passed;
  web typecheck, ESLint and production build passed. The known large MapLibre
  bundle warning remains. Chromium logged in as staging test user `maria` and
  verified the inbox contact list, linked offer cards, barter actions and reply
  composer. Public home and app assets loaded successfully; unauthenticated API
  401s were expected.
- Staging CT 108 backup: `/srv/limen/backups/20261202T164201Z-unified-messages-barter/`.
  Migration 0027 was applied using the API service's `/srv/limen/env`, then
  `limen-api.service` was restarted. Frontend assets were built with
  `VITE_BASE=/` to match this root-hosted Apache vhost and copied into
  `/srv/limen/www`; existing brand assets were preserved. An initial manual
  migration without the systemd environment initialized only the pre-existing
  empty `/srv/limen/app/db.sqlite3`; the live database was untouched by that
  command. The migration was then applied to the configured staging database,
  after an online SQLite backup of the real DB.
- After owner feedback, removed the redundant page-level “Mensajes” title. The
  updated root-hosted web build is backed up at
  `/srv/limen/backups/20261202T164839Z-messages-title-removal/`. Chromium signed
  in as `maria` and confirmed the contact/chat container begins immediately
  below the app header, with barter cards and message composer visible.
- The first web copy used Vite's `/demo/` default, while this Apache vhost is
  root-hosted. Chromium caught the resulting module path mismatch before
  completing the smoke check; the build was immediately redone with
  `VITE_BASE=/` and redeployed. The current page and scripts load correctly.
- Only a staging test login was used; the browser did not click barter actions
  or send messages.
- No production changes, external service calls or pushes were made. Next:
  owner review of the unified conversation and unread badges at
  `https://merkado.datalab.ar/messages` before another UX increment.

### 56. Send messages without a listing or barter context

- Added a general conversation context to the Messages composer. The visible
  label says “Este mensaje es sobre”; the option is explicit that it has no
  listing or barter. General messages appear in the same thread with a
  “Conversación general” marker. Existing listing and barter contexts remain
  selectable and keep their current routing.
- Added a private API endpoint for a general message to an existing contact.
  It accepts contacts with listing-message or barter history, rejects new
  recipients, inactive/self accounts and blocked members, and stores a null
  listing reference. This needs no schema migration. API tests cover sending,
  thread history, new-contact rejection and block enforcement.
- Checks: API migration consistency and Django checks passed, and all 8
  `MarketTests` passed. Web typecheck, ESLint and root-hosted build passed; the
  existing MapLibre bundle-size warning remains. Staging deploy and browser
  verification passed. Chromium verified the visible context label, the
  general/listing options, and the general-message placeholder without sending
  a staging message. The API and webroot backup is
  `/srv/limen/backups/20261202T171219Z-general-message-context/`; the final
  placeholder-only web update is backed up at
  `/srv/limen/backups/20261202T171345Z-general-message-placeholder/`. No DB
  migration or production change was needed.

### 57. Compact the message composer and streamline general bubbles

- General messages now render without a context heading. Listing-linked bubbles
  retain their arrow, publication label and link. In the composer, the context
  label and selector share a row; if general conversation is the only choice,
  they collapse to a single compact context line. The composer uses less
  padding. Enter
  submits the form; Shift+Enter adds a line break, while IME composition remains
  safe.
- Web typecheck, ESLint and root-hosted production build passed; the existing
  MapLibre chunk-size warning remains. Deployed web-only assets after backing
  up the webroot to
  `/srv/limen/backups/20261202T172746Z-compact-message-composer/`. Chromium
  verified Shift+Enter inserts a newline without submitting, Enter submits
  once with the newline intact, the general bubble has no heading, and the
  composer clears afterward. The request was intercepted in the browser, so
  no test message was written to staging. The mobile composer fits at 390px
  with a 94px height. The final outgoing-bubble spacing update is backed up at
  `/srv/limen/backups/20261202T174228Z-outgoing-padding-correction/` (old
  `index.html` and asset manifest; hashed assets remain in place). Chromium
  confirmed computed outgoing padding of 6px left, 4px right and 4px vertical.
  No API or database changes.

### 58. Align chat bubbles with the scroll area

- The first adjustment put publication and barter references above the bubbles
  and reduced outgoing bubble padding. That misread the requested spacing and
  looked wrong. Restored the references inside each bubble and normal `px-3
  py-2` padding. The actual excess gap was caused by the activity list's
  centered `max-w-3xl`; it now uses the full available width with an 8px right
  gutter. Structured barter offer cards retain a 36rem desktop maximum width.
- Deployed web-only assets with a full webroot backup at
  `/srv/limen/backups/20261202T180102Z-chat-bubble-gutter/`. Typecheck, ESLint
  and root-hosted production build passed before deployment. A follow-up
  Chromium geometry check could not launch in this restricted workspace
  (sandbox host shutdown: operation not permitted), so the owner should review
  the live inbox at `https://merkado.datalab.ar/messages`. No API or database
  change.
- The owner expanded the staging disk. The mounted ext4 filesystem now reports
  11 GB total, 3 GB free (71% used), so no further resize was needed.

### 59. Page the Messages contact list

- The existing contact-summary API returned only its newest 100 rows. Added a
  separate paginated endpoint, preserving the legacy endpoint and response
  contract. The web inbox loads 50 contacts at a time and offers “Ver más
  conversaciones”; a deep link to a contact beyond the first page loads through
  to that contact. Sending a message or updating barter activity now reorders
  the loaded contact locally without discarding later pages. No migration or
  Flutter feature was added.
- Added API coverage for all 105 contacts across three pages, `has_more`,
  offsets, de-duplication and the unchanged legacy 100-row response. The full
  API suite passed (347 tests, 6 skipped); Django checks and migration
  consistency passed. Web typecheck, ESLint, Prettier and production build
  passed; the existing MapLibre chunk-size warning remains. Ruff is not
  installed in the staging virtualenv, so it was not run.
- Regenerated the committed OpenAPI snapshot and Dart client from the checked-in
  Django API, which also brought in several existing API routes absent from
  the previous snapshot. This is generated contract maintenance only; Flutter
  runtime/analyzer checks remain paused/unavailable.
- Staging CT 108 backup: `/srv/limen/backups/20261202T181723Z-message-contact-pagination/`.
  Deployed the API source and root-hosted web assets; `limen-api.service` is
  active. Smoke checks returned HTTP 200 for `/messages`, HTTP 401 for the
  unauthenticated new API route (as expected), and confirmed the route in the
  live OpenAPI document. The served JavaScript bundle contains the new API
  path and both localized labels. No production changes. The actual Maria
  account has only three contacts, so its live data does not naturally show
  the page control. Chromium was authenticated with Maria while injecting a
  55-row conversation-list response only in that browser and intercepting all
  read-mark requests; it confirmed 50 rows initially, then 55 after loading
  the next page, with the control disappearing. No staging messages or read
  states were changed. Await owner review at
  `https://merkado.datalab.ar/messages` before another UX increment.
- After adding a localized retry label for a failed page load, backed up the
  webroot at
  `/srv/limen/backups/20261202T182304Z-message-contact-pagination-retry/` and
  republished the bundle. The final local-preview correction was then backed
  up at
  `/srv/limen/backups/20261202T182500Z-message-contact-pagination-final/` and
  deployed. The served HTML and JS return HTTP 200; the JS contains the
  pagination route and English/Spanish load and retry labels. The API route
  still returns 401 when requested anonymously.

### 60. Audit the effective staging authentication and proxy settings

- Loaded only non-secret effective Django settings from CT 108's systemd
  environment: `DEBUG=False`, host/CSRF origin scoped to `merkado.datalab.ar`,
  secure/HTTP-only/Lax session cookies, and 10 account / 30 address login
  failures per 15 minutes. The public HTTP URL returns 301 to HTTPS. Django's
  deployment check warns that HSTS is not set and that Django itself does not
  force HTTPS.
- Confirmed Gunicorn binds `127.0.0.1:8000` and local Apache proxies `/api/`
  to that listener. `LIMEN_TRUSTED_PROXY_CIDRS` is empty in the active CT 108
  environment. Consequently, `client_address()` ignores forwarded headers and
  uses loopback for the shared address bucket, so one address limit is shared
  across external visitors. For this topology, the expected trust chain is
  loopback plus the known CT 100 edge proxy
  (`127.0.0.1/32,192.168.0.100/32`), assuming CT 100 forwards the client IP and
  CT 108 Apache adds its peer. A regression test exercises this exact two-hop
  chain and the failure mode when loopback is omitted.
- The `cleanup_auth_throttles` command exists, but no matching cron entry or
  systemd timer is installed on staging; old hashed buckets therefore remain
  until the command is run manually. A query-only aggregate of the staging DB
  found zero throttle buckets today, so there is no current cleanup backlog.
  No environment, Apache, systemd, or database settings were changed during
  this audit.
- Updated deployment docs to describe local reverse-proxy hops accurately.
  Focused auth tests and `check --deploy` were run. The latter emits only the
  HSTS and application-level HTTPS redirect warnings; CT 100's observed HTTP
  redirect handles the latter. No staging deploy was needed for docs/tests.
- Next: owner authorization is required before changing the protected CT 108
  environment to correct the shared proxy-address bucket. HSTS policy and a
  maintenance timer also need explicit infrastructure decisions. Continue with
  independent code-level work while preserving Flutter's pause.

### 61. Measure the staging image footprint before changing media storage

- Queried the live staging SQLite file with `mode=ro` and `PRAGMA
  query_only=ON`. It contains 3,000 listings and 3,001 images; photo blobs total
  56,674,592 bytes (18,885 bytes average, 292,622 bytes maximum). The SQLite
  file is 64,069,632 bytes. This supports retaining the current database-backed
  image path at this staging scale; it does not predict production growth or
  backup I/O under real photo uploads.
- No records, files, dependencies, or service settings were changed. A media
  service is not justified by this measurement alone. Re-measure with a real
  catalog and backup timings before introducing another storage dependency.

### 62. Give outgoing message bubbles room before the scrollbar

- The bubble interior remains at its established `px-3 py-2` spacing. Changed
  only the message list's right gutter. After owner review found the 16px
  mobile / 24px desktop gap too wide, reduced the gutter to 4px at all
  breakpoints. This keeps normal interior bubble padding while bringing
  outgoing bubbles closer to the scrollbar.
- Web typecheck, ESLint and production build passed. Deployed the static bundle
  to CT 108 after backing up the webroot at
  `/srv/limen/backups/20261202T201604Z-message-scroll-gutter/`. HTTPS returned
  200 for `/messages` and the new JS/CSS bundles; the served CSS contains the
  4px `pe-1` utility. No API or database changes. This environment has no
  browser automation, so the final visual check is still pending with the
  owner.
- Awaiting the owner's visual review before another inbox presentation change.

### 63. Remove the web favorites ceiling with server-side pages

- Added a session-protected endpoint returning a bounded page and exact count
  of the current user's visible favorites. It supports text refinement and
  newest, oldest and price ordering, and returns `private, no-store`. The
  legacy list route remains for existing clients.
- Reused the complete-body results component for favorites; its three display
  formats, search, sorting and 10/25/50/100/200 page sizes now work over
  server-side pages. API tests cover 105 records, pagination continuity,
  search, price ordering, visibility, user isolation and unauthenticated access.
- The full API suite passed: 349 tests, 6 skipped. Web lint, typecheck and
  production build passed. Chromium tested the live authenticated endpoint
  (200, `private, no-store`, María's real one-favorite response) and a separate
  browser-intercepted 205-item fixture: 10/200/5 rows across pages, live text
  refinement and all three formats. The fixture never touched the database.
- Deployed API and web assets to CT 108; no migrations, dependency changes or
  database writes. Anonymous access to the new route returns 401. Apache serves
  the root page and new bundle with 200. Deployment backup:
  `/srv/limen/backups/20261202T185406Z-favorites-pagination/`.
- Next: owner can inspect `/favorites` in staging; keep this goal active and
  wait for product feedback before changing another discovery surface.

### 64. Respect opt-out for pending need-match notifications

- Audit found that disabling `receive_listing_matches` left pending need
  notices eligible for later delivery, while disabling `receive_offers`
  already deleted its pending notices. Updating either preference to off now
  removes only that source's undelivered notices; delivered history remains.
- Added a regression test that creates delivered and pending need notices,
  disables the preference through the API and checks each state separately.
- Focused `OpportunityMatchingTests` passed (26 tests); Django system checks
  passed. Deployed only API source/tests to CT 108 and restarted the API. The
  service is active; both Gunicorn and Apache return 401 for anonymous
  preference requests. No migration, dependency, or database change.
  Deployment backup: `/srv/limen/backups/20261202T190144Z-need-optout/`.
- Next: owner can inspect the already-deployed `/favorites` pagination before
  another discovery-view change; the opt-out correction needs no UI review.

### 65. Scope the missing exchange mode on needs and community matching

- Rechecked the models, API schemas, web forms and matching functions against
  the product vision. `Listing` already distinguishes `pesos`, `trueque` and
  `both`; `MarketNeed`, `MemberCapacity` and `MarketInterest` do not. Reverse
  matching therefore cannot exclude a cash-only provider from a barter-only
  need (or vice versa), and direct offer interests cannot constrain the
  exchange mode either. The existing product vision already records this gap.
- A coherent increment should add the same mode to all three community models,
  default legacy and older-client records to `both` to preserve their current
  matching behavior, and match when supply and demand modes overlap. `both`
  should mean either modality is acceptable, consistent with listing behavior.
  It needs one migration, backward-compatible API defaults, three web form
  selectors, localized labels, deterministic matching tests, OpenAPI refresh,
  and a staging review. No new package or external service is needed.
- The gap was implemented in section 66. This audit itself changed no app code
  or staging data; section 66 records the resulting migration, matching
  behavior, verification and staging review point.

### 66. Match community opportunities by exchange mode

- Added `mode` to private needs, declared capacities and saved offer interests.
  Members can choose money, barter or either; opportunity cards show the saved
  mode. Matching compares modes in both directions, with `both` overlapping
  either individual mode. Old rows and older API clients default to `both`,
  preserving the previous matching behavior. Invalid mode input is rejected.
- Added migration `listings.0028_opportunity_exchange_modes`. No other schema,
  dependency or data-policy change is required. Updated the API contract,
  web types, generated OpenAPI and Dart client, product vision, roadmap, API
  guide and changelog. No Flutter feature or screen changed.
- Added regression coverage for cash/barter incompatibility, `both` overlap,
  interest matching and invalid API input. Full Django suite passed locally:
  354 tests, 6 skipped. `manage.py check`, migration consistency, web lint,
  typecheck, production build and 24 UI design-system tests passed. The API
  OpenAPI snapshot and generated Dart client were refreshed; Flutter analysis
  remains paused and was not run. The production build reports the existing
  large MapLibre chunk warning.
- Backed up staging SQLite with SQLite's online backup API and verified
  `integrity_check=ok`: `/srv/limen/backups/20261202T1920Z-opportunity-modes/`.
  Deployed the API sources, migration and hashed web assets to CT 108, leaving
  prior assets in place and preserving its custom favicon. Migration 0028
  applied successfully; Gunicorn restarted and is active. Staging Django check
  passed. Local Apache returned 200 for `/`, the new JS asset and `/api/openapi.json`;
  the served schema reports `MarketNeedOut.mode` defaulting to `both` and
  optional for older clients. No user-created records were changed. The owner
  can review the three mode selectors and saved modes at
  `https://merkado.datalab.ar/opportunities` before the next product-facing
  increment.

### 67. Bound capacity-driven matching fan-out

- Capacity creation now has a configurable per-member rolling-24-hour quota,
  defaulting to 10 to match the existing need quota. The cap is checked inside
  an atomic transaction, returns a typed 429 when exceeded, and setting
  `LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY=0` disables creation. Invalid requests
  do not consume capacity quota. Existing staging members have at most one
  capacity created in the last 24 hours.
- Added API tests for the configured quota and the zero setting. Full suite and
  migration consistency passed locally: 356 tests, 6 skipped. Django checks
  passed. This increment changes no schema or dependencies.
- Read-only staging aggregate found at most one capacity per member created in
  the preceding 24 hours, so the default will not block an existing member.
  Deployed only `settings.py` and `listings/api.py`; the effective staging
  value is 10. Gunicorn is active, Django checks pass, and Apache's OpenAPI
  response is 200 with the new capacity 429 response documented. No database
  rows or environment configuration changed. The quota affects only future
  capacity creation; there is no new screen. Ruff is unavailable in this
  environment and was not run.

### 68. Verify concurrent need and capacity quotas on PostgreSQL

- Added PostgreSQL-only API regression tests that send two authenticated need
  or capacity requests for the same member at the same time with a daily limit
  of one. Each case requires exactly one `201`, one `429`, and one stored row.
  They use a committed session and independent request connections so they
  exercise the endpoint's row lock rather than mocking quota code.
- Documented the database-specific coverage. This is test and documentation
  work only: no application behavior, schema, staging files, service state or
  staging data changed. The owner-facing flow remains
  `Oportunidades → Mis capacidades`.
- Verification on the staging CT's virtualenv, with a separate in-memory
  SQLite test database: the full API suite passed (358 tests, 8 skipped),
  Django checks and migration consistency passed, and Python compilation
  passed. The focused sequential quota tests passed; PostgreSQL concurrency
  tests are skipped on SQLite as designed. Ruff is unavailable, and PostgreSQL
  CI has not run for this unpushed commit, so the concurrent assertions still
  need that CI result.
- No staging deployment or database backup was needed because only tests and
  documentation changed. No remote was pushed.

### 69. Refresh the 3,000-record SQLite performance baseline

- Ran all five opt-in performance fixtures on Python 3.13.5, SQLite 3.46.1,
  using an in-memory test database. Search returned 24 of 3,000 listings in 4
  SQL queries / 25.1 ms. Reverse need matching scanned 150 compatible rows
  from 3,000 listings in 9 queries / 9.1 ms; capacity matching produced 150
  recipient notices from 3,000 capacities in 8 queries / 16.2 ms. Offer
  matching produced 3,000 notices from 3,000 needs in 44 statements / 261.6
  ms. Direct-offer matching narrowed 3,000 interests to 150 recipients in 7
  queries / 16.5 ms. Query totals include the opt-in rechecks and transaction
  savepoints that Django's `TestCase` harness captures.
- This confirms bounded database work for the tested 3,000-row fixtures and
  does not justify adding a background queue based on this local result. It is
  not evidence for PostgreSQL, concurrent workload, real staging latency or a
  larger catalog. No application code, dependencies, staging files or data
  changed.

### 70. Serialize opportunity notification fan-out with opt-outs

- Matching previously selected opt-in recipients, then wrote notices after a
  separate preference update could disable notifications and delete pending
  rows. In that race, the fan-out could recreate an undelivered notice after
  opt-out. Offer and need fan-out now locks and rechecks the applicable
  `OpportunityPreference` rows before inserting notices. Preference updates
  take the same row lock before saving and deleting pending notices. Members
  with an explicit matching capacity remain eligible through that separate
  declaration even if they disable listing-based matching.
- Added PostgreSQL-only concurrency tests for both opt-outs: one pauses an
  offer-preference transaction before an in-flight offer fan-out, and one
  pauses a listing-match preference transaction before need fan-out. Each
  verifies that notification waits for the row lock and creates no notice
  after opt-out. Existing tests continue to cover sequential opt-out,
  delivered-history retention, deduplication and tag-index matching.
- Full API suite passed locally on in-memory SQLite (360 tests, 10 skipped);
  the two opt-out race tests are skipped there because SQLite has no row-lock
  semantics. All five scale fixtures passed again. Django checks, migration
  consistency, Python compilation and `git diff --check` passed. Ruff is
  unavailable. PostgreSQL CI has not run for this local commit.
- No schema or dependency change. This backend fix has no screen change and
  does not touch user records. Backed up the active API files at
  `/srv/limen/backups/20261202T195732Z-opportunity-optout-race/`, deployed only
  `listings/api.py` and `listings/matching.py`, and restarted `limen-api.service`
  (active). The deployed-code Django check passed. Apache returned 200 for the
  home page and API when addressed with the staging Host header; the public
  HTTPS OpenAPI endpoint also returned 200. No database backup was needed
  because there was no migration or data write. No remote was pushed.

### 71. Match service needs to published service listings

- Reverse need matching previously considered published listings only when
  the need kind was `goods`; service needs could match private capacities, but
  not opted-in published service offers. Matching now looks up listings of
  the same kind for both goods and services, then applies the existing mode,
  category, tag, city and privacy-preserving distance checks. A same-category
  goods listing cannot match a service need.
- Extended the service matching test to assert both directions: a compatible
  published service notifies its owner about a service need when they opted in,
  and publishing a service notifies the need owner. The fixture also includes
  an incompatible goods listing with the same category and tag; it receives
  no need notice.
- Full API suite passed on an in-memory SQLite database (359 tests, 9
  skipped), all five 3,000-record scale fixtures passed, Django checks and
  migration consistency passed, and Python compilation plus `git diff --check`
  passed. Ruff is unavailable. The service-listing match does not add schema or
  dependencies.
- Backed up the active matching file at
  `/srv/limen/backups/20261202T200328Z-service-listing-needs/`, deployed only
  `listings/matching.py`, and restarted `limen-api.service` (active). Django's
  check passed on deployed source. The staging home, OpenAPI and public
  service-listing search each returned HTTP 200. No database records or
  environment configuration changed, and no remote was pushed. Inspect this
  flow at `https://merkado.datalab.ar/opportunities` with a service need and an
  opted-in service listing.

### 72. Remove an unused sort from need-to-listing matching

- A read-only SQLite `EXPLAIN QUERY PLAN` against staging showed the candidate
  lookup used `listing_kind_feed_idx` for city and kind, then an unnecessary
  temporary B-tree for `Listing`'s default newest-first ordering. Matching
  consumes these rows as a provider set, so `_listing_candidates_for_need`
  now clears default ordering before `distinct()`. The new focused regression
  test keeps that queryset unordered.
- The same staging plan still uses the city/kind index and no longer reports a
  temporary B-tree for ordering (the distinct step still uses its own temp
  B-tree). Its sampled open need had zero candidate rows, so this is plan
  evidence, not a staging-result equivalence claim. On an isolated in-memory
  SQLite fixture with 3,000 listings, all 150 candidates remained intact;
  34 matching tests passed, including the scale fixture (8.6 ms, 9 SQL
  statements). Django checks, migration consistency, Python compilation and
  `git diff --check` passed. PostgreSQL plans were not available locally.
- No migration or dependency change. Deployed only `listings/matching.py`
  after backing up `/srv/limen/app` at
  `/srv/limen/backups/20261202T202152Z-matching-ordering/`; restarted
  `limen-api.service` (active). The public API docs and listing search returned
  HTTP 200, and the deployed source matches the worktree. No staging data or
  environment settings changed; no remote was pushed.

### 73. Avoid duplicate rows in need-to-listing candidate queries

- The staging query plan still showed a temporary B-tree for `DISTINCT`,
  caused by joining a listing to multiple category assignments or matching
  tags. Replaced those joins with correlated `EXISTS` checks using the
  existing `ListingCategoryAssignment` and `ListingTag` projections. Candidate
  rows now stay unique by construction; the query still clears model default
  ordering.
- Added coverage for one listing matching through a secondary category and
  multiple requested tags: it appears once and creates one notice. The 35
  matching tests passed, including the 3,000-listing/150-candidate fixture
  (9 SQL statements, 8.6 ms). Django checks, migration consistency, Python
  compilation and whitespace checks passed. On staging's real SQLite schema,
  both an existing open-need query and the tag-enabled query shape use the
  existing listing/category/tag indexes, with no temporary sort or distinct
  B-tree. There are no open tagged needs in staging, so live tagged-result
  equivalence is covered by the isolated test fixture. PostgreSQL remains
  unverified.
- No migration, dependency, UI or data change. Deployed only
  `listings/matching.py` after backing up `/srv/limen/app` at
  `/srv/limen/backups/20261202T202642Z-matching-exists/`; restarted
  `limen-api.service` (active). Public API docs and listing search both
  returned HTTP 200, and the deployed source matches the worktree. No remote
  was pushed.

### 74. Remove unused ordering from offer-to-interest matching

- A read-only plan for a tagged staging listing showed that offer matching
  inherited `MarketInterest`'s newest-first ordering even though fan-out stores
  recipient IDs in a set. It now clears that ordering. Its tag filter also
  uses a correlated `EXISTS` against the normalized `MarketInterestTag` table,
  avoiding repeated interest rows when several tags match.
- Added a regression test proving that one interest matching two listing tags
  appears once and creates one notice. All 36 focused matching tests passed,
  including the 3,000-interest fixture (150 candidates/recipients, 7 SQL
  statements, 16.6 ms). Django checks, migration consistency, Python
  compilation and `git diff --check` passed. After deployment, the tagged
  query plan used the interest-tag index without a temporary ordering or
  distinct B-tree. The sampled listing had zero matching interests, so live
  recipient equivalence is covered by the isolated fixture. A subsequent full
  API run passed all 363 tests with 10 skips; PostgreSQL-only row-lock tests
  are among those skipped on SQLite.
- No migration, dependency, UI or data change. Deployed only
  `listings/matching.py` after backing up `/srv/limen/app` at
  `/srv/limen/backups/20261202T203253Z-offer-interest-exists/`; restarted
  `limen-api.service` (active). API docs returned HTTP 200 and the private
  offers endpoint returned the expected HTTP 401 when smoke-checked without a
  session. The deployed source matches the worktree; no remote was pushed.

### 75. Synchronize the fork review branch

- Fast-forwarded `merkado/codex/merkado-product-evolution` from `af2a638` to
  `98e9763` so the fork contains the current staging-reviewed checkpoints.
  GitHub's branch API confirmed the resulting SHA. Nothing was pushed to
  `origin`; no PR was opened or merged, and production was not deployed.
- The CI workflow runs on pull requests or pushes to `main`, so this feature
  branch push did not run CI. This environment has no PostgreSQL server/client
  or container runtime; PostgreSQL-only concurrency tests remain unverified
  and were skipped in the 363-test SQLite run. No external CI minutes were
  triggered.

### 76. Audit staging opportunity and exchange data

- Read-only aggregate counts from the staging SQLite database: 7 accounts,
  3,000 listings and 3,001 images; 1 open need, 1 active capacity, no saved
  offer interests, no opportunity notices, 2 barter transactions and no
  completed exchanges. No member-level fields or message contents were read
  or changed.
- Current opportunity data exercises the need/capacity setup only; the
  offer-to-interest and transaction-completion paths have no persisted staging
  examples. This is a staging-data gap, not evidence that those code paths
  are missing. Do not seed them implicitly; any visible demonstration data
  should be intentional and use the existing test accounts.

### 77. Reconcile skipped SQLite tests with PostgreSQL CI coverage

- The 12 skips from the full SQLite API run are accounted for: 6 tests require
  PostgreSQL row locks (auth throttle, need/capacity creation quotas and three
  opportunity opt-out races), and 6 scale tests require
  `LIMEN_RUN_PERFORMANCE_TESTS=1`.
- `.github/workflows/ci.yml` configures PostgreSQL 16, runs the full API suite
  against it, then explicitly enables both scale-test classes. Thus the
  workflow is configured to execute all 12 skipped tests. This checkout has
  no local PostgreSQL or container runtime and no GitHub Actions run has yet
  verified that configuration; this is source-level coverage inspection, not
  a passing PostgreSQL result.

### 78. Apply saved-interest opt-outs to queued offer notices

- Pausing or deleting a saved offer interest now prunes pending offer notices
  that are no longer backed by an active matching interest. Delivered notices
  remain as history, and a deduplicated pending notice remains while any other
  active interest still matches. Global offer opt-out behavior is unchanged.
- Serialized matching fan-out with interest mutations using the member row as
  the shared lock, then rechecked active interests before creating notices.
  This keeps lock order consistent with the interest and preference APIs and
  prevents a concurrent fan-out from restoring a notice after opt-out.
- Added endpoint regression coverage for pause, delete, overlapping interests
  and delivered notices, plus a PostgreSQL-only concurrency test. All 366 API
  tests passed on SQLite (11 skipped: PostgreSQL row-lock cases and opt-in
  performance cases). The focused matching suite passed (37 tests); the
  PostgreSQL-specific concurrency class was skipped on SQLite. With scale
  checks enabled, all four matching scale tests passed; the 3,000-interest
  fixture matched 150 recipients in 8 SQL statements and 21.9 ms. Django
  checks, migration consistency, compilation and whitespace checks passed.
- No schema or database change. PostgreSQL locking behavior remains unverified
  locally; the new race test is included in the existing PostgreSQL CI suite.
- Deployed `listings/api.py` and `listings/matching.py` to staging after backing
  them up at `/srv/limen/backups/20261202T205728Z-interest-optout-notices/`.
  Restarted `limen-api.service` and verified it is active. HTTPS smoke checks
  returned 200 for `/` and `/api/openapi.json`, and the private interests route
  returned the expected 401 without a session. Deployed files match the clone;
  no staging rows or schema were changed.

### 79. Keep UI-inventory sample data out of the member-facing app

- Audited the sample `LISTINGS`, `VENDORS` and `CATEGORY_DIRECTORY` imports.
  They render in the explicitly titled UI-inventory specimens; normal home,
  listing-detail and seller-profile pages use published listings and seller
  profile APIs. The inventory route was nevertheless public, so its example
  ratings, contacts and listings could be mistaken for staging records.
- Moved the inventory to `/admin/ui-inventory` behind the existing
  superuser-auth guard. `/kitchen-sink` redirects to that protected route so
  old links do not expose the examples. No listing data, API or database
  schema changed.
- Web typecheck, ESLint and production build passed. Browser automation is not
  installed in this workspace; the built router contains the legacy redirect
  and the existing `RequireAdminAuth` guard. Backed up the staging webroot at
  `/srv/limen/backups/20261202T211950Z-admin-ui-inventory-route/www.tar` and
  deployed the root-hosted bundle. HTTPS returned 200 for `/`, both inventory
  paths and the new JS/CSS assets. No API restart or database change. The HTTP
  smoke check confirms route serving; an interactive browser check of the
  login/authorization redirect remains pending.

### 80. Audit Django database portability before PostgreSQL execution

- Reviewed all 36 migration files and searched application code for raw SQL,
  backend-specific ORM lookups, PostgreSQL-only field/index types, and vendor
  branching. No `RunSQL`, `RawSQL`, JSON-operator lookup, PostGIS field, or
  PostgreSQL-only index is used by the Django application. Schema and data
  migrations use Django model operations and the active schema-editor alias.
- The only SQLite-specific runtime code found is `server/tiles.py`, which
  reads and creates MBTiles tile packages as SQLite files; it is separate
  from the configured Django database. This is intentional and does not
  prevent the application database from using PostgreSQL.
- This source audit does not prove PostgreSQL migration execution or query
  performance. PostgreSQL 16 CI remains the authoritative runtime check; no
  local server/container is available, and CI has not been triggered for the
  fork review branch.

### 81. Trace the in-app opportunity inbox's delivery and retrieval path

- Confirmed that `GET /api/market/opportunities` and `GET /api/market/offers`
  each return a hard-coded first 100 rows. The web client fetches each array
  once, merges them chronologically and has no continuation control. Read
  acknowledgements do not remove rows, so after enough deliveries older
  notices remain stored but are inaccessible through these list routes. The
  daily delivery cap limits arrival rate, not lifetime inbox size.
- Read-only `EXPLAIN QUERY PLAN` against staging's SQLite schema showed the
  existing `(recipient, delivered_at, created_at)` index selected for pending
  delivery and delivered inbox filtering, primary-key lookup for matched
  needs/listings, and existing forward/reverse member-block indexes. The
  delivered inbox plan uses a temporary B-tree for ordering. Staging currently
  has no opportunity notices, so this verifies query shape/index selection,
  not runtime at scale.
- No records were selected or changed. The next inbox increment should add
  stable server-side continuation across both notice sources, preserve merged
  chronological order and read state, and test a recipient with more than 100
  notices. It changes the **Oportunidades** interaction, so it should follow
  the owner's staging review of the current UI-inventory route.

### 82. Remove per-offer queries from the opportunities inbox

- Extended the isolated inbox scale fixture to create 1,500 need notices and
  1,500 offer notices for one recipient. The current list APIs each expose
  100 rows. Before the fix, building the offer response made 207 database
  queries because `_payload` lazily loaded categories and image metadata for
  each listing. The measured need response used 7 queries / 15.4 ms; after the
  fix the offer response used 9 queries / 19.3 ms (SQLite in-memory).
- Added prefetches for each listing's categories and image metadata; image
  blobs stay deferred. The fixture now guards that both response query counts
  remain bounded instead of growing with notice count. The full API suite
  discovered 367 tests: 355 passed and 12 were skipped. Django checks and
  migration consistency passed; no migration or schema change.
- Deployed only `listings/api.py` after backing up the previous file at
  `/srv/limen/backups/20261202T214413Z-opportunity-inbox-prefetch/`; restarted
  `limen-api.service` (active). HTTPS smoke checks returned 200 for `/`,
  `/api/openapi.json` and public listing search; the private offers endpoint
  returned the expected 401 without a session. Staging has no opportunity
  notices, so runtime improvement is established by the isolated fixture,
  not by live inbox records. No staging data was changed.

### 83. Recheck the API suite and record the staging filesystem blocker

- Re-ran the complete Django API suite from the current review branch: 367
  tests were discovered, 355 passed and 12 were skipped. The skips are the
  existing PostgreSQL locking and opt-in performance cases. Django's system
  check passed; its only warning was the absent local `staticfiles/` directory.
  The focused listings suite discovered 137 tests, 126 passed and 11 were
  skipped.
- The owner requested expansion after increasing the CT disk. The execution
  environment still reports `/` as 10.7 GiB with 1.4 GiB available, mounted
  read-only. Although `findmnt` names the root logical volume, `/dev/mapper`
  and the block device are not exposed here, so neither `resize2fs` nor a
  volume expansion can be safely run from this sandbox. No filesystem, app
  data, or backups were changed. The CT volume/filesystem expansion remains an
  operational task for the Proxmox host (or a writable CT administration
  session).

### 84. Verify the current web client build

- Web typecheck, ESLint and production build all pass from the current review
  branch. Vite still reports the existing MapLibre chunk at about 1.12 MB
  uncompressed (306.88 kB gzip); this is a bundle-size warning, not a failed
  build. No frontend source or staging files changed during verification.

### 85. Bound barter contact rows materialized by the messages API

- The paged contact-list helper previously iterated every barter transaction
  for the member, even though the response returns only one page. It now groups
  barter activity by participant in SQL, applies `offset + limit + 1` to the
  grouped contacts, and loads the newest transaction only for those contacts.
  Unread messages/events are still aggregated per participant and merged with
  direct-message activity before the existing chronological page is selected.
- Added a regression with 105 barter contacts, a repeated exchange with one
  contact, combined direct/barter activity and unread events. It verifies all
  three pages, stable participant coverage, chronological merging, unread
  count and the SQL `LIMIT` on the grouped contact query. The full API suite
  discovered 368 tests: 356 passed and 12 were skipped. Django checks,
  migration checks and Python compilation passed. Ruff is not installed in
  this environment and was not run. No migration or test-data change was
  needed.
- Deployed only `listings/api.py` to staging after backing up the previous
  source at `/srv/limen/backups/20261202T220121Z-bound-message-contact-page/`.
  The deployed source hash matches the checkout, `limen-api.service` is active,
  and HTTPS smoke checks returned 200 for `/` and `/api/openapi.json`, and 401
  for the private contact-list endpoint without a session. No staging records
  were changed.
- This bounds ORM rows and Python objects returned for a page, but the database
  still aggregates a member's barter history to rank contacts and count
  unread activity. PostgreSQL plans and large-history latency remain unverified;
  further optimization should be evidence-driven.

### 86. Measure the paged message inbox at barter community scale

- Added an opt-in benchmark fixture with 1,500 contacts, 3,000 barter
  transactions, 3,000 unread messages and 3,000 unread events. A page of 50
  contacts returned the expected unread counts in 5 SQL queries; it measured
  24.9 ms in its isolated run and 22.4 ms in the full performance run on
  in-memory SQLite. The test asserts the grouped query limits its result to
  the requested page plus one.
- The normal full API suite discovered 369 tests: 356 passed and 13 were
  skipped, including the new opt-in benchmark and existing
  PostgreSQL/performance cases. The new benchmark itself was explicitly
  enabled and passed. No staging data was used for the benchmark.
- All seven opt-in performance tests passed together in 2.99 seconds. The same
  run measured listing search at 4 queries / 25.1 ms, need matching at 9 / 8.8
  ms, capacity matching at 8 / 16.5 ms, offer-to-needs fan-out at 44 / 226 ms,
  interest matching at 8 / 20.7 ms, and the two opportunity pages at 7 / 11.7
  ms and 9 / 18.5 ms. These are reproducible local SQLite baselines, not
  staging or PostgreSQL latency claims.
- `EXPLAIN QUERY PLAN` against staging's SQLite schema selected the requester
  and listing-owner transaction indexes and the transaction foreign-key
  indexes for messages and events. SQLite uses temporary B-trees for group by,
  distinct counts and final ordering. This is schema/query-plan evidence only;
  staging has too little barter history to establish latency, and PostgreSQL
  execution remains unverified. No schema, staging record or runtime code
  changed in this measurement increment.

- PostgreSQL 16 CI run `47028073239` measured the same endpoint with a 50-contact
  page at 24.5 ms / 6 queries over 3,000 transactions and 81.3 ms / 6 queries
  over 30,000 transactions. This is a synthetic baseline, not a staging latency
  claim. It does not currently justify changing the inbox query; measure larger
  histories if the real catalog grows substantially.

### 87. Include the message inbox scale fixture in PostgreSQL CI

- The existing PostgreSQL 16 job ran the common API tests, spatial search
  benchmark and opportunity-matching benchmarks, but did not execute the new
  `MessageInboxScaleTests` class. Added a dedicated step with
  `LIMEN_RUN_PERFORMANCE_TESTS=1` so the same 3,000-transaction inbox fixture
  runs against PostgreSQL in future CI executions.
- Parsed `.github/workflows/ci.yml` with the installed Node YAML parser and
  asserted the PostgreSQL job contains the opted-in step and test class. No
  GitHub Actions run was triggered, so this config change does not claim a
  PostgreSQL result. The 3,000-transaction fixture has passed only on local
  SQLite so far. No database, staging or production configuration changed.
- The later CI run `47025484953` completed this fixture successfully on
  PostgreSQL 16 (see section 86 for its measurement).

### 88. Cover authentication retention cleanup commands

- Added an API regression that runs `cleanup_auth_throttles` itself and checks
  that a bucket idle for 31 days is removed, a 29-day bucket is retained, and
  the command reports its deletion count. The full accounts suite passed 104
  discovered tests: 103 passed and the PostgreSQL-only row-lock test was
  skipped on SQLite.
- Expanded `cleanup_mobile_tokens` coverage to prove it removes tokens expired
  or revoked for 31 days while retaining recently expired, recently revoked
  and active credentials. The targeted cleanup test and the 104-test accounts
  suite passed.
- This verifies the maintenance command, not its scheduling. Staging still has
  no daily timer; installing one would change CT infrastructure and remains
  subject to the operator's authorization. No staging database or settings
  were changed.

### 89. Restore spacing between message bubbles and the thread scrollbar

- Corrected the messages thread gutter after the owner clarified that the
  unwanted compression was the space between the bubbles and the scrollbar,
  not padding inside each bubble. Bubble padding remains `px-3 py-2`; the
  scroll area now uses a 16 px right gutter on mobile and 24 px at the `sm`
  breakpoint and above.
- Web TypeScript/Vite production build and `git diff --check` passed. Copied
  the generated static build to staging `/srv/limen/www` without deleting
  existing files; the deployed index and referenced CSS/JS assets compare
  byte-for-byte with the build. A later read-only check targeted the named
  local Apache vhost (rather than its default vhost) and the public HTTPS URL;
  both returned 200 and referenced the new JS/CSS assets. No API, database or
  production changes were made. A local commit could not be created because
  `.git` is mounted read-only in this execution environment.
- Awaiting owner review of `/messages` after this correction before the next
  product-facing increment. The next independent backend gap identified is
  pagination for the opportunity and offer inboxes, currently capped at 100.

### 90. Recheck the CT filesystem after the disk increase

- Read-only inspection reports `/` as ext4, 11 GiB total, 8.9 GiB used and
  1.4 GiB available. It is mounted read-write. `findmnt` identifies its source
  as `/dev/mapper/pve-vm--108--disk--0`, but that node and `/dev/mapper` are
  absent in this execution namespace. `lsblk` lists host disks, but their
  device nodes are also absent. The larger CT volume therefore has not been
  exposed to this session, and no safe target for `resize2fs` is available.
- No filesystem command or data mutation was performed. The expansion still
  requires a Proxmox host/admin session that exposes the CT logical volume.

### 91. Audit the active staging proxy and browser-security settings

- Read the active API process environment by allowlisting only security
  settings; no secret values were emitted. Django runs with `DEBUG=0` and a
  configured secret key. The trusted-proxy list is empty. The app Apache vhost
  preserves Host and proxies to Gunicorn at `127.0.0.1:8000`; the staging
  domain's valid TLS endpoint is reachable through `192.168.0.100` (CT100).
  Therefore address-based authentication limits currently share the loopback
  address instead of separating visitors. Account-based limits remain active.
- The public HTTP homepage redirects to HTTPS. HTTPS checks show that neither
  the static homepage nor API responses include HSTS. Django's API responses
  do include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and
  `Referrer-Policy: same-origin`; the static homepage does not. No CSP or
  Permissions-Policy is configured. These response checks are read-only; no
  security header policy was changed because the right edge-proxy policy needs
  operator review and must account for the map, geolocation and asset sources.
- Asked the owner to authorize changing only
  `LIMEN_TRUSTED_PROXY_CIDRS` in `/srv/limen/env` to trust loopback and CT100,
  followed by an API service restart. No environment file or service was
  changed while awaiting that authorization.

### 92. Add configurable HSTS to production API responses

- Django now emits `Strict-Transport-Security: max-age=31536000` on HTTPS
  responses when `DJANGO_DEBUG=0`; development defaults to no HSTS. Operators
  can override the duration with `DJANGO_SECURE_HSTS_SECONDS` or disable it
  with `0`. Subdomains and preload remain off. Added coverage for production
  defaults, override/disable behavior, negative-value rejection, proxy-ended
  HTTPS and plain HTTP.
- All 375 API tests passed with 13 expected skips; Django's system check and
  `git diff --check` passed. Ruff is not installed in this environment. No
  migration or staging database change was needed.
- Backed up the prior settings source at
  `/srv/limen/backups/20261202T223739Z-production-hsts/`, deployed the settings
  and tests, and restarted `limen-api.service` (active). Public staging checks
  returned 200 with the expected HSTS on `/api/server` and `/api/openapi.json`;
  the private messages endpoint remained 401 without a session. The static
  homepage remains without HSTS because CT100 serves it through its edge
  vhost; `docs/DEPLOYMENT.md` now documents the edge directive. Updated that
  deployment guide and `ROADMAP.md` to remove the stale claim that login had
  no rate limits and to state that staging still needs the proxy trust list.
  The owner has not yet authorized the separate trusted-proxy environment
  change.

### 93. Add backward-compatible pagination to opportunity inbox endpoints

- `GET /market/opportunities` and `GET /market/offers` now accept validated
  `offset` (default 0) and `limit` (default and maximum 100). Both keep their
  existing list response and select a stable newest-first page in SQL. The
  web client still reads only the initial page, so this increment exposes the
  API capability; consuming more pages requires a separate interface change.
- Added an integration fixture with 105 need notices and 105 offer notices.
  It verifies the old default list shape/count, full 50-item page traversal
  without duplicates or missing records, the 100-item upper bound, and
  approximate rather than exact coordinates in both notice types. It also
  verifies that each page retains `Cache-Control: private, no-store`. The full
  API suite discovered 376 tests: 363 passed and 13 were skipped. The focused
  integration test passed again after adding the cache assertion. Django
  checks, migration consistency, Python compilation and `git diff --check`
  passed. Ruff is not installed; no schema or data migration was required.
- Extended the existing opt-in 3,000-notice inbox benchmark to sample offsets
  0, 700 and 1,400 for both sources and assert the sampled pages contain no
  duplicate notices. On in-memory SQLite, need pages used 7 queries each and
  measured 12.2–15.3 ms; offer pages used 9 queries each and measured
  18.9–19.9 ms. This fixture is included in PostgreSQL CI, but no PostgreSQL
  run is claimed; the recorded measurements are local SQLite only.
- Backed up the previous API source at
  `/srv/limen/backups/20261202T224624Z-opportunity-inbox-pagination/`, deployed
  the API and test source, and restarted `limen-api.service` (active). Staging
  OpenAPI advertises both query parameters on both endpoints; anonymous
  requests to both still receive 401, and `/` remains 200. Staging has too few
  real notices to verify multiple live pages, so that behavior is verified by
  the local integration fixture. No staging records were changed.

### 94. Recheck PostgreSQL CI status on the published review branch

- A read-only GitHub check found the published `codex/merkado-product-evolution`
  head at `9df1853`; its workflow-run list is empty and its commit status has
  zero checks. The local checkpoint `8324b6b` and subsequent pagination work
  are not on that remote head. PostgreSQL execution therefore remains
  unverified; no workflow was started and no push was made.
- Created local checkpoint `8324b6b` (`Harden staging and paginate opportunity
  inbox`) for the reviewed staging/security and API pagination work. The
  working tree was clean after the commit. The `origin` remote was not used.

### 95. Cover static staging responses with HSTS

- Enabled the installed Apache `headers` module on CT108 and added one-year
  HSTS to the `merkado.datalab.ar` origin vhost. `Header onsuccess unset` plus
  `Header always set` keeps the proxied API's Django header from appearing
  twice while covering static HTML and assets. CT100 and `/srv/limen/env` were
  not changed.
- Backed up the vhost to
  `/srv/limen/backups/20261202T225851Z-apache-hsts/`, passed `apache2ctl -t`,
  reloaded Apache and confirmed the service is active. A module check confirms
  `headers_module (shared)` is loaded. Public HTTPS GETs to `/` and
  `/api/server` both returned 200 with exactly one
  `Strict-Transport-Security: max-age=31536000` header.
- Updated deployment and changelog guidance to reflect the verified staging
  topology. No app/database changes or migration were needed. The trusted
  proxy CIDR configuration still awaits owner authorization; PostgreSQL CI and
  client consumption of the new notice pagination remain open items.

### 96. Correct the Messages gutter and restore root asset URLs

- Kept both message bubble components at their existing `px-3 py-2` internal
  padding. Reduced only the chat scroll area's right padding to `pe-2` (8px)
  on mobile and desktop, so outgoing bubbles sit nearer the scrollbar without
  changing their shape or text spacing.
- The build exposed a stale staging `index.html` that referenced
  `/demo/assets/...`; those public URLs returned the SPA HTML rather than JS or
  CSS. Rebuilt with `VITE_BASE=/`, backed up the previous index at
  `/srv/limen/backups/20261202T230252Z-messages-scroll-gutter/`, copied the
  new hashed assets first, and switched the index last. Existing assets and
  brand files were preserved.
- TypeScript and the production web build passed (Vite retains its existing
  large MapLibre chunk warning). Public HTTP checks returned 200 for `/`,
  `/messages`, `/listings/8`, and both referenced bundles; JS was served as
  `text/javascript` and CSS as `text/css`. HSTS remained present on the home
  response. A graphical browser was unavailable in this execution session, so
  the final visual spacing still needs owner review at
  `https://merkado.datalab.ar/messages`.
- No API, database, or user data changed. No push was made.

### 97. Locate the existing Django test environment

- Tried to run the API suite from the current clone. `python` is not installed,
  `python3` has no Django module, and `uv` is unavailable. The deployed
  virtualenv was initially missed because its Python binaries are symlinks.
  A follow-up found `/srv/limen/venv/bin/python`; see the API suite results in
  section 98. No dependencies were installed.

### 98. Revalidate the API suite and staging catalog query plans

- Ran the clone's complete Django suite using the already installed staging
  virtualenv, with Django's temporary test database: 376 tests passed with 13
  expected skips. Django system checks reported no issues. The warning that
  the clone lacks a `staticfiles/` directory did not fail checks or tests.
- `makemigrations --check --dry-run` reports no model/migration drift. A
  production-mode `check --deploy` using only a fake test secret reports the
  expected edge-termination warning (`SECURE_SSL_REDIRECT` stays off in
  Django), plus the intentional choices not to enable HSTS for every
  subdomain or request preload (`W005`, `W021`). The public HTTP-to-HTTPS
  redirect was already verified at CT100; no live secret or environment file
  was read for this check.
- Opened the staging SQLite file read-only and ran `EXPLAIN QUERY PLAN` plus
  20 direct SQL samples per query. The 3,000-row catalogue's city feed used
  `listing_city_geo_idx` and a temporary B-tree for sorting (1.312 ms median
  for a 24-row page); city/category used `listing_feed_created_idx` and a
  temporary B-tree for the final ID tie-break (0.028 ms median, 14 matches);
  a broad city bounding-box scan returned 3,000 candidate rows in 2.157 ms
  median. These microbenchmarks do not represent full API latency, but they do
  not justify adding more indexes at this catalogue size. No staging data or
  schema changed.
- The web build and public asset smoke checks remain recorded in section 96.
  The next product-facing increment remains the web consumer for opportunity
  notice pagination, after the owner reviews the current Messages spacing.
  Flutter remains paused; no push was made.

### 99. Add safe cleanup for never-delivered stale need notices

- Added `cleanup_opportunity_notices`. Its default mode reports how many
  notices are pending for closed or expired needs and deletes nothing;
  `--execute` is required for deletion. It never deletes delivered notices,
  preserving notification history while avoiding retention of notices that
  were never shown to a member. No scheduled job was added because a broader
  notification-retention policy is still undefined.
- Added a regression test that verifies report-only behavior, exact removal
  scope, and preservation of both active pending and delivered expired
  notices. The focused test passed; the full API suite passed with 377 tests
  and 13 skips; migration consistency reported no changes.
- Deployed the command and test source to CT108 after backing up
  `/srv/limen/backups/20261202T231555Z-opportunity-notice-cleanup/`. Ran the
  default dry-run only after confirming Django's configured database path is
  `/srv/limen/data/db.sqlite3`; it found zero candidates and deleted nothing.
  No API restart, schema change, database mutation or push was made. The
  command is documented in the API and deployment guides.

### 100. Require delivered opportunity notices for first contact

- Closed an authorization gap where a pending, rate-limited need match granted
  access to the private thread and allowed a first message before the member's
  notice had been delivered. Thread reads and first-contact writes now require
  a delivered notice. Existing message participants retain access to their
  visible conversation after the need closes.
- Added coverage for denied read/write before delivery, successful access once
  the inbox delivers the notice, and continued thread access after need closure.
  The focused regression checks and full API suite passed: 379 tests, 13
  skipped; Django system checks reported no issues.
- Backed up and deployed the API source to
  `/srv/limen/backups/20261202T232407Z-delivered-opportunity-access/`, then
  restarted `limen-api.service` (active). Public smoke checks returned 200 for
  `/api/server` and 401 for the private opportunities and need-message routes
  without a session; all responses retained one-year HSTS. No migration,
  database update or push was made.

### 101. Keep pending opportunity notices unread until delivery

- Restricted the read-acknowledgement endpoint to notices with `delivered_at`
  set. The delivery transaction also clears any pre-existing `read_at` on a
  pending row, repairing state created by the old behavior and ensuring the
  unread badge reflects actual delivery.
- Added a regression test for rejection before delivery, a still-null
  `read_at`, successful acknowledgement after inbox delivery, and persisted
  read state. Focused tests and the full API suite passed: 380 tests, 13
  skipped; Django checks reported no issues.
- Backed up and deployed the API source to
  `/srv/limen/backups/20261202T232659Z-delivered-notice-read-state/`, then
  restarted `limen-api.service` (active). Public checks returned 200 for
  `/api/server` and 401 for `/api/market/opportunities` and `/api/market/offers`
  without a session; each retained one-year HSTS. No migration or push was
  made.

### 102. Record the requester-side opportunity conversation gap

- A code-path review found that `/opportunities` renders message threads only
  inside incoming need-notice cards. The `/needs` view renders the member's
  own requests without a thread control, even though the API authorizes those
  owners to read and reply to messages. `OpportunityMessage` has no read
  timestamp, and `/market/unread-count` counts listing and barter activity
  only. A requester can receive an answer in the API but cannot discover it
  from the current UI or unread badge.
- Also confirmed the opportunities page fetches only the default first 100
  notice rows; the API's new offset/limit support is not consumed by the web
  client. These are separate UI/data-lifecycle increments. No code or staging
  data changed during this audit. The next UX proposal is to surface need
  conversations from “Mis necesidades” and count incoming replies as unread,
  after owner review of the pending Messages spacing increment.

### 103. Correct the Messages scrollbar spacing

- Restored the intended message bubble padding (`px-3 py-2`) and removed the
  extra right padding from the scroll container, so the change affects only
  the gap between outgoing bubbles and the scrollbar. This corrects the prior
  visual adjustment after the owner clarified the target.
- The frontend production build passed with `VITE_BASE=/`. Staging index,
  JavaScript, CSS and `/api/server` all returned HTTP 200 over HTTPS, with the
  expected root-based asset URLs and HSTS. The first build attempt omitted
  `VITE_BASE=/`; its index was briefly deployed with invalid `/demo/assets`
  links, caught by the smoke check, and immediately replaced with the correct
  build. Backup: `/srv/limen/backups/20261203T000000Z-messages-scrollbar-spacing/`.
  No database or API changes were made. Owner should review `/messages` on
  desktop and mobile before another UX increment.

### 104. Revalidate the API baseline after staging updates

- On the current clone, Django system checks passed, migration consistency
  reported no changes, and the full API suite passed: 380 tests, 13 skipped.
  The tests ran against their isolated temporary database; no staging data was
  read or changed. Django emitted the known warning that the clone has no
  `apps/api/staticfiles/` directory.
- PostgreSQL CI remains unverified from this environment: neither a local
  PostgreSQL client/server nor Docker is available, and no dependency was
  installed. The next product-facing work remains paused for the owner's
  review of the Messages spacing. A backend foundation for read state on
  opportunity conversations is identified, but it affects unread badges and
  should be planned after that review.

### 105. Measure opportunity inbox and notice query plans

- Read-only inspection of `/srv/limen/data/db.sqlite3` found zero current
  opportunity notices. The delivered-count, pending-delivery and page queries
  use the existing covering index on `(recipient_id, delivered_at,
  created_at DESC)`. SQLite reports a temporary B-tree for some requested
  orderings, but the staging data does not establish a need for another index.
- Ran the existing `OpportunityMatchingScaleTests` with its isolated in-memory
  test database and 3,000 notice fixture. Need inbox pages took 12.1–15.1 ms
  with 7 SQL queries; offer pages took 19.0–20.0 ms with 9 queries. The full
  five-test performance class passed in 1.881 s. Matching/fan-out measurements
  also passed: 3,000-offer-to-need fan-out completed in 218.7 ms / 44 queries.
  These are local SQLite measurements, not PostgreSQL or end-to-end latency.
- No index migration was justified, and neither the staging database nor code
  changed during this measurement. PostgreSQL plans remain an open operational
  check; no local PostgreSQL or Docker is installed.

### 106. Bound listing photo reads before decoding

- Listing creation and editing previously called `read()` with no byte limit,
  then checked the resulting allocation against the 10 MB image limit. Added a
  shared upload helper that rejects known oversized files using Django's
  parsed size and reads at most 10 MB + 1 byte when the size is absent or
  inaccurate. Both endpoints preserve the existing `image_too_large` error.
- Added regression coverage proving known oversized files are rejected before
  reading and unknown/inaccurate sizes cannot cause an unbounded read. Django
  checks and migration consistency passed; all 382 API tests passed with 13
  skips. No schema migration is needed. Ruff remains unavailable here.
- Backed up the prior API files to
  `/srv/limen/backups/20261202T234500Z-listing-photo-read-bound/`, deployed
  `api.py`, `images.py` and `tests.py`, and restarted `limen-api.service`
  (active). Public `/api/server` and `/api/listings` returned 200; the private
  `/api/market/my-listings` route returned 401 without a session. All retained
  HSTS. No migration or database change was made. This bounds application
  memory per photo; upstream request-body limits remain operator/web-server
  policy.
- Staging inspection: try adding or editing a listing with a photo over 10 MB;
  it should return the existing “image too large” validation without reading
  the entire file into application memory. Normal image uploads retain the
  same flow.

### 107. Audit aggregate multipart request limits

- The active CT108 Apache vhost has no `LimitRequestBody` directive. Django's
  default upload handling can spill large multipart files to temporary disk;
  the per-image 10 MB check runs only after Django has parsed the request.
  Apache's `RequestReadTimeout body=10,minrate=500` limits slow clients but is
  not a total byte cap. CT100's external proxy limit was not inspected. The
  application-level gap is addressed in section 108 without changing Apache.
- CT100 may buffer a request before forwarding it, so its temporary-memory or
  disk exposure remains unverified. Any config change there must also preserve
  the locality endpoint's distinct 512 MB upload allowance.

### 108. Cap aggregate listing uploads before parsing and storage

- Added middleware scoped to `POST /api/listings` and
  `POST /api/listings/{id}/edit`. It rejects a declared body over 64 MiB before
  parsing. When length is absent or inaccurate, a Django upload handler counts
  file chunks and stops parsing after 60 MiB of image data; the middleware
  converts Django's partial-parse response to HTTP 413, and both views check
  the overflow marker before writing any listing data. The six-photo limit and
  10 MiB per-photo validation remain in force; locality tile uploads are not
  affected.
- Added middleware tests for early rejection, unknown-length streaming, route
  scoping, and end-to-end multipart create/edit requests proving no partial
  listing or image is stored and no existing listing is changed. All 387 API
  tests passed with 13 skips; Django checks and migration consistency passed.
  No migration or external config change is required.
- Backed up the prior API files to
  `/srv/limen/backups/20261203T010000Z-listing-request-body-cap/`, deployed
  the middleware, settings and tests to CT108, and restarted
  `limen-api.service` (active). `/api/server`, `/api/listings` and
  `/api/openapi.json` returned 200; `/api/market/my-listings` returned 401
  without a session. All retained HSTS. OpenAPI advertises 413 for create and
  edit. No migration or database change was made.
- The real multipart overflow and no-partial-write cases were exercised in
  Django's test client; staging health was smoke-checked but no large or
  authenticated upload was sent to the live database. CT100 buffering remains
  unverified.

### 109. Verify PostgreSQL CI coverage on the Merkado fork

- Immediately before this evidence record, product code was at clean commit
  `5996ab4`, 25 commits ahead of the fork's review branch
  `codex/merkado-product-evolution` (`9df1853`). The local CI
  workflow has an ephemeral PostgreSQL 16 job; the remote review branch also
  contains it, but GitHub reports no check runs for that branch's head. The
  fork's `main` (`abc5a23`) predates that job, so its green/red checks cannot
  validate the PostgreSQL workflow now present in the review branch.
- Read-only inspection of the latest available checks on fork `main` found
  failures in API Ruff, web lint and the neutrality guard. The API source in
  this clone already contains the baseline model/import fixes, and the current
  web/UI lint passes locally. The neutrality failure reports that the fork has
  no `LIMEN_DENYLIST` repository variable; resolving repository policy requires
  owner/admin access. These old-main failures are not evidence about the
  current 25 local commits.
- The API suite and migration checks passed locally on SQLite (387 tests, 13
  skips), and web lint passed. PostgreSQL compatibility for the current branch
  remains unverified: no local PostgreSQL/Docker is available, and no workflow
  run exists for the remote review-branch head. No push, PR, repository setting
  change or production action was performed.

### 110. Audit ORM and migration portability

- Searched API source and migrations for raw SQL, `RunSQL`, SQLite JSON
  functions, SQLite conflict syntax and backend conditionals. Business queries
  and migrations use Django ORM operations. The SQLite-specific SQL is
  isolated to `server/tiles.py`, which reads/writes MBTiles files (the tile
  format itself is SQLite) and does not access Django's application database.
- The schema does use JSON fields, conditional unique constraints and indexes;
  Django supports these on both configured SQLite and PostgreSQL backends.
  No application-level SQL portability defect was identified, so no code or
  migration change was warranted.
- This static audit does not verify PostgreSQL DDL execution, transaction
  locking or query plans. The PostgreSQL 16 workflow remains the required
  evidence for runtime compatibility and currently has no run for the latest
  review-branch code.

### 111. Restore the Messages scrollbar gutter

- The owner clarified that the desired spacing change concerned the distance
  between message bubbles and the scroll area's right edge, not the padding
  inside each bubble. Restored the prior two-unit right gutter on the scroll
  area and kept bubble padding at `px-3 py-2`.
- This is a visual-only correction; no API, database, or user data changes.
- Built with `VITE_BASE=/` and deployed to CT108; backed up the previous
  staging `index.html` at
  `/srv/limen/backups/20261203T000720Z-messages-scrollbar-gutter/`.
- Apache smoke checks returned HTTP 200 for `/` and `/messages` and confirmed
  HSTS. External DNS was unavailable from the CT, so checks used its local
  Apache listener with the Merkado Host header. The owner can now visually
  review `/messages` in staging.

### 112. Persist read state for private need messages

- Added per-message `read_at` state to `OpportunityMessage`, included it in the
  private thread response and added `PUT
  /api/market/needs/{need_id}/messages/{message_id}/read`. Only the recipient
  can acknowledge a visible message; repeated calls preserve the first read
  timestamp. Hidden messages and unauthorized members return not found. The
  web API type now reflects `read_at`; no badge or interface behavior changed.
- Migration `listings.0029_opportunitymessage_read_at` backfills existing
  messages as read and adds an index for recipient unread lookups. A migration
  regression test verifies the old message timestamp is preserved. Staging had
  zero opportunity messages at deployment, so no conversation rows required
  backfill.
- Verification: full API suite passed (389 tests, 13 skipped), Django system
  check and migration drift check passed, and web typecheck/lint passed. The
  web app did not change in this increment.
- Deployed API and migration on CT108 after a consistent SQLite backup at
  `/srv/limen/backups/20261203T001305Z-opportunity-message-read-state/`; backup
  `PRAGMA quick_check` returned `ok`. Migration 0029 is applied and the API
  service is active. `/api/server` and `/api/openapi.json` returned 200 and
  OpenAPI includes the read endpoint. An anonymous raw PUT returned 403 before
  endpoint authentication because it had no CSRF token; API auth and
  recipient-only behavior are verified in Django tests.
- Follow-up completed in section 113: opportunity conversations are now
  reachable from the shared `/messages` inbox before being included in the
  global unread badge.

### 113. Bring need discussions into the shared Messages inbox

- The contact list now merges listing, barter and opportunity activity by
  member. Opportunity rows retain the latest need context, message preview and
  unread count; their chronological thread is separately paginated alongside
  the existing listing-message history. Reply context can target the specific
  need, while general replies are allowed for contacts established through an
  opportunity discussion.
- Incoming opportunity-message bubbles acknowledge a message when it becomes
  visible in `/messages`. The existing expanded card under `/opportunities`
  marks its fetched incoming messages read through a cursor-bounded bulk
  endpoint, so messages created after that fetch remain unread. The global
  count includes only visible, unblocked incoming messages, and both reading
  paths dispatch the existing badge-refresh event.
- Privacy remains participant-scoped; hidden messages and conversations with
  blocked members are excluded from the opportunity contact aggregation and
  thread endpoint. Existing opportunities cards remain available as the
  matching/first-contact entry point.
- Verification: 390 API tests passed (13 skipped), including shared count,
  participant grouping, pagination, general reply authorization, block
  filtering and read-state updates. Django system and migration checks passed;
  web typecheck, lint and production build passed. Vite still reports the
  existing large MapLibre bundle warning.
- Deployed to CT108 without a database schema change. The previous active API
  files and web index are saved at
  `/srv/limen/backups/20261203T003524Z-shared-opportunity-messages/`. Apache
  returned 200 for `/` and `/messages`; `/api/server` and `/api/openapi.json`
  returned 200 with HSTS, and the new private contact endpoint returns 401
  anonymously. Both services are active.
- The staging database initially had no opportunity messages. To make the
  change immediately reviewable, added one location-free synthetic need and a
  two-message exchange between the existing staging test users Maria and
  Pedro. A consistent database backup with `PRAGMA quick_check=ok` is at
  `/srv/limen/backups/20261203T003720Z-messages-review-fixture/`. Both users now
  have one unread incoming opportunity message; Maria also had two existing
  unread activities in that contact, which remain intact.
- Owner review point: sign in as Maria or Pedro and open `/messages`. The
  contact thread shows the `[PRUEBA]` need context; opening its incoming bubble
  should reduce that message's unread count. Wait for owner feedback before
  beginning another user-facing increment.

### 114. Recheck the deployed inbox artifact and CI evidence

- The Apache `index.html` references an existing JavaScript bundle containing
  the opportunity-message endpoint and the need-context labels. The deployed
  API `listings/api.py` has the same SHA-256 as the working clone. This
  verifies that the inbox implementation is present in the staging artifacts,
  but does not replace a browser-level interaction check.
- Re-ran the focused inbox authorization/read-state and shared unread-count
  tests against a fresh SQLite test database under `/tmp`, using the existing
  staging virtualenv without loading its environment file. Both tests passed;
  no staging database or package installation was involved.
- Re-ran the full API suite the same way: 390 tests passed, 13 skipped, in
  38.267 seconds; Django's system check passed. The skips include the
  PostgreSQL-only concurrency cases, so this remains SQLite evidence.
- A fresh HTTP smoke check could not run from this sandbox: local socket
  requests are denied, and the web reader cannot access the staging hostname.
  The staging database is also outside this session's readable filesystem
  permissions, so its synthetic review fixture was not re-queried. No data was
  changed.
- Created local checkpoint `be6bad7` (`Integrate need discussions into shared
  messages inbox`) and pushed it only to the authorized Merkado fork review
  branch, `codex/merkado-product-evolution`. GitHub confirms the branch now
  points to `be6bad7a440d6ea355ae6d9faab85d0dea975ac6`; `origin` was not
  contacted. No PR was opened.
- GitHub reports no workflow run for a `push` event on `be6bad7`. PostgreSQL
  execution is therefore still unverified for this checkpoint.
- The CI workflow has no `workflow_dispatch` trigger; its PostgreSQL job runs
  for pull requests or pushes to `main`. No pull request currently targets the
  fork from its review branch; opening one is the available way to run CI on
  this checkpoint. It was left unopened to avoid starting repository review
  before the owner has reviewed the staging inbox.
- Next: wait for the owner's visual review of the staging inbox. Once that
  review is closed, establish PostgreSQL CI evidence for this fork checkpoint
  before treating the backend work as portable.

### 115. Run the PostgreSQL job on the review branch and repair CI findings

- Added `codex/merkado-product-evolution` to the CI push branches, then pushed
  checkpoint `b57a780` to the Merkado fork. GitHub Actions run
  `47007244035` now executes against the review branch without requiring a PR.
- On that checkpoint, web typecheck/build/UI tests/lint passed. API Ruff found
  six existing lint errors (import order, two intentionally nested lock tests,
  one unused variable, and `zip(strict=...)`); corrected them locally. The
  API system check and migration application passed on PostgreSQL, but the test
  job exposed two defects now corrected locally: barter row locking joined a
  nullable listing relation, and historical migration tests left the database
  at an old schema instead of restoring all latest migration leaves. The full
  local SQLite API suite then passed: 390 tests, 13 skipped.
- The same workflow run still failed Flutter analysis; Flutter remains paused
  by owner instruction, so no Flutter files were changed. The neutrality check
  also failed because the repository has no `LIMEN_DENYLIST` configuration;
  no repository policy variable was invented or changed.
- The first PostgreSQL rerun verified that the nullable barter-lock error was
  gone, but found that historical schema tests and PostgreSQL quota tests
  depended on category seed rows surviving a `TransactionTestCase` flush. The
  migration test now creates/gets its historical category explicitly, and the
  quota tests create their required active categories in `setUp`.
- That run also surfaced five Ruff format mismatches in touched Python files.
  Applied Ruff 0.17.6 formatting to those five files; formatting and lint pass
  locally. A focused SQLite migration test passes, as does the complete SQLite
  API suite (390 tests, 13 skipped), Django system checks, and migration drift
  check.
- The technical fixes have not been deployed to staging. The inbox review
  requested above remains the current owner review point; no new interface
  change was made.

### 116. Stabilize PostgreSQL test fixtures and formatting

- Historical listing-category migration coverage no longer assumes the seed
  data migration has left a `food` row in place. Its fixture works whether
  that row survived a migration rollback or a previous `TransactionTestCase`
  flush.
- PostgreSQL quota-concurrency tests explicitly create the active `food` and
  `services` taxonomy entries they submit. This prevents unrelated test order
  or prior flushes from returning HTTP 400 before the quota lock is exercised.
- Applied Ruff 0.17.6 formatting to the five files reported by CI. Ruff lint
  and format checks pass locally; full SQLite API tests pass (390, 13 skipped),
  as do Django system and migration checks. Commit `0cfbbd0` was pushed only to
  the `merkado` review branch. CI run `47009364533` passed API Python 3.12 and
  3.14, web/design, PostgreSQL migrations, all 390 API tests (7 skipped), and
  all three PostgreSQL performance suites. PostgreSQL measurements on the
  synthetic 3,000-record fixtures: nearest listing page 4 queries / 50 ms;
  need matching 9 queries; capacity and offer-interest matching 8 each; offer
  fan-out of 3,000 notices 29 queries / 409 ms; inbox contact page 6 queries /
  40.4 ms. These are CI baselines, not staging latency.
- The overall workflow remains non-green for two unrelated conditions:
  neutral-name checking lacks the repository variable `LIMEN_DENYLIST`, and
  the paused Flutter analysis reports 24 existing issues. The neutral check's
  script tests pass. No Flutter files were changed and no repository settings
  were modified. No staging or production data was touched.
- Next: resume the product roadmap with database/API improvements that do not
  change the reviewed staging experience. Keep Flutter feature work paused and
  wait for owner feedback on `/messages` before another user-facing increment.

### 117. Prevent daily notice limits from starving one opportunity source

- The need and offer inbox endpoints previously delivered pending notices
  separately while consuming one shared rolling-24-hour cap. Since the web
  requests needs first, a steady stream of needs could repeatedly consume the
  full cap before opted-in offer notices were considered.
- Delivery now selects valid, unblocked, opted-in need and offer notices from
  one oldest-first queue under the existing member row lock. The cap remains
  shared, configuration is unchanged, and no schema migration is required.
- Added a regression test where an older offer competes with a newer need at
  a daily limit of one; it verifies that the offer is delivered first and the
  need stays queued. Both this test and the existing daily-cap test pass.
  Full SQLite API suite: 391 passed, 13 skipped. Django checks, migration
  consistency, Ruff lint and formatting pass. Staging was not modified while
  verifying the code.
- CI run `47010944710` passed the API suites on Python 3.12/3.14 and PostgreSQL
  16, plus web/design checks. PostgreSQL system/migration checks and all 390 API
  tests (7 skipped) passed. The unrelated neutrality and paused Flutter jobs
  remain red for the previously documented reasons.
- Deployed only `listings/api.py` to CT108 and restarted `limen-api`; the
  previous file is backed up at
  `/srv/limen/backups/20261203T012432Z-fair-opportunity-notice-delivery/listings/api.py`.
  The deployed and tested files have the same SHA-256. `limen-api` is active;
  `/api/server` returned 200 through the Apache vhost and the public HTTPS URL.
  No database or web assets changed, and no migration was needed.
- Owner review point: `/opportunities` → **Bandeja**. This change only affects
  which pending source receives a scarce daily slot; the existing setting and
  interface are unchanged. Wait for owner feedback before the next
  user-facing increment.

### 118. Make single-use invite redemption atomic

- Registration previously validated an invite before entering the account
  creation transaction, then marked it used without a conditional claim. Two
  concurrent requests could both pass the initial read and redeem the same
  invite.
- Registration now claims the invite through a conditional database update
  (`unused`, not revoked, not expired) inside the same transaction that creates
  the account. Only one request can claim it; a losing request receives the
  invite's current status. If account creation fails, the transaction rolls
  the claim back. No schema or policy change.
- Added a PostgreSQL-only concurrent registration regression test. The local
  complete SQLite API suite passed: 392 tests, 14 skipped (including the
  PostgreSQL-only case). Ruff lint and format checks passed. CI run
  `47012559202` passed API Python 3.12/3.14, PostgreSQL 16 (including this
  concurrency test and performance suites), and web/design checks. The known
  neutrality check still lacks `LIMEN_DENYLIST`; Flutter remains paused and
  its analysis job failed. Commit `fd5b1d2` is on the `merkado` review branch;
  `origin` was not changed.
- Deployed only `accounts/api.py` to CT108 after backing it up at
  `/srv/limen/backups/20261203T013545Z-atomic-invite-redemption/accounts/api.py`.
  The deployed file SHA-256 matches the tested clone; `limen-api` is active.
  Local Apache and public `https://merkado.datalab.ar/api/server` both returned
  HTTP 200. No database, web assets, or migrations changed.
- Next: continue backend and data-integrity improvements that do not alter the
  reviewed staging experience. Keep Flutter paused and wait for owner feedback
  on `/messages` before another user-facing increment.

### 119. Retry SQLite invite-claim lock collisions

- Extending the invite race test to SQLite reproduced `SQLITE_LOCKED` when two
  registrations attempted the conditional claim together. This is distinct
  from PostgreSQL's row-level serialization and mattered because staging uses
  SQLite.
- Password hashing now happens before opening the write transaction. Invite
  claim and account creation remain atomic; when SQLite reports its
  `SQLITE_LOCKED` table-lock code, the whole transaction rolls back and retries
  up to five times with short backoff. Other database errors still surface.
  The concurrency test now runs on SQLite and PostgreSQL.
- Local SQLite file-backed full API suite passed: 392 tests, 13 skipped.
  Ruff, Django system checks and migration drift check passed. CI run
  `47013532211` passed SQLite/API Python 3.12 and 3.14, PostgreSQL 16 including
  invite concurrency and performance suites, and web/design checks. The
  neutrality check still lacks `LIMEN_DENYLIST`; Flutter remains paused and
  its analysis job failed. Commit `81ef0b7` is on the `merkado` review branch;
  `origin` was not changed.
- Deployed `accounts/api.py` to CT108 after backing up the prior file at
  `/srv/limen/backups/20261203T014225Z-sqlite-invite-lock-retry/accounts/api.py`.
  The deployed file hash matches the tested clone, `limen-api` is active, and
  both local Apache and public `https://merkado.datalab.ar/api/server` returned
  HTTP 200. No database, web assets, or migrations changed.
- Next: continue backend and data-integrity improvements without changing the
  reviewed staging experience. Keep Flutter paused and wait for owner feedback
  on `/messages` before another user-facing increment.

### 120. Measure spatial search plans at 30,000 listings

- The nearest-listing benchmark now creates 30,000 listings in one city, with
  3,000 inside the 5 km query area and the rest outside it. The production
  bounding-box narrowing was extracted to a small queryset helper so the
  benchmark can run PostgreSQL `EXPLAIN ANALYZE` on the same candidate filter.
  This is measurement-only; the search behavior and schema did not change.
- Local SQLite performance test: 30,000 rows / 3,000 nearby, 4 queries,
  30.9 ms endpoint time. PostgreSQL CI run `47015864778`: 30,000 rows / 3,000
  nearby, `listing_city_geo_idx` used, 3,000 candidate rows in 1.26 ms for the
  index scan and 56.9 ms for the complete request across 4 queries. The test
  also asserts that the candidate box yields the expected 3,000 rows.
- CI initially exposed a SQLite concurrency failure in the invite test. The
  failing request also writes the shared authentication throttle bucket, and
  successful registration updates login/session state. Centralized bounded
  retries for SQLite `SQLITE_LOCKED` now cover those short database writes as
  well as the atomic invite transaction. Ten consecutive local concurrency
  runs passed. The full SQLite API suite passed: 392 tests, 13 skipped; Ruff,
  Django checks and migration drift checks passed. CI run `47015864778` passed
  API Python 3.12/3.14, PostgreSQL 16 (tests and all performance suites), and
  web/design checks. Neutrality still needs `LIMEN_DENYLIST`; Flutter remains
  paused and its analysis job failed.
- Commits `0a5565f` and `80f0528` are on the `merkado` review branch; `origin`
  was not changed. Deployed `accounts/api.py`, `accounts/throttling.py` and
  `listings/search.py` to CT108. Previous versions are backed up under
  `/srv/limen/backups/20261203T020017Z-sqlite-auth-locks-and-spatial-plan/`.
  Deployed hashes match the tested clone; `limen-api` is active, and local and
  public `/api/server` smoke checks returned HTTP 200. No migration, staging
  database write, or web asset changed.
- The next hardening item is the still-empty `LIMEN_TRUSTED_PROXY_CIDRS` in
  staging. The API trusts forwarded addresses only when every proxy hop is
  configured. CT108's Apache forwards to Gunicorn over loopback; the edge CT100
  address is not verifiable from CT108's current vhost configuration. Do not
  alter this security-sensitive trust setting until the owner confirms CT100's
  address and authorizes the exact CIDRs. Independent backend work can continue.

### 121. Measure textual refinement at 30,000 listings

- Extended the same synthetic city fixture to time the actual Explorer text
  refinement and print its PostgreSQL plan. This adds no runtime behavior or
  schema change.
- Local SQLite measured 132.1 ms for 30,000 rows / 3,000 matches, 5 queries.
  PostgreSQL CI run `47016573084` measured 300.7 ms and 5 queries. Its plan
  reads 30,000 candidates via `listing_kind_feed_idx`, checks text across
  listing, category, tags and owner fields, and filters out 27,000 rows; the
  plan records 222,844 shared-buffer hits. The returned page remains bounded
  to 24 records. The 30k synthetic query is subsecond; future larger catalogs
  may justify a portable search projection or optional PostgreSQL trigram
  indexes, but that tradeoff is not needed for the current staging scale.
- CI passed API Python 3.12/3.14, PostgreSQL 16 and web/design checks. The
  known neutrality and paused Flutter jobs remain failed for their documented
  prerequisites. Commit `04f99b8` is on the `merkado` review branch; no
  staging deploy was needed because this increment changes only the performance
  test. The working tree has no uncommitted product change.
- The owner confirmation for the staging trusted-proxy CIDRs is still pending;
  no sensitive proxy configuration has been changed.

### 122. Handle concurrent registrations with the same email

- The email uniqueness check ran before the atomic invite claim. Two different
  invitations could therefore both pass the check and race to create the same
  normalized address; the losing database insert previously surfaced as an
  integrity error.
- Registration now catches that uniqueness race after the transaction rolls
  back, confirms that the email exists, and returns the existing `email_taken`
  error. The losing invite remains pending. Added a concurrency test that
  synchronizes both requests after their pre-check and verifies one account,
  one used invite and one still-pending invite. The test passed five repeated
  local runs.
- Full local SQLite API suite: 393 passed, 13 skipped; Ruff, Django checks and
  migration drift checks passed. CI run `47017592094` passed SQLite/Python
  3.12/3.14, PostgreSQL 16 and web/design. The documented Neutrality and paused
  Flutter jobs remain failed. Commit `fd3432d` is on the `merkado` review
  branch; `origin` was not changed.
- Deployed only `accounts/api.py` to CT108. Previous file backup:
  `/srv/limen/backups/20261203T021237Z-duplicate-email-registration/accounts/api.py`.
  The deployed SHA-256 matches the tested clone; `limen-api` is active and
  local Apache plus public `/api/server` returned HTTP 200. No migration,
  staging data, web asset or proxy configuration changed.
- Trusted proxy CIDR confirmation remains pending; no security-sensitive
  configuration was changed.

### 123. Enforce member invite quotas under concurrent requests

- Member invite creation now places the member-row lock, rolling-30-day count
  and invite insert in one transaction that retries SQLite `SQLITE_LOCKED`
  collisions. Parallel requests can no longer exceed the configured quota or
  fail with a transient database error on SQLite. PostgreSQL continues to
  serialize requests through `select_for_update`.
- Added a cross-database concurrency test with a quota of one. It verifies one
  HTTP 201, one HTTP 429 with `Retry-After`, and exactly one stored invite. The
  test passed five repeated local runs. The complete SQLite API suite passed:
  394 tests, 13 skipped. Ruff, Django system checks and migration drift checks
  passed. CI run `47018380718` passed Python 3.12/3.14, PostgreSQL 16 and
  web/design. The known Neutrality and paused Flutter jobs remain failed.
- Commit `e5d4a60` is on the `merkado` review branch; `origin` was not changed.
  Deployed only `accounts/api.py` to CT108 after backing up the previous file
  at `/srv/limen/backups/20261203T021832Z-member-invite-quota-lock/accounts/api.py`.
  The deployed hash matches the tested clone, `limen-api` is active, and local
  Apache plus public `/api/server` returned HTTP 200. No migration, staging
  data or proxy setting changed.
- Trusted proxy CIDR confirmation is still pending.

### 124. Enforce mobile-token quotas under concurrent sign-ins

- `/auth/token` previously used `select_for_update` inside a request-wide
  transaction. SQLite ignores that row lock, allowing simultaneous sign-ins
  to race past the active-token cap. Token issuance now uses a retryable
  transaction around the member lock, active-token count and insert. A losing
  request sees the newly created token and receives the existing HTTP 429
  response.
- Repeated concurrency runs also exposed SQLite table-lock collisions while
  reading or clearing the shared login throttle after successful authentication.
  Those short lock collisions now use the same bounded retry helper; unrelated
  database errors continue to surface.
- Added a synchronized concurrency test with a quota of one: two valid
  simultaneous sign-ins produce exactly one HTTP 200, one HTTP 429 and one
  stored token. It passed ten consecutive runs. The full SQLite API suite
  passed 395 tests, with 13 skipped; Django system checks and migration drift
  checks passed. `git diff --check` passed. Ruff and CI have not yet been run.
- Ruff was not installed in the local service environment. CI run `47019674103`
  passed API Python 3.12/3.14, PostgreSQL 16 and web/design; the known
  Neutrality and paused Flutter jobs failed for their documented prerequisites.
  Commit `e274a97` is on the `merkado` review branch; `origin` was not changed.
- Deployed `accounts/api.py` and `accounts/throttling.py` to CT108 after backing
  up the previous versions under
  `/srv/limen/backups/20261203T023000Z-mobile-token-concurrency/`. Deployed
  hashes match the tested clone, `limen-api` restarted successfully, and both
  local Apache (with the Merkado host) and public `/api/server` smoke checks
  returned HTTP 200. No migration, staging data or proxy setting changed.
- Trusted-proxy CIDR confirmation remains pending.

### 125. Use category indexes in public listing filters

- PostgreSQL query plans for the existing category filter showed an outer
  listing index scan followed by 30,000 assignment lookups and a distinct
  sort. In the same 30,000-row fixture, the plan took 49.5 ms and touched
  90,845 shared buffers. A category-assignment ID subquery used the category
  index instead and took 4.6 ms in the comparison run.
- Applied that query shape to the legacy feed, paginated Explorer search and
  map-density endpoints. It still supports old primary-category-only rows and
  avoids duplicate results for listings with secondary categories. No schema
  migration or API contract changed. A regression test checks primary and
  secondary matches in all three endpoints.
- The final PostgreSQL plan returned 3,000 of 30,000 fixture rows in 8.7 ms;
  the complete filtered API request measured 34.9 ms in CI, compared with
  158.6 ms before the change in a preceding comparable run. The plan still
  scans the city/kind feed rows, so these synthetic measurements do not prove
  performance for larger or real staging catalogs. The local SQLite benchmark
  passed; the complete suite passed 396 tests (13 skipped), and migration
  drift checks passed. CI run `47022735690` passed API Python 3.12/3.14,
  PostgreSQL 16 and web/design; the known Neutrality and paused Flutter jobs
  remain failed.
- Commit `e620191` is on the `merkado` review branch; `origin` was not changed.
  Deployed `listings/api.py` and `listings/search.py` to CT108 after backing up
  the previous versions under
  `/srv/limen/backups/20261203T025200Z-category-index-search/`. Deployed hashes
  match the tested clone. `limen-api` restarted, and local Apache plus public
  `/api/server` and category-filtered search returned HTTP 200. No migration,
  staging data or proxy setting changed.
- Trusted-proxy CIDR confirmation remains pending.

### 126. Measure text search against the live staging catalog

- After measuring the 30,000-listing PostgreSQL fixture, ran 3 read-only
  searches each for five terms derived from the first 100 public staging titles.
  Terms matched 390–988 listings. Median endpoint time was 19.6–21.4 ms through
  CT108's local Apache and 27.9–29.0 ms through the public proxy CT100. The
  requests returned real staging counts and did not modify data.
- This confirms the current text-search scan is not a staging bottleneck at the
  catalog's present size. PostgreSQL's synthetic 30,000-row plan still filters
  candidates from the city/kind feed, so monitor growth and re-measure before
  changing substring semantics or adding an index/extension. No application
  code, database or service was changed for this diagnostic.
- The working tree was clean before measurement; the latest code remains
  commit `e620191` and staging is running its tested version. The trusted-proxy
  CIDR confirmation remains pending.

### 127. Page the Oportunidades inbox in the web client

- Connected the existing offset/limit API pages to the **Oportunidades →
  Bandeja** view. It now loads further need and offer notices on demand, merges
  them in descending chronological order and deduplicates by notice type and
  ID. Reading a notice updates that row locally rather than refetching the
  first page and discarding already loaded results.
- The current API limits each source page to 100. The client requests another
  page only after the member selects **Cargar más**; a full page exposes the
  next offset, while a shorter page ends that source. Existing API page tests
  pass, including 105 notices per source across three offset requests. Web
  TypeScript/Vite build and ESLint passed. No API, database, or migration
  changes.
- Deployed the root-based build to CT108's Apache webroot after saving
  `/srv/limen/backups/20261203T030433Z-opportunities-pagination-web/www-before.tgz`.
  No service restart was required. Local/public `/` and public `/opportunities`
  returned HTTP 200. Apache's configured DB-backed favicon substitution makes
  the served HTML differ from disk only at the favicon link; after normalizing
  that substitution, the public HTML hash matches the webroot, and the public
  JavaScript bundle hash matches the deployed bundle. The bundle contains the
  new load-more label. No database or service state changed.
- Push CI run `47025484953` passed web typecheck, build, generated-token check,
  UI tests and lint; API tests, lint, format and Django checks passed on Python
  3.12, Python 3.14 and PostgreSQL 16. Neutrality failed because the repository
  variable `LIMEN_DENYLIST` is empty; Flutter analysis failed, with its tests
  skipped, and Flutter remains paused by owner request.
- The feature is ready for owner review at
  `https://merkado.datalab.ar/opportunities` → **Bandeja**. Trusted-proxy CIDR
  confirmation remains pending.

### 128. Extend the message inbox scale benchmark

- Extended the opt-in message-inbox benchmark to measure 3,000 and 30,000
  barter transactions with the same page size of 50. On the local in-memory
  SQLite test database, both runs used 6 SQL queries: 24.4 ms at 3,000 and
  108.5 ms at 30,000. These times cover the endpoint request after fixture
  creation; they are not staging latency.
- The first PostgreSQL CI attempt (`47026433412`) reached the 10-minute job
  timeout while preparing the benchmark fixture and emitted no inbox timing.
  Its setup included an unnecessary 30,000-row timestamp `bulk_update`; removed
  it because timestamps are not part of the benchmark assertions. The local
  SQLite rerun passed both sizes in 5.8 seconds total (24.2 ms at 3,000 and
  107.1 ms at 30,000, six queries each). The PostgreSQL rerun `47028073239`
  passed both sizes in 8.1 seconds total (24.5 ms and 81.3 ms respectively,
  six queries each). Python 3.12/3.14 and web CI also passed; the unrelated
  Neutrality and paused Flutter jobs failed for their documented conditions.
  No application behavior, API contract, staging files, or staging data
  changed.

### 129. Verify the scope of direct offer circulation

- Code inspection confirms that publishing a listing matches open needs and
  active `MarketInterest` records. Offer-interest matching requires the
  recipient's `receive_offers` opt-in and checks type, exchange mode, category,
  tags, city and optional radius; notices share the existing private inbox and
  rolling daily delivery cap. Blocked member pairs are excluded. Declared
  capacities make members eligible to receive compatible need notices even
  without an active listing; they are not treated as interest in receiving
  that same type of offer.
- This implements opt-in subscription delivery, not broad direct circulation
  to community members who have not saved a matching interest. The product
  vision already records that gap. Expanding recipients would change who gets
  unsolicited notices, so the targeting/consent rule needs product definition;
  no fan-out behavior was changed in this audit.
- Ran the full local SQLite `OpportunityMatchingTests` class: 44 tests passed.
  This includes the existing direct-offer opt-in/deduplication and recipient
  preference behavior. It does not verify a broader broadcast, which remains
  unimplemented.

### 130. Cover radius searches across the antimeridian

- Added an API regression case for a search centered at longitude `-179.9999`
  matching a public listing cell just across the `+180/-180` boundary, while
  excluding a farther cell. This checks the existing longitude-wrap candidate
  query and the same approximate coordinates used for public distance checks.
- The clone environment has no Django installation, so the focused local test
  could not run here (`ModuleNotFoundError: django`). Python compilation,
  `git diff --check`, and a dependency-free calculation of the fixture's
  public-cell distances passed. CI run `47030016899` then passed the complete
  API tests, lint, formatting and migration checks on Python 3.12, Python 3.14
  and PostgreSQL 16, including this regression case; web/design checks also
  passed. Neutrality failed on the missing `LIMEN_DENYLIST` repository
  variable, and Flutter analysis failed on existing findings while Flutter
  work remains paused. No runtime code, staging, database or deployment
  changed.

### 131. Investigate inconsistent inbox benchmark timings

- Reviewing the PostgreSQL measurements in CI run `47030016899` found a
  discrepancy: the 50-contact page over 30,000 barter transactions measured
  101.5 ms, while the same page over 3,000 transactions measured 4,120.6 ms;
  both reported six SQL queries. Earlier runs were 24.5 ms at 3,000 and
  81.3 ms at 30,000. These synthetic timings are inconsistent and do not
  establish a staging issue, but should not be presented as a reliable scaling
  baseline without investigation.
- Extended the opt-in PostgreSQL benchmark to print `EXPLAIN ANALYZE` and
  buffer details for the bounded barter aggregation query, so a repeat run can
  show whether query planning or database noise explains the outlier. CI run
  `47031094369` measured 23.7 ms at 3,000 transactions (query execution 5.95
  ms) and 67.2 ms at 30,000 (query execution 49.1 ms); both endpoint calls used
  six SQL queries. The 4.1 s reading did not repeat and is consistent with
  runner noise. Both plans used sequential scans of the benchmark's full
  message and event tables, which contain only relevant transactions in this
  fixture. The measurement does not justify a new index for more selective,
  real-world data; revisit with representative staging volume and distribution.
- The PostgreSQL test job and benchmarks passed in run `47031094369`, including
  the diagnostic plan above. That run's API Python jobs stopped at Ruff
  formatting before running tests. After matching Ruff's required layout, CI
  run `47031977450` passed the API tests, lint, format and system/migration
  checks on Python 3.12, Python 3.14 and PostgreSQL 16; web/design checks also
  passed. The overall run remains red on the known Neutrality configuration
  and paused Flutter analysis jobs. No production code, staging files, data or
  services changed. Django is unavailable in the clone.

### 132. Measure heatmap aggregation at 30,000 listings

- Extended the existing 30,000-listing opt-in PostgreSQL/SQLite search fixture
  to call the public density endpoint, assert that all 30,000 published rows
  are represented in the returned privacy cells, and record elapsed time,
  query count and cell count. This measures the current Python-side aggregation
  before deciding whether database-side grouping is warranted.
- This changes only the performance test and does not modify the API, database,
  staging experience or deployment. CI run `47033008078` passed the expanded
  Python 3.12/3.14 and PostgreSQL 16 suites. PostgreSQL aggregated 30,000
  listings into 74 cells with one query in 105.1 ms. The same endpoint was
  measured read-only through public staging five times: it represented all
  3,000 records in 616 cells and returned in 22.5–56.4 ms (23.0 ms median).
  This public measurement includes network/proxy time. The current work shows
  no need for a database-side aggregation change at these catalog sizes.

### 133. Reduce the message thread's right-side scrollbar gutter

- Changed only the thread scroll container's right padding from 8 px to 0 px,
  bringing right-aligned message bubbles closer to the scrollbar. Bubble
  interiors remain at `px-3 py-2`.
- Web production build (TypeScript + Vite) and ESLint pass. This UI change is
  deployed for review at `/messages`. The first local build used Vite's default
  `/demo/` base, so asset-path verification caught it before the deployment was
  considered complete; rebuilding with `VITE_BASE=/` produced root-based assets.
  The public page returned HTTP 200, and its JavaScript and CSS asset hashes
  match the staging webroot. Apache's local `/messages` route also returned
  HTTP 200. Backup: `/srv/limen/backups/20261203T044255Z-messages-scroll-gutter/`.
  No service restart or database change was needed. The concurrent
  invite-registration test's isolated CI rerun passed, and the same test passed
  again in full CI run `47033008078`.

### 134. Retry transient SQLite locks during invite lookup

- CI run `47032854456` had one Python 3.12 failure in the concurrent
  single-invite registration test: the test received an HTML error response
  instead of JSON. Its targeted rerun passed, as did the same test in run
  `47033008078`; the original response did not expose the underlying server
  exception, so a SQLite lock was not proven as the root cause.
- Code review found the initial invite-token query was outside the existing
  SQLite shared-cache retry helper, even though concurrent redemption can write
  the same invite. Wrapped that read in the bounded retry and added a regression
  test injecting `SQLITE_LOCKED_SHAREDCACHE` on the first query attempt. CI run
  `47038235734` passed API suites on Python 3.12, Python 3.14 and PostgreSQL 16,
  including this test; web/design checks also passed. The overall run remains
  red only on the missing `LIMEN_DENYLIST` configuration and paused Flutter
  analysis findings.
- Deployed only `accounts/api.py` to CT108 after backing up the previous file at
  `/srv/limen/backups/20261203T-invite-lookup-lock-retry/api.py-before` and
  confirmed the deployed file hash matches the tested clone. `limen-api`
  restarted and is active. Local Apache and public `/api/server` returned HTTP
  200. No migration, data or web asset changed.

### 135. Package the authentication-throttle cleanup schedule

- Added optional systemd oneshot and daily timer templates for the existing
  `cleanup_auth_throttles` command. The timer has a randomized 30-minute delay
  and catches up after downtime. Documented installation and verification in
  `docs/DEPLOYMENT.md`.
- This is a reusable deployment template only. It is not installed or enabled
  on CT108; staging configuration remains unchanged pending explicit operator
  approval. `systemd-analyze verify` passed for both unit files. No application
  code or data changed.

### 136. Retry transient SQLite locks on registration email reads

- The previous concurrent-registration failure returned HTML before the retry
  was extended to the email uniqueness precheck and the post-collision lookup.
  Wrapped both email reads in the existing bounded SQLite retry, added a test
  injecting `SQLITE_LOCKED_SHAREDCACHE` on the first email query, and improved
  concurrent registration test diagnostics to include a short response-body
  excerpt when the server does not return JSON. Python compilation and
  `git diff --check` passed. CI run `47039750504` passed API tests on Python
  3.12, Python 3.14 and PostgreSQL 16, plus web/design checks. A repeated local
  stress run then reproduced the HTML 400 despite those passing checks. The
  response trace showed `SessionInterrupted`: Django's database session save
  had hit a SQLite table lock while the concurrent losing registration was
  recording its rejected attempt. This established that retrying invite/email
  reads alone did not fix the race.

### 137. Retry transient SQLite locks during session persistence

- Replaced Django's session middleware with a small subclass that preserves
  normal behavior and retries session writes only when an `OperationalError`
  or wrapped `UpdateError` contains a SQLite `SQLITE_LOCKED` cause. Unrelated
  database errors and genuine missing sessions still fail normally. Added a
  regression test for Django's wrapped error and retained the
  concurrent-registration integration test.
- All 111 account tests passed against a fresh in-memory SQLite database. The
  concurrent single-invite registration test then passed 20 consecutive
  isolated runs. `compileall` and `git diff --check` also pass. This middleware
  change passed CI run `47042073852`: API lint, format, system/migration checks
  and tests passed on Python 3.12 and 3.14; the PostgreSQL 16 API suite and
  benchmarks passed; web/design checks passed. CI remains red only on the
  existing Neutrality configuration and paused Flutter analysis jobs.
- Deployed `accounts/api.py`, `accounts/middleware.py` and
  `config/settings.py` to CT108 after backing up the previous API and settings
  files in `/srv/limen/backups/20261203T-session-lock-retry/`. The service is
  active; local Gunicorn and public `https://merkado.datalab.ar/api/server`
  both returned HTTP 200, and deployed hashes match this commit. No migration,
  staging database write or frontend change was needed.

### 138. Reconcile pending offer notices when listings change

- A publisher edit could leave a queued offer notice for a recipient whose
  saved category, tags, city or radius no longer matched. Moving a listing did
  not create notices for members interested at its new location, and paused or
  moderated listings could retain queued notices.
- Listing match synchronization now removes only undelivered notices whose
  recipient no longer has a current, opted-in matching interest. Delivered
  notices remain as history, duplicate matching interests still create one
  notice, and new matching recipients are notified. Location changes now
  re-run offer/need matching; pause, resume and moderation hide/restore also
  synchronize notices. New listing creation retains its bounded query path.
- The 45 `OpportunityMatchingTests` pass, including moving a listing,
  preserving delivered history, re-notifying the new area, and pause/resume.
  All 31 `ReadListingTests` and `ListingReportTests` also pass. CI and staging
  run `47044439511` passed API lint, format, checks, migrations and tests on
  Python 3.12/3.14 and PostgreSQL 16, including PostgreSQL scale fixtures; the
  web/design checks passed. The overall run remains red on the existing
  Neutrality and paused Flutter jobs.
- Deployed `listings/api.py` and `listings/matching.py` to CT108 after backing
  up both prior files in `/srv/limen/backups/20261203T-offer-notice-reconcile/`.
  `limen-api` is active, deployed hashes match the clone, and local/public
  `/api/server` both returned HTTP 200. No migration or frontend change was
  needed.

### 139. Circulate new offers to opted-in members in their saved areas

- Added a separate, off-by-default opt-in for new community offers, with a
  member-configurable 1, 2, 5, 10, 20 or 50 km radius. Matching uses each
  member's private saved map center for the listing's city and compares it to
  the listing's public approximate point. No saved interest is required; no
  member center is returned to another user. Members without a saved center in
  a listing's city are not included.
- Community offers match every configured category inside that radius. They
  respect member blocks and share the existing rolling daily notice limit.
  Opportunity notices now track saved-interest and community matching sources
  separately, so disabling one source preserves an undelivered notice if the
  other source still qualifies. Existing delivered notices remain history.
  Changing an audience radius or saved map center re-evaluates that member's
  still-pending notices without replaying older offers to the new area; enabling
  the opt-in does not send historical offers.
- The web **Oportunidades** page exposes the opt-in and radius and labels these
  notices in the inbox. API tests cover radius inclusion/exclusion, delivery
  without saved interests, deduplication, source-preserving opt-out and API
  inbox serialization; a migration test verifies existing delivered notices
  remain interest matches. The full API suite passed against an in-memory
  SQLite test database: 406 passed, 14 skipped; Django's system checks also
  passed. Python compilation and `git diff --check` pass. CI run `47050137127`
  passed API lint, Ruff format, system checks, migrations and tests on Python
  3.12/3.14 and PostgreSQL 16; the PostgreSQL search, matching and message
  inbox benchmarks all passed. Web typecheck, lint, UI tests and the
  root-based production build passed; the known large MapLibre chunk warning
  remains. The workflow is red only on Neutrality, because the fork has no
  `LIMEN_DENYLIST` repository variable, and Flutter analysis. The Flutter
  findings are pre-existing: the failing generated-client lines and category
  badge files are unchanged from the parent of this increment. Flutter
  feature work remains paused; this increment only synchronized its generated
  API contract.
- Added an opt-in performance fixture for 3,000 opted-in saved map origins and
  measured the full offer fan-out, including creation of 3,000 notices. CI run
  `47051188884` passed Python 3.12/3.14, PostgreSQL 16, and web/design checks.
  The benchmark measured SQLite at 235.9 ms / 32 SQL queries and PostgreSQL at
  283.0 ms / 8 queries. PostgreSQL's candidate plan used the existing city
  index and indexed preference/block lookups; candidate selection itself took
  about 13 ms. This does not justify adding a new index. At the time of the
  read-only staging check there was one saved map center and no listing offer
  notices, too little live volume to infer production-scale behavior. The
  benchmark is test-only and was not deployed.
- Added a privacy regression test where the recipient's saved center is
  deliberately distinct from the listing. The `/api/market/offers` response
  contains only the listing's rounded public cell and no saved-origin field.
  The focused SQLite test passed; CI run `47051910839` passed API tests on
  Python 3.12/3.14 and PostgreSQL 16, plus all three PostgreSQL benchmarks and
  web/design checks. Overall CI remains red only on the missing
  `LIMEN_DENYLIST` variable and the pre-existing paused Flutter analysis.
- Extended the daily-delivery-cap test to include a community-only offer. With
  a cap of one notice per day, reading both opportunity inbox endpoints leaves
  that offer pending after the need notice consumes the shared slot. The
  focused SQLite test passed; CI run `47052622822` passed API tests on Python
  3.12/3.14 and PostgreSQL 16, the PostgreSQL scale benchmarks and web/design
  checks. The overall run remains red on the same Neutrality and paused
  Flutter findings. This is test-only coverage; staging was not changed.
- Deployed to CT108 after backing up the database, prior API files and webroot
  at `/srv/limen/backups/20261203T0622Z-community-offers/`. Migration
  `listings.0030_opportunitynotice_is_community_offer_and_more` is applied and
  `limen-api` is active. Deployed API and `index.html` hashes match the clone.
  Local Apache and public staging returned HTTP 200 for `/`, `/opportunities`,
  `/api/server`, and the new JavaScript and CSS assets. Public OpenAPI contains
  both community-offer preference fields. Review at
  `https://merkado.datalab.ar/opportunities` after signing in; the setting is
  opt-in and defaults off, so it sends no community offers until enabled.

### 140. Verify staging TLS behavior at the reverse-proxy edge

- Ran `manage.py check --deploy` against CT108's effective settings. Django
  reports W008 (`SECURE_SSL_REDIRECT` off), W005 (`SECURE_HSTS_INCLUDE_SUBDOMAINS`
  false) and W021 (`SECURE_HSTS_PRELOAD` false). The app is configured to trust
  `X-Forwarded-Proto: https`, secure session and CSRF cookies are enabled, and
  HSTS is one year.
- Read-only public checks confirmed HTTP returns 301 to the HTTPS hostname and
  HTTPS returns 200 with `Strict-Transport-Security: max-age=31536000`. This
  confirms W008 is handled by CT100's edge redirect. HSTS subdomain inclusion
  and preload remain off because they extend policy to other hostnames and
  browser preload lists; no domain-wide decision was made. The warnings were
  not silenced and no Django setting changed.
- The public static app initially lacked `X-Content-Type-Options` and
  `X-Frame-Options`. Added `nosniff` and `DENY` to the CT108 Apache origin
  vhost, backing up the previous file at
  `/srv/limen/backups/20261203T0658Z-security-headers/`. `apache2ctl -t` passed
  and Apache reloaded successfully. Local and public HTML, API and JavaScript
  responses returned HTTP 200 with exactly one copy of each header; public
  responses retain the expected HSTS value. No app code or database changed.

### 141. Dependency audit and Django security update

- Read the committed manifests and locks. The API lock resolves Django 5.2.20,
  django-ninja 1.6.2, Pillow 13.0.0, Gunicorn 26.2.0 and Psycopg 3.3.9. The web
  lock resolves React/React DOM 19.2.7, Vite 8.4.0, MapLibre 6.20.0 and React
  Router 7.18.7. No `react-server-dom-*` package is present in `package-lock`.
- `npm audit --json` completed against the committed web lock: 627 dependency
  entries and zero reported vulnerabilities. `uv audit --locked` completed
  against OSV: no known vulnerabilities or adverse project statuses in the 20
  resolved Python packages. These results reflect advisory data at audit time.
- The official Django 5.2.20 release notes (2026-12-02) report security fixes
  after 5.2.19. Updated only Django in `uv.lock` to 5.2.20; all other resolved
  packages stayed fixed. The lock was regenerated with uv 0.13.12.
- Verification on Python 3.14: `uv sync --locked`, 407 API tests (15 skipped),
  Django system checks, migration consistency, Ruff lint and format checks all
  passed. Staging uses Python 3.13.5; Django system checks and migration
  consistency also passed there with the service's effective environment.
- Before deployment, backed up SQLite using its online backup API to
  `/srv/limen/backups/20261203T0714Z-django-5.2.20/db.sqlite3`; the 64,069,632
  byte copy passed `PRAGMA integrity_check` (`ok`). Copied the updated lock to
  `/srv/limen/app/uv.lock` and updated only Django in `/srv/limen/venv` from
  5.2.19 to 5.2.20. Gunicorn restarted and both `limen-api` and Apache are
  active. No migration or application data change was made.
- Local vhost and public GET smoke checks returned HTTP 200 for `/`,
  `/api/server` and `/api/market/categories`. The staging Python reports Django
  5.2.20. Source comparison found only an irrelevant Ruff-formatting difference
  in the deployed upload-limit middleware; the deployed manifest and every
  locked package other than Django matched the clone before this update.
- Fork CI run 84 (`47056921244`) completed. API tests, lint, format, checks and
  migrations passed on Python 3.12/3.14 and PostgreSQL 16; PostgreSQL search,
  opportunity and inbox benchmarks passed; web typecheck, build, UI tests and
  lint passed. The overall workflow remains red on Neutrality's deployment-name
  gate and Flutter analysis; no Flutter files changed in this increment.
- Targeted primary-source checks found the listed Pillow 13.0.0 release is the
  patched version for advisories affecting releases through 12.3.0. The listed
  Vite 8.4.0 does not fall in the published affected ranges for
  GHSA-p4f5-76q4-ffq7 (through 8.3.6); that advisory also requires an exposed
  Vite development server. The React Server Components advisories do not match
  the locked graph because no React Server Components package is present. These
  targeted checks do not substitute for a complete lockfile audit.
- Sources: [Django 5.2.20 security release](https://docs.djangoproject.com/en/5.2/releases/5.2.20/),
  [Pillow advisory GHSA-mrfp-p49p-3hf2](https://github.com/python-pillow/Pillow/security/advisories/GHSA-mrfp-p49p-3hf2),
  [Vite advisory GHSA-p4f5-76q4-ffq7](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7),
  and [React Server Components advisory GHSA-xqc2-xf4c-x3h3](https://github.com/react/react/security/advisories/GHSA-xqc2-xf4c-x3h3).
- Next: continue the product goal after the owner reviews the deployed
  Oportunidades setting. Repeat dependency audits during routine package
  updates.

### 142. Reconfirm staging address-throttle proxy chain (operator approval pending)

- Read the effective `LIMEN_TRUSTED_PROXY_CIDRS` from the systemd environment
  without printing other environment variables; it is unset. Gunicorn's
  `REMOTE_ADDR` peer is local Apache at `127.0.0.1`, which proxies the site to
  Gunicorn. With the list unset, the authentication address limiter therefore
  groups external visitors under the loopback address.
- The deployed `client_address()` logic passed a direct staging check for the
  intended synthetic two-hop chain (visitor, `192.168.0.100`, `127.0.0.1`) when
  both proxy addresses were marked trusted. The full clone suite also covers
  this case. CT108's Apache vhost confirms the local loopback hop; it does not
  independently verify the address of CT100 or the edge's current XFF behavior.
- No protected setting was changed. The goal instructions prohibit changing
  sensitive configuration without authorization, and the prior hardening
  record explicitly awaits the operator's confirmation of CT100's address.
  Proposed value after confirmation: `127.0.0.1/32,192.168.0.100/32`, followed
  by a service restart and a request-path verification.

### 143. Cover third-party attempts to clear barter-event badges

- Authorization review found that barter event read acknowledgements already
  filter by transaction participant, but the existing regression test only
  covered a third party trying to acknowledge a barter message. Extended the
  inbox test so a third party cannot acknowledge a participant's barter event
  or reduce that participant's unread badge.
- The focused test passed on Python 3.14; Ruff lint and format checks passed.
  Fork CI run 87 (`47058155714`) passed API tests on Python 3.12/3.14 and
  PostgreSQL 16, all PostgreSQL search/matching/inbox benchmarks, and web build,
  UI tests and lint. The full workflow remains red on the known Neutrality and
  paused Flutter jobs. This is test-only coverage and requires no staging
  deployment.
- No authorization flaw was found in the audited message, barter or opportunity
  read and write endpoints. The code already limits records to their sender,
  recipient or transaction participant; this increment protects that contract
  against regression.

### 144. Audit catalogue result caps

- The public catalogue search supports server pagination up to 200 items per
  request; legacy feed, favorites and member-listing endpoints remain bounded
  and page through separate interfaces. These caps are deliberate response
  limits, not total-catalogue limits.
- Found one real exception: `GET /api/market/sellers/{seller}` returns only the
  first 50 active public listings and has no pagination fields. A read-only
  aggregate of staging found four sellers with public listings; the largest
  had 753, while that profile endpoint returned 50. This hides 703 listings on
  that seller profile even though search can find them.
- Checked other member-owned collections in the same read-only aggregate:
  staging maxima are one need, one capacity and one barter transaction per
  requester/owner pair; no interests exist. Their 100-item response caps are
  not reached by current staging data, but these endpoints do not yet expose
  pagination. Re-evaluate as those collections grow.
- Implemented a bounded page endpoint for seller listings and changed the web
  profile to load 24 items at a time, with an explicit continuation button.
  The existing seller profile response remains compatible; callers can omit
  its legacy 50-item preview while requesting the paginated route.
- Added API coverage for a 56-listing seller, stable page coverage, hidden
  listings and profile-preview omission. The focused tests passed on the
  staging Python 3.13 virtualenv. Web typecheck and lint passed. Deployment and
  public smoke checks are recorded in the next increment below.

### 146. Paginate public seller profiles

- Added `GET /api/market/sellers/{seller}/listings` with bounded offset pages,
  an accurate total, stable newest-first ordering and a `next_offset`. Public
  listing visibility and approximate-location serialization continue through
  the shared queryset and serializer.
- Kept the old seller profile response unchanged by default for compatibility;
  `include_listings=false` avoids fetching its legacy preview for the web UI.
  The profile now fetches the identity and first 24 listings separately and
  offers “Cargar más” until the API reports the final page.
- Added a regression test that traverses 56 listings across three pages with no
  duplicates and excludes an unpublished listing. The focused API tests passed
  on CT108's staging virtualenv. The full API suite passed (409 tests, 15
  skipped), as did Django system and migration checks. Web typecheck, lint and
  production build passed. The local clone has no `uv` or Ruff installed, so
  those tools were unavailable locally.
- Regenerated `apps/flutter/openapi.json` and its Dart API client from Django's
  schema; no Flutter feature work was added. The server schema now describes
  the new seller-listings endpoint and the optional preview switch.
- Deployed on CT108 without a database migration or data write: copied the API
  module, published the production web build and restarted `limen-api`.
  `limen-api` and `apache2` are active. Local-vhost smoke checks returned the
  new frontend build and a paginated response for seller 5 (2 of 747, with
  `next_offset=2`); the same seller API request returned HTTP 200 over the
  public staging HTTPS URL. The owner can inspect seller profiles at
  `https://merkado.datalab.ar` and use “Cargar más” to continue beyond the
  first 24 cards.
- Fork CI run 94 (`47061354687`) passed API lint, format, Django checks and
  tests on Python 3.12 and 3.14; PostgreSQL 16 tests and all three benchmark
  suites; and web typecheck, production build, design-system tests and lint.
  The workflow conclusion is red only on the repository's unset
  `LIMEN_DENYLIST` variable and Flutter analysis. The Flutter diagnostics match
  the existing failures from run 91; Flutter work remains paused as requested.

### 145. Verify private need coordinates in opportunity serialization

- Reviewed listing, need, capacity, interest, saved-map-origin and opportunity
  serializers. Public listing, density, need-notice and offer-notice responses
  use approximate public coordinates. Saved map origins and exact need,
  capacity and interest coordinates are returned only through authenticated
  member-owned endpoints; message payloads contain no location fields.
- Strengthened the need-notice privacy regression test: it now checks both
  coordinates against the shared approximation function and asserts that the
  recipient response contains no saved-origin field. This closes a coverage gap;
  the inspected runtime behavior was already correct.
- The focused SQLite test passed, and Ruff lint and format checks passed.
  No runtime code or staging data changed.

### 147. Reduce peak memory while processing listing photos

- Image uploads were resized only after alpha channels had been expanded and
  flattened. At the accepted 50-million-pixel ceiling, those full-resolution
  RGBA and RGB copies can add hundreds of megabytes per concurrent upload,
  even though the stored result is at most 1600 pixels on its longest side.
- Reordered processing to resize first and flatten alpha afterward. Palette
  images are converted to RGBA before resizing so their transparency and
  resampling quality are preserved; JPEG decoder draft scaling is available
  before full decode, and EXIF orientation is applied after reduction so the
  stored output remains correctly oriented and metadata-stripped.
- Expanded PNG alpha and EXIF-orientation tests to exercise resize-before-copy.
  The API suite passed (410 tests, 15 skipped); Django system and
  migration checks pass. No schema migration or data change is required.
- Deployed the API image processor to CT108 and restarted `limen-api`;
  `limen-api` and Apache report active. The public image endpoint returned
  HTTP 200 with `image/jpeg`, a valid JPEG signature, its sandbox CSP and
  `nosniff`. The deployed processor matches the clone. No database backup was
  needed because no migration or data edit occurred.
- Fork CI run 96 (`47063340542`) passed Ruff lint/format, Django checks and
  API tests on Python 3.12/3.14, PostgreSQL 16 tests and all three benchmark
  suites, plus web typecheck, build, UI tests and lint. The workflow conclusion
  remains red on the unset `LIMEN_DENYLIST` and the previously failing,
  owner-paused Flutter analysis.
- Repeated a process-isolated comparison using the parent revision's actual
  processor and the deployed processor against generated transparent PNGs
  (6000×4000 pixels). Peak RSS was 421,076 KiB before and 242,392 KiB after
  for RGBA input (42% lower); for palette PNG it was 280,208 KiB before and
  265,808 KiB after (5% lower). Both produced identical 1600×1067 JPEGs
  (10,334 bytes). These synthetic single-process measurements include Python
  and Pillow baseline memory; they demonstrate lower peak RSS for these two
  fixtures, not a production concurrency or latency guarantee.

### 148. Add pagination to member opportunity collections

- The private need, capacity and offer-interest list endpoints returned only
  the first 100 records without indicating whether more existed. Added
  `/market/needs/page`, `/market/capacities/page` and
  `/market/interests/page`, each with bounded `offset`/`limit` pagination,
  stable model ordering, owner scoping and `private, no-store` responses.
- Kept existing list routes and their response shapes unchanged. Added typed
  web API helpers and regenerated the OpenAPI snapshot and Dart API client;
  this changes the API contract only and does not resume Flutter feature work.
- Added a test with 101 records in each collection plus records owned by a
  second member. It confirms all pages have no duplicates, legacy routes retain
  their 100-item list behavior, unauthenticated reads fail, and one member
  cannot see another member's records.
- Verification: the focused test passed; all 13 `MarketTests` passed; the full
  API suite passed (411 tests, 15 skipped); Django system and migration checks
  passed. OpenAPI snapshot matches the generated schema. Web typecheck, lint
  and production build passed. Ruff is not installed in the available Python
  environment. Fork CI run 99 passed Python lint but flagged one formatter
  layout; corrected that layout and synchronized the source file to staging.
- Fork CI run 100 then passed API lint, formatting, system checks, tests on
  Python 3.12 and 3.14, PostgreSQL 16 tests and benchmarks, and all web/design
  checks. The overall workflow remains red because the repository has no
  `LIMEN_DENYLIST` value and the already-paused Flutter analysis still reports
  existing generated-client and unrelated Flutter errors.
- Deployed only `listings/api.py` and `listings/schemas.py` to CT108 and
  restarted `limen-api`; both `limen-api` and Apache report active. The
  staging OpenAPI endpoint returns HTTP 200 and lists all three routes. Each
  route returns HTTP 401 without a session, confirming the authentication
  boundary without creating a staging session or changing data.
- No schema migration, database backup or database write was needed. The
  staging change is limited to the API; existing web consumers continue using
  the compatible legacy list endpoints. A later UI switch to the page routes
  is still needed before this groundwork is a user-visible improvement.

### 149. Add pagination to private barter history

- The private barter-history endpoint returned at most 100 transactions, even
  when filtered to one contact. Added `/market/barters/page` with bounded
  offset pages, stable newest-activity-first ordering, optional participant
  filtering, owner/participant scoping and private no-store caching.
- Kept the legacy list endpoint and response shape. The new query prefetches
  only visible messages and their senders, along with events and offers. A
  query-count regression test verifies that serializing 50 transactions uses
  four queries, rather than querying child records separately per transaction.
  Added a typed web helper and regenerated OpenAPI and Dart API output; no
  Flutter feature work or UI redesign is included.
- Added regression coverage for 101 transactions, three pages without
  duplicates, legacy compatibility, anonymous rejection and participant
  isolation. A query-count assertion confirms the 50-transaction serialization
  uses four queries, independent of the number of transactions on the page.
- Connected the Messages and Exchanges web consumers to the new page route.
  Both continue to receive the same transaction objects, but now traverse all
  pages instead of silently stopping after the legacy first 100.
- The focused test passed; all nine `BarterTransactionTests` passed; the full
  API suite passed (412 tests, 15 skipped). Django system and migration checks
  passed. Web typecheck, lint and production build passed. The local Python
  environment does not include Ruff; CI is the formatter/linter authority.
- Deployed `listings/api.py` and `listings/schemas.py` to CT108 and restarted
  `limen-api`; both API and Apache are active. OpenAPI returns HTTP 200 and
  includes `GET /api/market/barters/page`; an anonymous request returns HTTP
  401. No migration, database backup or data mutation was needed. The first
  web build used Vite's default `/demo/` base, which staging does not serve; a
  smoke test caught it and the previous index was restored. Rebuilt with
  `VITE_BASE=/` and published the root-based build. HTTPS GETs to `/messages`
  and `/exchanges` returned HTTP 200, and their JavaScript bundle returned 200
  and contains the paginated API route. Old assets were kept in place; no
  database data changed.
- Fork CI run 100 passed API formatting, lint, Python 3.12/3.14 tests,
  PostgreSQL 16 tests and benchmarks, and web/design checks for the preceding
  member-opportunity pagination increment. It does not verify this barter
  change. CI run 102's PostgreSQL 16 tests/benchmarks and web/design checks
  passed. The Python 3.12/3.14 jobs stopped at lint on an import-order issue;
  that import was corrected, synchronized to staging and its focused test
  passed locally. CI run 103 then passed PostgreSQL 16 and web/design checks,
  but Ruff format flagged a long assertion in the test; that formatting is
  corrected locally. The Neutrality job still lacks the fork's
  `LIMEN_DENYLIST` setting, while the paused Flutter analysis has pre-existing
  failures. A new CI run for the correction is pending.

### 150. Record sale closure, transaction history and rating debt

- Recorded the product debt requested by the owner: a seller needs a way to
  report a completed sale or service from its listing-linked conversation;
  one-off goods may leave public results while continuing services and
  replenishable offers can remain available.
- Added the intended private transaction history for both buyer and seller,
  reciprocal post-completion ratings, and the relationship between verified
  transaction events and future Karma.
- Left unresolved whether buyer confirmation is required, plus stock/quantity,
  partial fulfillment, cancellation, accidental closure, rating visibility and
  abuse controls. These need product decisions before implementation.
- Documentation only: no code, database, staging or production deployment
  changes were made for this product debt.

### 151. Fade map attribution after five seconds

- The main map now opens with its OpenMapTiles and OpenStreetMap credits
  expanded. Five seconds after the map finishes loading, the text fades out
  over 800 ms and the attribution collapses to MapLibre's compact info control.
- The control remains available to reopen the linked credits, satisfying the
  providers' attribution requirements while reducing persistent map clutter.
- Verified web formatting, TypeScript typecheck and production build. The
  production bundle still reports the existing large MapLibre chunk warning.
- Published the web build to CT108 without changing the database; the staging
  page and its main bundle, map bundle and map stylesheet return HTTP 200. A
  browser-based visual check is still pending.

### 152. Confirm listing-linked sales and service fulfillment

- Added seller-reported, buyer-confirmed closure for cash and service
  publications directly in the existing Messages thread. The buyer can confirm
  or report that the operation did not happen; the seller can cancel a pending
  report. Each action is stored as a participant-attributed conversation event
  and contributes to the existing unread counters until it is read.
- New goods default to one-time fulfillment; services default to ongoing.
  Sellers can select the mode while publishing or editing. A one-time listing
  becomes reserved while awaiting the buyer, then sold and excluded from
  public discovery after confirmation. A rejected/cancelled report releases
  it. Ongoing listings remain available after confirmation. Existing listings
  migrate as ongoing so this feature does not silently remove current offers.
- Reserved/sold listings cannot be edited, paused or deleted through the
  owner controls. The API requires a prior listing-linked conversation and
  checks participant roles. Barter-only listings stay on the existing barter
  negotiation flow; barter status is not yet joined to listing availability.
- This increment does not add a separate transaction-history page, ratings,
  Karma, quantities or partial fulfillment. Product hypothesis: explicit
  buyer confirmation is a sufficient reversible first step for cash/service
  closure; this should be reviewed in staging before extending the lifecycle.
- Lowered the floating map search capsule by 4 px at the same time, as a small
  visual adjustment requested by the owner.
- Verification: focused transaction tests passed (7); full API suite passed
  (419 tests, 15 skipped); Django system and migration checks, web TypeScript,
  ESLint and production build passed. The Vite build retains its existing
  large MapLibre chunk warning. Ruff is not installed in the available Python
  environment, so Python formatting remains to be checked by fork CI.
- Before migration, backed up `/srv/limen/data/db.sqlite3` to
  `/srv/limen/backups/pre-listing-transaction-20261203-1115.sqlite3` (64,069,632
  bytes). Applied migration `listings.0031` to CT108, restarted `limen-api`,
  and published the root-based web build while retaining previous hashed
  assets. `limen-api` and Apache are active.
- Public smoke checks returned HTTP 200 for `/`, `/messages`, `/api/server`,
  `/api/openapi.json` and the new main JavaScript bundle. OpenAPI contains the
  seller-report and buyer-action routes; an unauthenticated private history
  request returned HTTP 401. No staging user/session or listing data was
  created or changed. Browser visual inspection of the Messages flow and the
  4 px map-search adjustment remains for the owner at
  `https://merkado.datalab.ar/messages` and the home map.
- Regenerated the committed OpenAPI snapshot and Dart API client to keep the
  generated contract synchronized. Flutter UI/features remain paused.

### 153. Refresh an open Messages conversation

- The Messages inbox previously loaded a contact's thread only when opening or
  switching contacts, so incoming activity stayed invisible until the member
  navigated away and returned. The active thread now refreshes every 10 seconds
  while its browser tab is visible and refreshes immediately when the tab
  becomes visible again.
- Polling merges new listing messages, barter activity, listing-transaction
  events and opportunity messages into the existing history. It also updates
  the contact preview and shared unread badge. Existing history remains loaded;
  the viewport follows a new message only if it was already near the bottom.
- This uses bounded polling rather than a persistent connection, so no new
  infrastructure or dependency is required. If a refresh fails temporarily,
  the open thread stays usable and the next refresh retries.
- Verification: web TypeScript, ESLint and production build passed. The build
  retains the existing large MapLibre chunk warning. Published the static
  build to CT108; HTTPS returned 200 for `/messages` and the new JS bundle,
  whose compiled code contains the 10-second interval and visibility-change
  refresh. Apache and `limen-api` remain active. No database migration or data
  change was needed. The owner can review the live conversation at
  `https://merkado.datalab.ar/messages`.

### 154. Keep Inicio usable without WebGL2 (UX-001)

- The map block now checks for WebGL2 before loading MapLibre. Map constructor
  failures, a lost WebGL context and lazy-render errors are isolated to the map
  and show a localized explanation rather than taking down the React page.
- If the map-only layout cannot render its map, Inicio reveals the text search,
  configured city, category selector, distance choices and database-backed
  publication feed. Existing layouts retain their configured blocks and gain
  only a search field if needed. Map-specific density and nearby queries stop
  when the map is unavailable.
- Incorporated the UX audit artifacts from `merkado/docs/ux-ui-audit-2026-12-03`
  at commit `ad10dfbbc68880c20cadf9f1f59668d7c07af466` without merging or
  changing branches; linked the standard, audit and backlog from the README.
  Flutter remains paused.
- This increment addresses the observed WebGL2 failure only. The 503s in the
  audit remain a separate operational investigation (OPS-001); no cause was
  inferred from them.
- Verification and staging deployment results will be recorded after the
  sequential web checks and public smoke test. TypeScript, ESLint and the
  production build passed. The public smoke test returned HTTP 200 for `/`,
  `/api/server`, `/api/market/categories`, `/api/market/listings?limit=1` and
  the new JavaScript bundle; the bundle contains the fallback search and
  localized state. Apache and `limen-api` are active. No migration or database
  write was made. Previous hashed assets remain available.
- No Chromium/Playwright E2E setup is installed here. The MapLibre source test
  confirms its constructor throws synchronously if WebGL2 context creation
  fails, which is handled in the map effect. A browser run with WebGL2 disabled
  and a normal map visual check remain for owner review at
  `https://merkado.datalab.ar/`.

### 155. Investigate staging 503 reports (OPS-001)

- Read CT108 Apache access/error logs and `limen-api` journal for the audit
  window, 2026-12-03 15:08–15:12 UTC. The origin access logs contain 121
  requests: 104 responses `200`, 12 `204` and 5 `401`; no `503` responses were
  recorded. There were no matching Apache error records or API exception/error
  lines in that window.
- This shows that CT108 handled the requests it received without a recorded
  server error during that interval. It does not establish which layer returned
  the 503 observed by the auditor. CT100 reverse-proxy logs were not available
  in this read-only investigation, so the cause remains undetermined.

### 156. Recover from partial detail and Opportunities failures (UX-003/004)

- Publication details now distinguish a missing/withdrawn listing (404), an
  expired session (401) and a connection/server failure. Recoverable failures
  offer a local retry; all error states offer a return action that restores the
  previous route, including the existing map/Explorer or Messages origin state.
- Opportunities now fetches received notices, needs, capacities, interests and
  notification preferences independently. A failure leaves the successful
  sections and their server values intact; the affected section displays a
  local retry. Preference controls remain disabled until their saved values
  load, so a failed preferences request cannot be mistaken for opt-outs.
- Added Spanish and English copy. No API, database, session policy or user data
  changed. Verification passed: TypeScript, ESLint, production build and JSON
  parsing. The build retains the pre-existing large MapLibre chunk warning.
- Published static assets on CT108 and replaced `index.html` last; old
  fingerprinted assets remain for rollback/cache safety. Public smoke checks
  returned 200 for `/`, `/listings/8`, `/opportunities`, the new JavaScript/CSS
  assets, `/api/server`, `/api/market/categories` and the listings endpoint;
  a nonexistent listing returned 404 as expected. No browser E2E runner is
  installed, so forced 503→200 recovery and visual inspection remain for owner
  review at `https://merkado.datalab.ar/listings/8` and
  `https://merkado.datalab.ar/opportunities`.

### 157. Restrict PostgreSQL transaction row locks

- CI job `API · PostgreSQL 16` (run 47147837551, job 144400713032) failed in
  five `ListingTransactionTests`: buyer confirmation, cancellation, restoration,
  service completion and participant authorization. All failed at
  `act_on_listing_transaction` because `select_for_update()` included the
  nullable outer join to `listing`; PostgreSQL rejects locking the nullable
  side of an outer join.
- Restricted the lock to `ListingTransaction` with
  `select_for_update(of=("self",))`. Related seller/buyer rows still load for
  the response, and the listing remains separately locked when its state must
  change. This avoids widening the critical section and preserves the intended
  transition serialization.
- Local Django/PostgreSQL dependencies and a browser are not installed in
  CT108. Python syntax and whitespace checks are available; PostgreSQL
  regression verification must come from the CI job after pushing this fix.
  Browser-based failure/retry validation for UX-003/004 is still pending.
- The first CI run for this fix also surfaced Ruff import ordering and a
  missing `__str__` method on `ListingTransactionEvent`; both are corrected.
  The unrelated neutrality check cannot run because the repository variable
  `LIMEN_DENYLIST` is empty in Actions. No GitHub settings were changed.

### 158. Shared visual foundation, tranche 1

- Introduced reusable member-page frame, content width/spacing, heading,
  description and loading/empty/error notice components. They use the shared
  UI package buttons/cards and design tokens, while preserving each screen's
  composition and Merkado header/footer.
- Applied the foundation to Favorites, publication detail and Opportunities.
  Favorites and detail retain their viewport layout and return behavior;
  Opportunities keeps its existing sections and independent retry behavior.
  Favorites now hides the result count while loading or after a failed request,
  and its error notice has an explicit retry action.
- Verification: web typecheck, lint, UI package tests (24 passed) and
  production build passed; `git diff --check` passed. Build output retains the
  existing large MapLibre chunk warning. Published the build to CT108 and
  confirmed HTTP 200 for `/favorites`, `/listings/8`, `/opportunities`, the
  fingerprinted JS bundle and CSS.
- Browser inspection at 390×844 and 1366×900, light/dark themes, keyboard
  navigation and before/after screenshots could not be performed because this
  CT has no browser or browser automation runtime. These remain explicit QA
  gaps; the owner should review the live first tranche before tranche 2 starts.
- No business logic, API, database or Flutter files were changed. No migration
  or database write was made.

### 159. Close PostgreSQL CI regression verification

- CI run `47158365444` for `a852063` completed the PostgreSQL 16 job
  successfully: system checks, migrations, the full test suite and all three
  listing/opportunity/inbox benchmark steps passed. The web/design-system job
  also passed.
- The run still failed Python formatting in three transaction-related backend
  files. Applied only Ruff-requested formatting, with no intended behavior
  change. Python formatting could not be run locally because Ruff/uv are not
  installed; syntax compilation and CI must verify this follow-up commit.
- The same run's neutrality check fails because the configured
  `LIMEN_DENYLIST` repository variable is empty, and Flutter analysis fails
  while Flutter remains paused by the owner. No repository settings were
  changed and no Flutter files were edited. These are separate CI blockers.

### 160. Verify the transaction formatting checkpoint

- CI run `47187191430` for `c479503` confirms Ruff lint and format plus the
  complete API suites on Python 3.12 and 3.14 passed. The Web and design-system
  job passed typecheck, build, token validation, UI tests and lint. PostgreSQL
  16 system checks, migrations, tests and all three benchmark steps also passed.
- The overall run remains red only in Neutrality (`LIMEN_DENYLIST` is unset in
  the fork) and Flutter analysis (Flutter remains paused). Those settings and
  Flutter files were left untouched. No staging behavior changed in this
  formatting-only checkpoint.

### 161. Use server pages for private opportunity collections

- Oportunidades previously called the legacy list endpoints for a member's
  needs, capacities and saved offer interests. Those compatibility routes cap
  the response at 100 records, hiding older records from members with larger
  collections.
- The web now loads the first 50 records from each existing private page
  endpoint and appends later pages with a per-collection “Cargar más” control.
  Appending deduplicates by record ID. A failed later page keeps the loaded
  records and offers a local retry. Refreshing a collection returns it to its
  first page, while the existing form, filters and screen organization remain
  unchanged.
- No API behavior, database schema/data or Flutter files changed. The API
  already has regression coverage for private authorization, stable page
  metadata and more than 100 records. Web typecheck, lint and production build
  passed; the existing large MapLibre chunk warning remains.
- Published the root-based static build to CT108 and confirmed `/opportunities`
  and its JS/CSS assets return 200. The three collection endpoints return 401
  without a member session, as expected. The private loaded-page interaction
  still requires browser review by the owner; this CT has no browser runtime.

### 162. Extend the shared visual system across member web pages

- The owner reviewed and approved tranche 1. This tranche applies the same
  member-page frame, content widths, type scale and loading/empty/error notices
  to Inicio/Explorar, Publicar, Mensajes and the account pages reachable from
  the avatar (Mis publicaciones, Reportes, Invitaciones and Sesiones móviles).
  The map-only layout, publish steps and conversation split view remain intact.
- Updated the UX/UI standard with a permanent expectation of plain language,
  usability, ergonomics and minimalism for members with varied digital
  familiarity. It explicitly says minimalism must preserve guidance, states,
  privacy and recovery paths.
- Web lint and production build pass. Browser review at 390×844 and 1366×900,
  light/dark themes, keyboard journeys and comparable screenshots are still
  unverified because this CT has no browser runtime and outbound DNS is
  unavailable to the unprivileged build environment. Published the root-based
  static build to CT108. HTTPS smoke checks returned 200 for `/`, `/publish`,
  `/messages`, `/favorites`, `/my-listings`, `/my-reports`, `/my-invites`, and
  `/my-devices`; the deployed fingerprinted JS and CSS returned 200 and match
  the build manifest. These checks prove delivery, not rendered visual quality.
- This tranche does not change business rules, API contracts, database schema
  or data, or Flutter.

### 163. Connect barter completion to listing availability

- An accepted barter now reserves its one-time target and accepted offered
  listing. Cancelling releases only reservations owned by that exchange;
  rejecting a proposal leaves both listings available. After both members
  confirm, reserved one-time listings become sold and disappear from public
  discovery. Ongoing listings remain available. A failed reservation returns
  a localized explanation in the Messages barter card.
- Added `listings_reserved` via migration `0032`; its default is false and no
  existing barter record is backfilled. Older accepted exchanges can complete
  only if their one-time listings are still available and no competing
  accepted exchange exists. Stable listing lock order and a PostgreSQL-only
  race test prevent two accepted agreements from consuming the same one-time
  listing.
- Verification: 15 barter API tests pass on in-memory SQLite;
  `makemigrations --check --dry-run`, Web lint and production build pass. CI
  run `47196792892` passed API Python 3.12/3.14, PostgreSQL 16 (checks,
  migrations, tests and benchmarks) and Web/design-system jobs. The overall run
  remains red for the fork's unset `LIMEN_DENYLIST` and the owner's paused
  Flutter job. The Web build retains the existing large MapLibre chunk warning.
- Staging uses SQLite. Before migration, a consistent backup was saved at
  `/srv/limen/backups/barter-reservation-20261203T203419Z/db.sqlite3`; its
  integrity check passed. Migration `0032` is applied, `manage.py check` has
  no issues, and `limen-api` is active. Deployed API/model/migration hashes
  match this source. No listing rows were changed by deployment.
- The member Messages web flow and localized conflict message are included in
  the current static build and verified through HTTPS asset hashes in the
  following UX-002 increment. The owner still needs to review an actual barter
  acceptance/cancellation/completion in Messages; no browser runner is
  available on CT108. HTTP smoke is not interaction QA.

### 164. Make plain-language usability a concrete design acceptance check

- Clarified that usability, ergonomics and minimalism apply across the whole
  member experience and that common tasks must not require technical
  knowledge. Added a screen review prompt for location, available actions,
  outcome and a predictable way back, plus guidance against shrinking or
  replacing useful labels with icon-only controls to save space.
- Updated the UX/UI change checklist to check whether a non-technical member
  can identify the primary action, understand feedback and recover from an
  error without help. Minimalism continues to preserve necessary guidance,
  privacy, status and recovery paths.
- Documentation-only change; no app behavior, data, API, database or Flutter
  files changed. `git diff --check` passed.

### 165. Separate member sign-in from operator access (UX-002)

- Added `/login` for members and changed member actions and guards to use it.
  It returns to an internal origin with query, fragment and navigation state
  preserved, while rejecting external and operator destinations.
- Member login distinguishes invalid credentials (401), temporary rate limit
  (429), server failure (5xx) and other errors. Operator entry remains at
  `/admin/login`; staff/superuser second-factor setup or verification continues
  there, including when initiated from the member form. Added a clear route
  back from the operator page to member sign-in.
- Web lint and production build pass. Published only the static web build to
  CT108 after backing up its prior index at
  `/srv/limen/backups/member-login-final-20261203T175347/www-before/index.html`.
  HTTPS returned 200 for `/`, `/login`, `/admin/login`, `/favorites`,
  `/messages`, `/publish` and `/opportunities`; the index-referenced JS/CSS
  hashes match the local build, and `/api/server` returned 200. No API,
  database, staging user or Flutter changes were made.
- Browser interaction, 390×844/1366×900 rendering, theme variants, keyboard
  flow and direct verification of 401/429/503 handling remain unverified. This
  CT has no browser runtime; an HTTP smoke check does not establish visual or
  end-to-end acceptance. Owner review is next.
- CI run `47200955296` for commit `9f377a0` passed Web/design-system checks,
  API Python 3.12/3.14 and the PostgreSQL 16 suite plus benchmarks. The overall
  workflow remains red: Neutrality reports that `LIMEN_DENYLIST` is unset,
  and Flutter analysis reports 24 issues in the paused Flutter code/tests.
  No Flutter files or repository settings were changed.
- Extracted the return-target validator and added 17 Vitest cases for valid
  internal routes/context, external and malformed paths, encoded separators,
  dot segments, operator destinations and login loops. The web workspace now
  runs these tests in CI. Local web lint, TypeScript/build and tests pass; the
  test command passed all 17 cases.
- Published the hardened bundle to staging. One intermediate build used the
  default `/demo/` base; inspection caught it, and it was immediately replaced
  with the root-based build before final verification. The live JS/CSS hashes
  match the root-based build and routes return HTTP 200. The temporary index
  has a backup at
  `/srv/limen/backups/member-login-return-corrected-20261203T180506/www-before/index.html`;
  the prior known-good root index remains backed up at
  `/srv/limen/backups/member-login-final-20261203T175347/www-before/index.html`.
  No API, database, staging account or Flutter files changed.

### 166. Align the design overview with Merkado's member experience

- Replaced the outdated CMS/developer audience in `DESIGN.md` with the actual
  product context: a community marketplace used by people with varied digital
  familiarity. Usability, ergonomics and minimalism now apply across the
  platform, with plain language, recognizable actions and progressive
  disclosure.
- Clarified that minimalism removes distraction and effort, not necessary
  instructions, privacy context, status or error recovery. Linked the detailed
  interaction and accessibility requirements to the UX/UI standard.
- Documentation-only change. `git diff --check` passed; no app behavior,
  database, API, staging data or Flutter files changed. No staging build was
  needed.

### 167. Add a unified member transaction history

- Added `/my-transactions`, linked from the member avatar menu. It combines
  cash/service closure records and barter agreements, identifies the member's
  role and counterpart, shows the latest state and date, and opens the existing
  Messages conversation for that counterpart.
- Added the private paginated `GET /market/my-transactions/page` summary. The
  endpoint returns only transaction metadata and no conversation contents;
  authorization scopes every row to the signed-in participant. The UI has
  distinct loading, empty, initial-error and later-page retry states.
- Ratings and Karma remain separate work. The view includes every transaction
  state, while public rating eligibility/visibility and abuse controls remain
  undecided; no rating or reputation policy was introduced.
- Verification: all 8 `ListingTransactionTests` passed on isolated in-memory
  SQLite, including mixed-kind ordering/pagination and participant privacy.
  Web typecheck, ESLint and production build passed; the existing large
  MapLibre chunk warning remains. The web unit suite passed all 17 tests.
  CI run `47207815558` passed Python 3.12, Python 3.14, PostgreSQL 16 (system
  checks, migrations, API tests and benchmarks) and Web/design-system jobs.
  The overall run is red only for the fork's unset `LIMEN_DENYLIST` and the
  paused Flutter analysis job. No migration was required.
- Deployed the two API modules and root-based static build to CT108. The prior
  active API files and web index are backed up at
  `/srv/limen/backups/my-transactions-20261203/`; API and index hashes match
  the working source/build. `limen-api` is active. HTTPS smoke checks returned
  200 for `/my-transactions`, `/messages`, `/login`, `/api/server`, and both
  index-referenced assets; remote JS/CSS hashes match the local build. The new
  endpoint returns 401 anonymously, as required. No database or staging member
  data changed.
- Browser interaction and responsive/theme/keyboard rendering remain for the
  owner to review; HTTP checks prove delivery, not visual acceptance.

### 168. Measure unified transaction-history pagination at scale

- Added opt-in performance coverage for the real private history endpoint. It
  seeds mixed barter and cash/service rows in the isolated test database, then
  measures the first and midpoint pages at 3,000 and 30,000 total rows. Each
  page returns 100 items in three SQL queries on both tested backends.
- Local in-memory SQLite measured 11.7/61.5 ms for first pages and 11.5/64.7
  ms for midpoint pages at 3,000/30,000 rows respectively. PostgreSQL 16 CI
  measured 11.0/38.0 ms for first pages and 10.6/41.2 ms for midpoint pages.
  These are synthetic CI/local measurements, not staging latency guarantees.
- Added a dedicated opt-in performance step to CI. Run `47209520709` passed
  API lint, formatting, system checks, migrations, tests, and all four new
  history benchmarks on PostgreSQL 16; the Python 3.12/3.14 and Web/design
  system jobs also passed. The overall run remains red for the existing
  Neutrality configuration check and the owner's paused Flutter analysis.
- No application behavior, database schema/data, or staging deployment
  changed. The benchmark uses transactional test databases only. Commit
  `2bb289b` adds the test and `6f26047` wires it into CI; both were pushed only
  to `merkado`.

### 169. Remove the obsolete visual specification

- Replaced `DESIGN.md`'s fixed Indigo/Slate palette, generic dashboard layout,
  oversized card-spacing prescription, and stale Shadcn theme dump with the
  actual shared-token contract. The document now points to `packages/ui` as
  the source of truth and requires runtime brand/theme roles rather than
  hardcoded screen colors.
- Recorded the existing Montserrat/Inter/system-monospace roles, 4 px base
  spacing grid, responsive layout principle and shared component use. Kept
  the distinct composition of Inicio, Publicar and Mensajes while making
  typography, states and interaction rules common across them.
- Documentation-only correction. `git diff --check` passed; no app build,
  staging deployment, API, database, member data or Flutter files changed.

### 170. Standardize operator page headings in staging

- Added a shared `AdminPageHeader` and applied it to the operator dashboard and
  category manager. Both now use the same token-based title and description
  hierarchy; actions stay beside the heading when space allows and wrap below
  it on narrow screens. The category editor and dashboard content retain their
  existing behavior and composition.
- Web ESLint, TypeScript and production build passed. The build has the
  existing MapLibre large-chunk warning. No browser runtime is available here,
  so rendered review, screenshots, responsive dimensions, theme and keyboard
  interaction still need direct review.
- Deployed the static build to CT108 after saving the previous index at
  `/srv/limen/backups/admin-visual-tranche1-20261203/index.html`. HTTPS returned
  200 for `/admin`, `/admin/categories` and the new JS/CSS assets; the live JS
  hash matches the local build. No API, database, member data or Flutter files
  changed.
- CI run `47211736797` passed Web/design-system, API Python 3.12/3.14 and
  PostgreSQL 16. The overall run remains red for the existing Neutrality
  configuration check and the owner's paused Flutter analysis.
- **Next checkpoint:** owner visual review of `/admin` and `/admin/categories`
  at desktop and mobile widths. Hold further UI changes until that review; the
  local environment has no browser for rendered screenshots or keyboard QA.

### 171. Recheck staging catalog and SQLite health

- Read the active staging database with SQLite read-only mode on 2026-12-03.
  `PRAGMA integrity_check` returned `ok`; it contains 3,000 listing rows,
  3,001 image rows, 4 barter transactions, 1 cash/service transaction and 7
  user rows. Only aggregate counts were recorded; no personal fields were
  queried or displayed.
- The database file is 64,225,280 bytes, including 56,674,592 bytes of image
  blobs. SQLite reports 275 free pages of 4,096 bytes each. This is an
  operational snapshot, not a performance guarantee; the current schema still
  stores media in SQLite. No writes, checkpoint, vacuum, backup or migration
  were performed.
- Image profile: all 3,001 rows are JPEG; encoded data has a mean of 18,885
  bytes, median 15,415, p95 30,832, p99 90,712 and maximum 292,622 bytes.
  Every listing currently has at least one image, and the largest listing has
  two; this staging sample does not exercise the six-image upload limit. Its
  small average size is not evidence for a maximum-load or concurrency case.
  Keep the database-backed media path until representative measurements show
  a storage or locking problem; do not infer that the current catalog stresses
  the upload ceiling.
- The recurring CI Neutrality failure is configuration-driven: this
  instance-specific repository must set `LIMEN_INSTANCE=true` or provide its
  denylist. No source bypass or remote repository variable change was made;
  changing that GitHub setting remains for explicit owner authorization.
- **Next goal step:** preserve the visual-review checkpoint in section 170;
  meanwhile continue independent backend work only where it does not change
  the just-deployed UI or require unstated product policy.

### 172. Cover the six-photo publishing boundary

- The upload path already capped each listing at six photos and rejected a
  seventh, but its API tests did not prove that a request at the supported
  maximum succeeds. Added an integration regression test that publishes six
  valid photos and checks all six are returned, occupy consecutive display
  positions, and retain the expected per-image hashes in upload order.
- Verification: the focused test passed; the full `listings` Django suite
  passed (187 tests, 17 expected skips), and Django system checks reported no
  issues. Ruff was unavailable in the staging virtualenv, so lint was not
  claimed. Tests used an isolated temporary SQLite database; staging files,
  database and application behavior were not changed, so no deployment was
  needed.
- **Next goal step:** continue independent backend and reliability work while
  keeping the deployed UI checkpoint in section 170 available for owner review.

### 173. Verify repeat service transactions across buyers

- The API already keeps an ongoing service public after a completed report.
  Added an integration test for the next-client path: a second buyer can report
  and bilaterally confirm a separate service transaction, the offer remains
  public, and both buyers appear in the seller's private transaction history.
- The focused `ListingTransactionTests` class passed (9 tests); Django system
  checks reported no issues. The test used isolated SQLite data. No runtime,
  API, migration, staging or Flutter behavior changed, so no deployment was
  needed.
- **Next goal step:** continue with a distinct product or reliability gap; keep
  UI changes paused until the owner reviews the current staging checkpoint.

### 174. Reconcile the roadmap's message-moderation status

- The current-state table and API/web already include member reports and an
  audited superuser queue for private listing, barter and opportunity
  messages. The “What does not exist yet” section incorrectly said
  user-to-user message moderation was still unimplemented. Corrected that
  summary and retained the genuinely open work: public email sign-up, appeals
  and member/profile reports.
- Documentation-only change. Source evidence is in the message report models,
  participant-scoped API routes, member report forms and admin review page;
  sections 24–26 record their migrations and test coverage. `git diff --check`
  passed. No app, staging or database changes were made.
- **Next goal step:** continue against the live gap matrix; keep the current UI
  review checkpoint intact.

### 175. Verify the review branch CI after service and upload coverage

- CI run `47215110253` on `a793fa554011787ea45e5750bca5b3a04fb62c34` passed
  both Python-version API jobs, PostgreSQL 16 migrations/tests and all four
  PostgreSQL benchmarks, plus web typecheck, build, design-token, UI-flow and
  lint checks. This verifies the six-image boundary and repeat-service history
  tests against PostgreSQL as well as SQLite.
- The overall run is red for two existing gates: Neutrality has an empty
  `LIMEN_DENYLIST`, and the paused Flutter analyzer reports 24 issues, including
  stale API client references and malformed category-badge tests. No Flutter
  files or GitHub settings were changed. The browser check is still unavailable
  locally (`chromium`, Playwright and Puppeteer are absent); the admin visual
  review checkpoint from section 170 remains open.
- Verification/documentation only; no source, staging app, data or deployment
  changed. **Next goal step:** continue non-UI work that does not require a
  community policy decision while preserving the owner review checkpoint.

### 176. Lock down the public seller profile privacy contract

- The seller page uses the public profile endpoint and paginated public
  listings. Added an API regression test confirming that its profile response
  omits email, username and phone, and that embedded listings expose the
  deterministic approximate map cell and its configured zone radius instead
  of the seller's exact coordinates.
- The focused test passed; the full `MarketTests` class passed (14 tests), and
  Django system checks reported no issues. Test data used an isolated SQLite
  database. Existing runtime behavior was already privacy-preserving; only
  regression coverage and this record changed, so no deployment was needed.
- **Next goal step:** continue independent privacy and reliability checks while
  keeping the owner visual-review checkpoint unchanged.

### 177. Verify the seller privacy regression across CI databases

- CI run `47216452203` for commit `aa512314c6514f061fd2ba088c2860c416def037`
  passed API lint/format, Django checks, migration consistency and tests on
  Python 3.12 and 3.14, and passed the PostgreSQL 16 API suite and all four
  benchmarks. The web/design-system checks also passed. This includes the new
  public seller profile privacy test against SQLite and PostgreSQL.
- Overall CI remains red because Neutrality's `LIMEN_DENYLIST` is empty and
  paused Flutter analysis reports 24 issues. Neither configuration nor Flutter
  files were changed. The visual checkpoint remains open because this
  environment has no browser runtime.
- Documentation-only verification record; staging app and data were unchanged.
  **Next goal step:** continue with an independent privacy/reliability gap
  while preserving the UI review checkpoint.

### 178. Make inclusive usability a product principle and prevent private API caching

- Added **Usability and inclusive design** to the product vision. It makes
  usability, ergonomics and minimalism requirements across Merkado and points
  to the UX/UI standard for concrete interface criteria. The UX/UI standard
  already applies these principles to labels, task grouping, progressive
  disclosure, touch targets, error recovery and accessibility.
- Review of personalized GET responses found missing `private, no-store`
  headers on favorites and saved state, the member's barter offer picker,
  inactive admin categories and the moderator listing-report queue. Added the
  header and regression assertions for these existing web flows.
- Four focused API tests passed. The complete API suite passed: 432 tests,
  18 skipped by their declared conditions, with no Django system-check issues.
  No schema or data changes were needed.
- CI run `47218751483` on the final code passed Ruff lint/format, Django checks,
  migration checks and API tests on Python 3.12, 3.14 and PostgreSQL 16; the
  PostgreSQL benchmarks and web/design-system checks also passed. The overall
  run is red only for the existing Neutrality configuration check and the
  paused Flutter analyzer; neither area was changed.
- Deployed only `listings/api.py` to CT108, preserved the prior file at
  `/srv/limen/backups/listings-api-before-cache-control-20261203.py`, and
  restarted `limen-api`. Local staging smoke checks returned HTTP 200 for
  `/api/server` and 401 for anonymous `/api/market/favorites`; the authenticated
  cache-header behavior is covered by the API tests. No database, web assets,
  production service or Flutter files changed.
- **Next goal step:** continue with an independent privacy/reliability gap
  while preserving the owner visual-review checkpoint.

### 179. Apply no-store by default to authenticated API responses

- The broader endpoint audit found additional authenticated GET responses with
  account, operator, branding, layout-draft and locality data. Added
  `AuthenticatedApiNoStoreMiddleware`: successfully authenticated API
  responses and all API errors receive `Cache-Control: private, no-store`.
  This includes unauthenticated 401s from private endpoints. Public successful
  responses retain their existing cache behavior, and future authenticated
  routes inherit the policy without depending on each handler to remember it.
  Also marked the CSRF-cookie and invitation-validation responses
  `private, no-store`; the latter may return the invited email.
- Regression coverage exercises member account and invite responses, operator
  branding, locality, layout drafts, an unauthenticated private-endpoint 401,
  CSRF cookie delivery, invitation validation and a public server response.
  The full API suite passed: 432 tests, 18 skipped under their declared
  conditions; Django system checks passed.
- CI run `47222447974` passed Ruff lint/format, Django checks, migration
  consistency and API tests on Python 3.12, 3.14 and PostgreSQL 16, including
  PostgreSQL benchmarks, for the centralized policy. Web/design-system checks
  also passed. The current CSRF/invite-response extension has passed the full
  local API suite; its CI run is pending.
- Deployed `accounts/middleware.py`, `config/settings.py` and `accounts/api.py`
  to CT108 after saving prior versions under `/srv/limen/backups/`. `limen-api`
  is active.
  Public `/api/server` returned 200 without a private cache directive;
  anonymous `/api/market/favorites` returned 401 with `private, no-store`.
  Authenticated cache behavior was verified by the isolated API tests. No
  database or production files were changed.
- **Next goal step:** continue an independent privacy/reliability check while
  preserving the owner visual-review checkpoint.

### 180. Fit the map to the selected search radius

- The initial search map and changes to the search center or radius frame an
  area extending to 1.5 times the selected radius. The search overlay retains
  its original radius, leaving a half-radius margin along the limiting screen
  dimension. Rectangular screens naturally show more area on the longer side.
- The adjustment was built and deployed to staging. The prior web index is in
  `/srv/limen/backups/map-radius-zoom-20261203T234533994936Z/index.html`.
  The home page and its main assets returned HTTP 200 and matched the build.
  Visual verification in a browser remains pending.
- Messages also show the latest offer as cancelled when its barter exchange is
  cancelled. This applies to existing exchanges and was deployed previously.

### 181. Restore direct Push as an offerer-initiated action

- Synchronized the local review branch with `merkado/codex/merkado-product-evolution`
  through `00502d4f3ff9c5765e075b7b9da5d1c4ac8afb52` and read the updated
  `docs/PRODUCT-VISION.md`. Its distinction is now reflected in the product
  flow: publishing a listing remains marketplace behavior; a member must
  explicitly send a Push to the community.
- Reworked Push matching so the sender's category, type, exchange mode, tags,
  city and approximate location are compared server-side against recipients'
  active interests and `receive_offers` preference. Recipient identities and
  match counts are not disclosed to the sender. A recipient can ignore an
  offer or reply; replying creates a normal private Messages thread. Existing
  listings and historical opportunity records are preserved. Reverse matching
  of members' needs remains a separate, later product decision.
- Replaced the old member-facing Opportunities route with one Offers inbox and
  explicit send flow. Added interest and offer-reception controls to the member
  Account page. The former needs, capacities and interests data remain in the
  database; their separate navigation is no longer presented as a second
  marketplace. No promoted Push monetization was introduced.
- Added migrations `0033_explicit_community_push` through
  `0036_record_push_response`. Staging SQLite was backed up and integrity
  checked at
  `/srv/limen/backups/merkado-before-explicit-push-20261203-204431.sqlite3`
  before migration. The deployment backup of the prior API source and web
  index is `/srv/limen/backups/explicit-push-20261203-204526/`.
- Verification: the full API suite passed (434 passed, 18 skipped); Django
  checks and migration consistency passed; web lint and production build
  passed. Migrations 0033–0036 are applied on CT108 and `limen-api` is active.
  The first static smoke check caught that Vite's default `/demo/` base did not
  match this root-hosted Apache VirtualHost. Rebuilt with `VITE_BASE=/` and
  verified the emitted JavaScript and CSS are served from `/assets/` with
  `text/javascript` and `text/css`. Local CT HTTP checks returned 200 for
  `/api/server`, `/opportunities` and `/account`; anonymous
  `/api/market/push/received` returned 401 as expected. This shell cannot
  resolve or open the public staging domain, and its local HTTP harness could
  not complete browser-style CSRF/session login, so an authenticated live HTTP
  walkthrough and browser/responsive visual review remain unverified. The
  authenticated matching, ignore/reply and privacy behaviors are covered by
  the API test suite.
- **Owner review:** inspect `https://merkado.datalab.ar/opportunities` for the
  single inbox/send experience and `https://merkado.datalab.ar/account` for
  reception preferences and interests. Next, adjust this first visible Push
  flow from the owner's review before adding more opportunity functionality.

### 181. Keep map results stable while changing the search radius

- The map starts at the selected search radius and keeps its canvas through
  radius changes. It keeps existing result circles during the transition and
  replaces them together once the camera settles and all result pages arrive.
- Chromium on staging measured 3.0 km to the nearest edge on initial load
  with 2 km selected, 1.5 km at 1 km, and 30.0 km at 20 km. The dropdown
  sequence 1 → 20 → 1 km updated the result circles once per change without
  replacing the canvas or briefly clearing the circles.

### 182. Align My listings with the Explorer

- Reused the Explorer's search, ordering, photo/list/card formats and paging
  for the member's listings, keeping status, edit, pause and reactivate
  controls. Owner listings are collected from the existing paginated API.
- Web lint passed with one existing hook dependency warning; the root-hosted
  `VITE_BASE=/` build passed. Staging `/my-listings` and its JavaScript and
  stylesheet returned HTTP 200 with correct content types. No browser was
  available for visual or authenticated interaction checks.
- Deployed an isolated build from HEAD plus these two web changes, excluding
  the unrelated uncommitted map edit. Previous staging index backed up at
  `/srv/limen/backups/my-listings-20261203-211115/index.html`.
- Next: owner reviews the three formats and actions on desktop and mobile.

### 183. Compact transaction history

- Reduced the transaction cards' outer and inner spacing, list gaps and action
  size. Cancelled statuses use the destructive red badge; completed statuses
  use green in light and dark themes. Other status text and behavior remain.
- Web lint passed with one existing hook dependency warning; the isolated
  `VITE_BASE=/` build passed. Deployed to CT108; `/my-transactions` and the
  generated JavaScript and CSS returned HTTP 200 with correct content types.
  Previous index: `/srv/limen/backups/my-transactions-20261203-211549/index.html`.
  Browser and authenticated visual verification remain for owner review.

### 184. Clarify barter ownership and prevent invalid counteroffers

- The previous counteroffer model held the original target fixed while allowing
  its owner to offer another owned listing, producing an exchange between two
  listings of the same person. Messages now identify whose listing is offered
  and whose is requested. The counteroffer control is temporarily removed and
  the API refuses new counteroffers until both sides can be represented.
- Historical owner-proposed counteroffers cannot be accepted and show an
  explanation; rejection remains available. Normal offers retain acceptance.
  Existing data is preserved; proper bilateral counteroffers remain future work.
- The 16 BarterTransactionTests passed, including regression checks for new
  counteroffers and invalid historical offers. Web lint passed with an existing
  unrelated hook warning; the isolated root-hosted web build passed. Deployed
  API and web to CT108; service active and `/api/server`, `/messages`, JS and
  CSS returned 200. The first API smoke request got a 503 during restart and
  the repeat returned 200. Prior files: `/srv/limen/backups/barter-clarity-20261203-212328/`.
  Authenticated visual review remains pending.

### 185. Put barter actions on the latest conversation event

- Barter status events now appear as conversation cards with links to the
  exchanged listings. Once an offer is accepted, its original card no longer
  carries actions; confirmation and cancellation appear on the latest event.
  The first confirmer sees that the other person is still pending, and the
  completed event states that both confirmed. Rejected and cancelled events
  display without further negotiation actions. Existing read-on-visible event
  handling and polling remain in use; the actor scrolls to the newest event.
- Web lint passed with an existing unrelated hook warning. An isolated
  `VITE_BASE=/` production build passed. Deployed to CT108; `/messages` and
  emitted JS/CSS returned HTTP 200 and correct content types. Previous index:
  `/srv/limen/backups/barter-events-20261203-223316/index.html`.
  Browser verification of the bilateral flow remains pending owner review.

### 186. Simplify pending barter actions

- A recipient now sees Accept and Reject on a pending offer. Its sender sees
  Withdraw offer; either participant retains Cancel exchange after acceptance.
  This is a presentation change; existing API transitions and records remain.
- Web lint passed with one unrelated existing hook warning; isolated root-base
  build passed. Staging `/messages`, JavaScript and CSS returned 200 with
  correct content types. Previous index is backed up at
  `/srv/limen/backups/barter-actions-20261203-223921/index.html`. Authenticated
  browser review is pending.

### 187. Clarify the accepted barter summary

- Barter event cards now say “Trueque de [artículo] por [artículo]”. The
  current accepted exchange tells each member to confirm after exchanging the
  goods or services, or cancel if a problem prevents the exchange. Rating and
  karma remain a future step and are not presented as already implemented.
- Web lint passed with one pre-existing unrelated hook warning; isolated
  root-base build passed. Staging `/messages` and its JS/CSS returned 200 with
  correct content types. Previous index:
  `/srv/limen/backups/barter-copy-20261203-224527/index.html`. Authenticated
  visual review is pending.

### 188. Place map attribution on the left

- Moved the map attribution control to the lower left, retaining the existing
  introductory display, fade timing and compact control behavior. Zoom remains
  at the lower right. The unrelated uncommitted map camera change was excluded.
- Isolated root-base web build passed. Staging `/` and its main JS/CSS returned
  HTTP 200 with correct content types. Prior index:
  `/srv/limen/backups/map-attribution-20261203-225448/index.html`. Browser
  visual review remains pending.

### 189. Instalar herramientas de revisión visual y auditar staging

- Instalé nvm con Node 22.13.1 aislado del Node del sistema; agregué `.nvmrc`, Playwright/Chromium y axe-core como herramientas de desarrollo y un runbook/script reproducible en `docs/VISUAL-REVIEW.md`. La utilidad registra capturas completas y parciales, acciones, video/traza, medidas DOM/estilos, errores de consola y axe. Los artefactos locales se ignoran; storage state se escribe fuera del repositorio con permisos privados.
- Verifiqué que staging sirve el build web del commit `b0f7712957a3eeabd019fa6fee9729aada0938d6`; no hice cambios de producto ni despliegues. Observé Inicio, marcadores, detalle, perfil, ingreso, estados guest, las 11 rutas de miembro en desktop y móvil con `pedro`, temas claro/oscuro de vistas representativas, y el salto de una transacción a Mensajes. Las cuatro cuentas comunicadas (`pedro`, `maria`, `nestor`, `cristina`) autenticaron como miembros.
- Documenté hallazgos visuales frente a `PRODUCT-VISION.md`, `DESIGN.md`, el estándar y backlog UX/UI, con capturas versionadas y una priorización tentativa explícitamente pendiente de aprobación en `docs/ux-ui/AUDITORIA-VISUAL-2026-12-03.md`. Separé alertas axe del juicio visual. Se observaron, entre otros puntos, categorías móviles truncadas, solapamiento del botón con estado en transacciones, mucho espacio o información repetida en algunas vistas y hallazgos de semántica automatizados.
- El acceso de operador provisto como `claudio` fue rechazado como credenciales inválidas, incluso luego de que el propietario confirmara ese identificador. No se desactivó ni alteró MFA; el acceso no llegó a ese paso. El propietario priorizó la experiencia de miembros comunes y postergó la inspección autenticada de administración; esto queda fuera del alcance prioritario actual. Las 11 rutas miembro se revisaron en desktop y móvil y las cuatro cuentas de miembro autenticaron correctamente.
- No se modificó UI, API, base de datos, cuentas ni producción. No se ejecutaron acciones mutables sobre las cuentas de prueba. Las sesiones y credenciales permanecieron fuera del repositorio.

### 190. Priorizar la experiencia de miembros en la auditoría visual

- El propietario indicó que la consola de operador es menos relevante ahora y que el foco debe ser la experiencia de miembros comunes. La revisión queda cerrada para ese foco: cuentas reales de cuatro miembros y las 11 rutas de Pedro en escritorio y móvil, con estados, flujos y capturas descritos en la auditoría.
- Se actualizó `docs/ux-ui/AUDITORIA-VISUAL-2026-12-03.md` para que las rutas autenticadas de operador queden explícitamente postergadas y no bloqueen este objetivo. Las propuestas visuales continúan pendientes de aprobación; no se convirtieron en reglas ni en cambios de interfaz.

### 189. Phrase barter acceptance from the recipient's perspective

- When the member accepting a barter sees that event, the message now names
  the proposer and describes the member's own item and the offered item. The
  confirmation guidance uses smaller text and more separation. The other
  participant's wording and all transaction behavior remain unchanged.
- Web lint passed with an existing unrelated hook warning; an isolated
  root-base production build passed. Staging `/messages` and its JS/CSS
  returned 200. Previous index:
  `/srv/limen/backups/barter-accepted-copy-20261204-000416/index.html`.
  Authenticated visual review remains pending.

### 190. Restore the integrated acceptance wording in staging

- A concurrent staging deployment replaced the index with an older build that
  omitted the acceptance text from commit `7e04c45`. Confirmed the reported
  event belongs to the accepting member, rebuilt the integrated HEAD and
  republished it. The JavaScript served by `/messages` now contains the new
  wording; the main JS and CSS return HTTP 200 with correct content types.
- Previous index: `/srv/limen/backups/barter-integrated-20261204-000637/index.html`.
  A browser refresh is needed to load the new build; authenticated visual
  verification remains pending. Coordinate future builds between agents to
  avoid replacing each other's changes.

### 191. Aprobar directivas compositivas y completar etapas A y B

- Se incorporaron en `DESIGN.md` y `docs/ux-ui/UX-UI-STANDARD.md` los principios aprobados: tokens como vocabulario; espaciado como guía; composición según la tarea; menos contenedores automáticos; jerarquía, proximidad, espacio negativo y equilibrio óptico; transiciones naturales con movimiento reducido; y composición flexible al reutilizar componentes. El backlog UX/UI aclara que A/B están aprobadas y desplegadas, mientras C–E esperan revisión del propietario.
- **A, correcciones objetivas:** las acciones de transacciones se apilan en móvil; navegación de idioma y marcadores tienen nombres accesibles que incluyen su etiqueta/cantidad visible; Cuenta recupera su nivel de encabezado; Mensajes expone un h1; Favoritos sin sesión presenta contexto y una salida; y el pie dejó de cubrir el contenido desplazable. Evidencia antes/después en `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-a/`.
- **B, Inicio y mapa:** el mapa ocupa el lienzo disponible detrás de categorías; el panel desktop flota y limita su altura; las etiquetas no se truncan de forma mecánica; en móvil las categorías se descubren mediante resumen y chips horizontales; búsqueda y acciones se ordenan en dos filas. Se probaron selección de categoría, mapa de calor, posición y minimización del panel. La revisión inicial encontró un acoplamiento derecho visualmente incorrecto; se corrigió en `52530c5` y se volvió a desplegar y comprobar.
- **Pruebas:** `npm run typecheck --workspace web`, `npm test --workspace web` (17 pruebas) y `npx eslint apps/web/src/components/limen-map/limen-map.tsx` pasaron. `npm run lint --workspace web` no tuvo errores y conserva un warning previo no relacionado en `apps/web/src/data/page-blocks.tsx:265`. El build aislado con `VITE_BASE=/` pasó; queda el aviso existente de chunk MapLibre grande.
- Playwright/Chromium observó staging autenticado como Pedro en 1440×1000 y 390×844, tema claro y oscuro. En las cuatro combinaciones axe informó 0 violaciones, 43 reglas pasadas y 2 incompletas; consola y errores de página: 0. Se observaron e interpretaron las imágenes, incluidos estados expandidos, selección, calor, dock derecho y panel minimizado. Capturas comparativas y lectura crítica en `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-b/README.md`; reportes, trazas y videos completos permanecen en artefactos locales ignorados.
- Despliegue estático inicial a CT108, sin cambios de API, base de datos ni datos de miembros. El webroot anterior quedó respaldado en `/srv/limen/backups/refinement-stage-b-final-20261204-0005/www`; la primera iteración B también se conserva en `/srv/limen/backups/refinement-stage-b-20261204-0000/www`. No se borraron respaldos. El build limpio inicial era `52530c5` (index SHA-256 `b5e5d8ebdad234046ebee37b53b97402b4dc1a88fee9db94d81210850aace3ef`). Después de una publicación concurrente, se volvió a servir el HEAD integrado `7e04c45`, que conserva B; su index activo tiene SHA-256 `83f3b7f0985133a52556f899f7223f55c9a4140a8f9e66d0b8ee3041eac248cf`. Chromium volvió a observar el mapa en ese bundle el 4 de diciembre a las 03:11 UTC: el mapa y el panel refinado siguen visibles, 0 violaciones axe y 0 errores JavaScript. La sesión guest registra un 401 de consulta de sesión `/api/auth/me`, patrón ya documentado en la auditoría inicial.
- El cambio local previo que reduce `radius * 1.5` a `radius` en dos líneas de `apps/web/src/components/limen-map/limen-map.tsx` se mantuvo fuera de estos commits y del build desplegado.
- **Punto de revisión:** A/B terminadas en staging. Detener cambios de interfaz aquí y esperar la evaluación visual del propietario antes de abordar C (detalle/perfil), D (publicaciones, transacciones y Mensajes) o E (Cuenta/Oportunidades/estados vacíos). Administración y Flutter siguen fuera del alcance.

### 192. Refinar el detalle de publicación y el perfil del vendedor

- Se observó el detalle de una publicación real de Pedro como María en `1440×1000` y `390×844`, ambos temas. La tarjeta dejó la altura máxima fija y el cuerpo con scroll interno; ahora su alto responde al contenido, el conjunto se centra en el espacio disponible y la imagen, descripción, precio y acciones forman una sola secuencia. Se quitó el divisor que separaba precio y acción. En `320×800` el título y los cuatro controles envuelven sin desborde.
- En `/vendors/2`, `ListingCard` usa la densidad mediana `rg`, limitando la descripción repetitiva a dos líneas y dejando visible “Ver publicación”. El grid mantiene tres columnas en desktop y una en móvil. En la fixture observada, la altura total bajó `4334→3554` px desktop y `12155→9915` px en móvil de 390 px, cerca de 18 %. La cuadrícula sigue siendo un patrón local de catálogo, no una regla nueva.
- La interacción perfil→detalle→cerrar reveló que el cierre volvía a Inicio. `ListingDetailLink` conserva ahora el origen `/vendors/...`; la prueba real retorna al perfil original. Se abrieron los diálogos de mensaje, trueque y reporte en móvil sin enviar.
- Chromium/axe: detalle y perfil en `1440/390`, claro/oscuro: 0 violaciones por combinación; los diálogos también dieron 0. Ancho de 320 px: 0 violaciones en las dos vistas. Consola y errores de página: 0 para sesiones autenticadas. axe dejó 1 regla incompleta en vistas y 2 en diálogos, resumidas en los artefactos locales. La lectura estética y comparativas están en `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-c/README.md`.
- Typecheck, ESLint de los tres archivos modificados y 17 pruebas web pasaron. El build limpio `VITE_BASE=/` pasó con el warning habitual de MapLibre. Cambios en `5d73337`, `91ebabc`, `6801659`.
- Staging CT108 se respaldó antes de cada despliegue: `/srv/limen/backups/refinement-stage-c-20261204-1059/www`, `/srv/limen/backups/refinement-stage-c-balance-20261204-1101/www` y `/srv/limen/backups/refinement-stage-c-navigation-20261204-1106/www`. No se alteraron datos, base de datos ni API. El index activo coincide byte a byte con el build limpio del commit `6801659`, SHA-256 `9af8b4b3927d253fdbf8665f4a27e30892c7067f164c21dc01cf74e514987012`.
- La propuesta y la mejora están documentadas en [comparativas C](ux-ui/evidencias/refinamiento-2026-12-03/etapa-c/README.md). La etapa queda desplegada para revisión del propietario. Detener aquí: D no comenzó y espera la evaluación visual de C. Administración y Flutter siguen fuera del alcance.

### 193. Refinar Mis publicaciones, Transacciones y Mensajes (etapa D)

- Como miembro de prueba en staging observé antes las tres vistas en escritorio y móvil, tema claro y oscuro. El encabezado de Mis publicaciones competía y se quebraba en móvil; Transacciones repetía tarjetas de igual peso; los eventos de trueque en Mensajes parecían otra conversación en cajas. axe encontró además texto temporal de contraste insuficiente dentro de una burbuja propia.
- Redistribuí el encabezado móvil de Mis publicaciones en franjas breves y reduje la huella del mapa/recuento, manteniendo sus nombres accesibles. Se conservaron listado, formatos, orden, refinado y acciones existentes. Tras la devolución del propietario, concentré Transacciones en una columna centrada y equilibrada verticalmente en desktop. Conservé las pastillas de estado pedidas, ordené fecha y enlace a la derecha en una misma línea y corregí un selector `first:pt-0` que anulaba el espacio superior de cada artículo; ahora solo el primer registro lo omite y los demás mantienen 16 px respecto del divisor. Los eventos informativos en Mensajes usan una marca lateral de timeline, mientras los que tienen acciones mantienen su superficie. Ajusté el color del texto temporal en las burbujas propias. No se añadieron directivas globales.
- Probé el cambio de formato y el filtro de publicaciones; abrí desde una transacción `/messages?contact=5`. No mandé mensajes, no confirmé/cancelé trueques o transacciones, y no edité, pausé ni reactivé publicaciones.
- **Automatización y juicio visual por separado:** Chromium/axe recorrió las 12 combinaciones ruta × viewport × tema sin violaciones reportadas al final. Quedaron 1–3 reglas incompletas por pantalla para juicio manual. Consola y errores de página: 0. La revisión visual directa confirma mejor jerarquía de publicaciones, aproximadamente 13 % menos altura en la muestra de Transacciones (1180→1027 px) y clara diferencia entre mensajes escritos y eventos de estado. Capturas antes/después e interacciones: `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-d/README.md`.
- Typecheck, ESLint dirigido, 17 pruebas web y producción `VITE_BASE=/` pasaron. Build mantiene el aviso existente de chunk MapLibre. Una primera comprobación post despliegue detectó el prefijo erróneo `/demo/`; se reconstruyó en `/`, se respaldó también el webroot intermedio y la inspección final en staging da 0 errores. SHA-256 activo de `/srv/limen/www/index.html` tras conservar las pills, alinear acciones y corregir espaciado: `d5af10450ea3a2c7726b2fc855e37ea16336a61aab69b81b357cf2697313b5d0`.
- Backups íntegros, sin eliminar anteriores: `/srv/limen/backups/refinement-stage-d-20261204-1123/www`, `/srv/limen/backups/refinement-stage-d-basefix-20261204-1127/www`, `/srv/limen/backups/refinement-stage-d-iteration-20261204-1132/www` y `/srv/limen/backups/refinement-stage-d-final-20261204-1140/www`, `/srv/limen/backups/refinement-stage-d-release-20261204-1147/www` y `/srv/limen/backups/refinement-stage-d-transactions-pass2-20261204-1154/www`, `/srv/limen/backups/refinement-stage-d-transactions-pass3-20261204-1202/www`, `/srv/limen/backups/refinement-stage-d-transactions-pass4-20261204-1212/www` y `/srv/limen/backups/refinement-stage-d-transactions-pass5-20261204-1220/www`, `/srv/limen/backups/refinement-stage-d-transactions-spacing-20261204-1235/www`, `/srv/limen/backups/refinement-stage-d-transactions-review-20261204-1245/www` y `/srv/limen/backups/refinement-stage-d-transactions-finalstyle-20261204-1254/www`. No hubo cambio de API, base de datos ni producción. Etapa D queda desplegada para evaluación del propietario; detener aquí y esperar devolución antes de E. Administración y Flutter siguen fuera de alcance.
- Commit de código, interfaz y capturas comparativas: `d9d5d61` (`refine member activity screens (stage D)`).
- Revisión visual solicitada por el propietario y segunda pasada de Transacciones: `1120447` (`rebalance transactions page after visual review`). Se volvió a comprobar el enlace a Mensajes y las cuatro variantes visuales.
- Revisión final de espaciado en divisores, conservando las pills y la alineación derecha preferidas por el propietario: `0063c05` (`keep transaction status pills and tune row spacing`).

### 194. Etapa E: aligerar Cuenta

- Tras observar Cuenta en staging, se reemplazaron tarjetas anidadas por secciones con encabezados y divisores, y el estado sin intereses por texto. Se preservaron formularios, controles, privacidad y lógica de Push. La evidencia comparativa y el alcance están en `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-e-cuenta/README.md`.
- Chromium en desktop/móvil, claro/oscuro: axe 0 violaciones, 1 regla incompleta, 0 errores de consola o de página; se interactuó con campos sin guardar. Typecheck, ESLint dirigido, 17 pruebas y build aislado pasaron. Backup previo `/srv/limen/backups/refinement-stage-e-account-20261204/www`; index SHA-256 `c26a72dfcf42aae247e3c18aa36772a807036514b8c7019ca2c0fd5a70230102`. Oportunidades y otros vacíos esperan revisión de esta entrega.

### 195. Etapa E: composición de ofertas y estado vacío

- Tras revisión de Cuenta, se aligeró `/opportunities`: sección de ofertas con encabezado y divisor, y ausencia de ofertas sin caja anidada. Se conserva el concepto de Push, acceso a Cuenta y formulario de oferta. Se abrió y cerró el formulario sin enviar. Evidencia en `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-e-ofertas/README.md`; falta inspección de una oferta recibida con datos.
- En Chromium, desktop/móvil y ambos temas: axe 0 violaciones y una regla incompleta; consola y errores de página 0. Typecheck, ESLint dirigido, 17 pruebas y build aislado pasaron. Backup `/srv/limen/backups/refinement-stage-e-offers-20261204/www`, index staging SHA-256 `3f2391e8e9de8f1e3c650585108f3eefe76938ca91be8ef57db723719d80a953`. Esperar evaluación de este incremento antes de cambiar otros estados vacíos.

### 196. Etapa E: estado vacío de Mis reportes

- Se observó `/my-reports` sin actividad y se quitó el marco del mensaje vacío. Se ocultó la paginación cuando ambas direcciones son imposibles; si existe página anterior o siguiente, se conserva. Evidencia: `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-e-reportes/README.md`. La paginación con datos reales no se verificó en esta corrida.
- Desktop/móvil y ambos temas: axe 0 violaciones y una regla incompleta; consola y errores de página 0. Typecheck, ESLint dirigido, 17 pruebas y build aislado pasaron. Backup `/srv/limen/backups/refinement-stage-e-reports-20261204/www`, index staging SHA-256 `97117efd7e2b4d4ac60ff0ee7a9a7032954558202e52c4caa8f46e671a20c9c8`. Esperar evaluación antes de modificar otros vacíos.

### 197. Etapa E: estado vacío de sesiones de la app

- Se observó `/my-devices` con una cuenta sin sesiones móviles. El mensaje de ausencia se integró como texto sin marco; se conservó la explicación de revisión y revocación. No se observaron sesiones existentes ni se revocó ninguna. Capturas: `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-e-sesiones/README.md`.
- Desktop/móvil y ambos temas: axe 0 violaciones y una regla incompleta; 0 errores de consola o página. Typecheck, ESLint dirigido, 17 pruebas y build aislado pasaron. Backup `/srv/limen/backups/refinement-stage-e-devices-20261204/www`, index staging SHA-256 `f8635dd0a2da5942830a6db06785575440f79d061f6ee73f31d565a1d9bfe117`. Esperar evaluación antes de otro incremento.

### 198. Etapa E: Invitaciones y espacio en staging

- Se aligeró `/my-invites` con secciones y divisor, manteniendo límite, caducidad y aclaración de entrega del enlace. Se escribió en el campo sin crear invitaciones. No se inspeccionó el historial con datos. Evidencia: `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-e-invitaciones/README.md`.
- Chromium desktop/móvil y ambos temas: axe 0 violaciones, una regla incompleta y 0 errores de consola/página. Typecheck, ESLint dirigido, 17 pruebas y build aislado pasaron. Backup `/srv/limen/backups/refinement-stage-e-invites-20261204/www`, index staging SHA-256 `58730655342260e20fbe30e5211fb4266d6b4bd02471d9aa3ad09d4dffa4df2e`.
- El disco raíz llegó al 100 % durante el primer intento de respaldo, sin desplegar. Con autorización expresa del propietario se eliminaron once copias intermedias de frontend de etapa D (desde `refinement-stage-d-20261204-1123` hasta `refinement-stage-d-transactions-review-20261204-1245`) y el respaldo incompleto de este intento. Se conservaron el último respaldo D, los recientes de E y las copias de base de datos. Tras el despliegue quedaron aproximadamente 1,2 GiB disponibles. Las referencias históricas a respaldos eliminados en la sección 193 registran su existencia pasada.

### 199. Etapa E: Favoritos y filtro vacío

- En `/favorites`, el encabezado móvil superponía título y controles. Se aplicó la distribución compacta y se corrigió el mensaje de filtro sin coincidencias para que no indique erróneamente ausencia total de favoritos. El filtro y su limpieza se probaron con una cuenta con un favorito; el caso sin favoritos no se observó en esta corrida. Evidencia: `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-e-favoritos/README.md`.
- Desktop/móvil y ambos temas: axe 0 violaciones y dos reglas incompletas; 0 errores de consola/página. Typecheck, ESLint dirigido, 17 pruebas y build aislado pasaron. Backup `/srv/limen/backups/refinement-stage-e-favorites-20261204/www`; index staging SHA-256 `62049c988d5bfb0313ca704d0d61dee1e112afa55ef8d8af3bc38003d461c3bb`. El disco raíz quedó aproximadamente con 1,1 GiB libres.

### 200. Consolidar el alcance de la etapa E

- Tras las entregas incrementales de Cuenta, ofertas, reportes, sesiones, invitaciones y Favoritos, se actualizó el seguimiento de la auditoría, el estándar, el resumen y el backlog. La síntesis `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-e/README.md` reúne enlaces a las comparativas y enumera estados con datos que no pudieron observarse; no se han creado datos para simularlos ni añadido nuevas reglas de diseño.
- Las verificaciones y hashes de cada despliegue permanecen en las secciones 194–199. Se observaron también las cinco rutas con Pedro en móvil, sin encontrar los estados con datos pendientes; axe reportó 0 violaciones en esas cinco capturas. No se realizó un nuevo despliegue por esta actualización documental. Pendientes: observación de ofertas, sesiones e invitaciones con datos, Favoritos vacío y paginación real de reportes; teclado/zoom/lector y operador requieren una ronda específica.

### 201. Unificar exploradores de publicaciones, transacciones y favoritos

- A pedido del propietario, se dio mayor peso al título de Mis publicaciones, se volvió explícito el botón Mapa al comienzo y se alineó Favoritos con esa cabecera. Transacciones adopta el explorador con recuento, búsqueda, orden por fecha, listas/tarjetas y paginación, conservando pills y enlace a conversación. Su API no provee imágenes para una vista de fotos. Para que filtro y orden cubran todo el historial se recuperan todas sus páginas; esto puede aumentar el tiempo inicial con muchos registros.
- Revisión visual en desktop/móvil, pruebas interactivas de búsqueda, orden, formatos y acceso a conversación; axe 0 violaciones en diez capturas, 1–3 reglas incompletas, sin errores de consola/página. Typecheck, ESLint dirigido, 17 pruebas y build aislado pasaron. La carga con más de 50 transacciones no se comprobó con datos reales. Evidencia y backups: `docs/ux-ui/evidencias/explorador-miembro-2026-12-04/README.md`. Index staging `377b788fe86815ea3d5a9ed6a72c0e212a360646b3c675645612130541dd0004`.

### 202. Revisión del propietario y próximos pasos

- El propietario revisó y aprobó la unificación de Mis publicaciones, Transacciones y Favoritos de la sección 201. No hay un objetivo activo registrado en la sesión actual. Las comprobaciones aún pendientes y sus límites siguen documentadas en `docs/ux-ui/evidencias/refinamiento-2026-12-03/etapa-e/README.md` y la sección 201. No se realizó un despliegue adicional.
