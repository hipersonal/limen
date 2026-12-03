# Limen API

The Django + [django-ninja](https://django-ninja.dev) backend. It serves the
operator panel (`apps/web` under `/admin`), the public site, and the mobile
client. Everything is JSON under `/api/`; Django's own admin lives at
`/django-admin/`.

To run it, follow the [repository README](../../README.md#quick-start). To
deploy it, see [docs/DEPLOYMENT.md](../../docs/DEPLOYMENT.md). This page is for
people changing it.

## Layout

| Package | What it owns |
| --- | --- |
| `accounts/` | Users, invites, password sign-in for members, TOTP for operators, registration and shared rate limits. `auth.py` holds the auth classes every endpoint uses; `security.py` the session mechanics; `throttling.py` the database-backed limits. |
| `layouts/` | Operator-composed page layouts: draft and published block lists. `blocks.py` is the authoritative block catalog. |
| `listings/` | What people post: a listing and its photos (`images.py` validates and re-encodes every upload; `rules.py` validates the fields). Photos are stored in the database. |
| `server/` | The deployment's identity: name, branding, cities, locality, map tiles. Served to clients by `GET /api/server`. |
| `config/` | Settings, the URL composition root, the Django admin site. |
| `instance/` | Empty in Limen. A deployment adds its own backend code here ([docs/INSTANCES.md](../../docs/INSTANCES.md)). |

Each app has the same shape: `models.py`, `schemas.py` (the API contract),
`api.py` (a router), `tests*.py`, and `migrations/`.

The category directory at `GET /api/market/categories` returns counts and
distinct tags from published listings. Tag totals are grouped in SQL from the
`ListingTag` projection; `Listing.tags` remains the compatible source field.
Category filters also retain legacy primary slugs while resolving secondary
assignments through an indexed candidate-ID subquery, avoiding a join and
deduplication across the full listing feed.
The migration backfills existing listings and model saves/editor updates keep
the projection synchronized. Apply pending migrations before serving code that
queries this table. Reverse matching of member needs uses the same index to
narrow tagged listing candidates before checking approximate distance; offers
without tags remain eligible. Offer-interest subscriptions have a matching
`MarketInterestTag` projection; migration `listings.0022_marketinteresttag`
backfills it, and saves keep it current. Direct-offer matching narrows tagged
interests in SQL while preserving untagged interests. Explicit community Push
fan-out collects compatible interest holders in batches and checks blocks and
preferences in SQL, avoiding one set of round trips per recipient. Ordinary
listing creation and editing do not notify interest holders.
`MarketNeedTag` and `MemberCapacityTag` similarly index demand and declared
capacity tags; migration `listings.0023_marketneedtag_membercapacitytag`
backfills both, and tag changes keep them synchronized. Reverse-push and
capacity matching use these projections to prune incompatible candidates.

## How a request is routed

`config/urls.py` is the **composition root**. Each app exposes a `Router`, and
`config/urls.py` mounts it:

```python
api.add_router("/layouts", layouts_router)
api.add_router("/server", server_router)
```

The `NinjaAPI` instance itself is created in `accounts/api.py`. Apps never
import each other's routers; wiring happens only in `config/`, so an app can be
read, tested and changed on its own.

## Authentication rules

Use these and nothing else. The mistakes they prevent are easy to make and
quiet.

| The endpoint… | Use |
| --- | --- |
| is public and only reads | no `auth=`. It carries no cookie and no CSRF dependency, on purpose: a cross-origin client needs exactly that. |
| is public and changes something (login, register) | `csrf_cookie_auth` from `accounts/api.py`, so ninja still runs the CSRF check. |
| needs a signed-in user | `session_auth` from `accounts/auth.py` |
| is for operators | `superuser_auth` from `accounts/auth.py` |

`POST /auth/token` is the deliberate exception to the public-write rule: it
accepts member credentials and returns a short-lived bearer credential, but it
does not create a browser session or accept cookies. It shares the same
account/address login throttles as `/auth/login`, refuses staff/superuser
accounts, returns `Cache-Control: no-store`, and stores only a SHA-256 digest
of the random token. `POST /auth/token/logout` revokes the presented token.
Member endpoints accept either the verified web session or this bearer token;
operator endpoints continue to require a TOTP-verified web session. Token
lifetime is configured with `LIMEN_MOBILE_TOKEN_TTL_DAYS` (1–90, default 30).
Send credentials and tokens only over HTTPS. Native Flutter clients do not use
browser CORS; a future Flutter Web client needs a separately designed exact
origin allowlist before cross-origin access is enabled.
Schedule `uv run python manage.py cleanup_mobile_tokens` daily; revoked or
expired rows are retained for 30 days before pruning.

Members can list active mobile sessions at `GET /auth/me/tokens` and revoke an
owned session with `DELETE /auth/me/tokens/{id}` from a web session or another
mobile session. The API never returns a token secret in this list. A member may
have up to ten active tokens by default; configure
`LIMEN_ACTIVE_MOBILE_TOKENS_PER_MEMBER` (1–50) per instance. At the limit, the
member can revoke an old session and sign in again.

Members can view, create and revoke their own invitations through
`GET/POST /auth/me/invites` and `DELETE /auth/me/invites/{id}`. The default is
three invitations per member in a rolling 30-day window, including invitations
already used or revoked; set `LIMEN_MEMBER_INVITES_PER_30_DAYS=0` to disable
this feature (allowed range: 0–50). Invite relationships are recorded through
the existing `Invite.created_by` and `Invite.used_by` fields. Links expire
after seven days, and the instance does not send invitation email.
Registration claims an invite with a conditional update in the same database
transaction that creates the member, so concurrent requests cannot redeem one
single-use token twice. Short SQLite table-lock collisions are retried after
the transaction rolls back. If two invites race to register the same email,
the losing request returns `email_taken` and leaves its invite pending.
Member invite quota counting and creation also run under the same locked-member
transaction; SQLite table-lock collisions retry that transaction before any
new invitation is committed.

**Never use ninja's `django_auth`.** It accepts any authenticated Django
session. The classes in `accounts/auth.py` require a verified password session
for members and a completed TOTP step for privileged accounts.

Failed password, registration and TOTP attempts use database-backed windows
shared across sessions and workers. Account identifiers and network addresses
are HMACed before storage. Configure the `LIMEN_*_FAILURES_*` and
`LIMEN_*_RATE_WINDOW_SECONDS` settings in `.env.example` per community. By
default the limiter uses Django's direct `REMOTE_ADDR` and ignores forwarded
headers. SQLite shared-cache table-lock collisions during throttle reads,
failure recording, successful-login cleanup, member invite quota enforcement,
mobile-token quota enforcement and the login session step are retried; other
database errors are not hidden.
Set `LIMEN_TRUSTED_PROXY_CIDRS` to every trusted proxy hop between
Gunicorn and the client, and only when those proxies append `X-Forwarded-For`
correctly. If Apache proxies locally to Gunicorn, its loopback address is also
a hop. Run `uv run python manage.py cleanup_auth_throttles` daily to prune keys
idle for 30 days.

In production (`DJANGO_DEBUG=0`), Django adds an HSTS header to HTTPS responses
with a one-year max age by default. This instance-level default can be changed
with `DJANGO_SECURE_HSTS_SECONDS`; use `0` to disable it. Subdomains are not
included. Static files served directly by a reverse proxy need the same header
at that proxy if HSTS should cover the entire web app before its first API call.

Errors are `{"detail": "<machine_readable_code>"}` (`accounts.schemas.ErrorOut`).
Return a short snake_case code a client can switch on, not a sentence.

## Marketplace API

| Endpoint under `/api` | Contract |
| --- | --- |
| `GET /listings` | Backward-compatible public published feed. Filter by `city` and `category`, and use `limit` (maximum 50) and `offset`. Returns a bare list. |
| `GET /market/listings` | Public search with `city`, `category`, `kind` (`goods` or `services`), `query`, `mode`, optional `lat`/`lng`/`radius_km`, `sort`, `limit` and `offset`. Returns `items`, `total`, and stable next-page metadata. Page size is at most 200 and radius at most 50 km. Radius matches use the same approximate grid centers exposed publicly. |
| `GET /market/listing-density` | Public city/category/text-filtered heatmap points aggregated into the same approximate grid cells used in listing responses. Returns a count per public cell without individual listing records or exact coordinates. |
| `GET /market/categories` | Active instance categories with real published-listing counts and tags ranked by the number of published listings carrying each tag. Hidden listings do not contribute. |
| `GET/PUT /market/categories/admin` | Superuser category catalogue, including inactive entries. Saving replaces active state and ordering; omitted slugs become inactive. |
| `GET /listings/{id}` and `GET /listings/{id}/images/{image_id}` | Public detail and versioned photos for published records. |
| `POST /listings` | Authenticated creation with multipart fields and up to six photos. Service listings may include a 240-character `service_details` note for arrangement, schedule or delivery context; it is empty on goods and remains optional for older clients. |
| `GET /listings/{id}/edit`, `POST /listings/{id}/edit` | Owner-only edit data and update. The multipart `photo_order` is a JSON array of existing positive image IDs and negative, one-based upload positions. Updates are atomic. |
| `PATCH /listings/{id}/location` | Update just the location of an owned, published listing. |
| `PATCH /listings/{id}/availability` | Owner-only reversible pause/reactivation (`{"paused": true|false}`); owner pause is independent of moderation hide state. |
| `GET /listings/{id}/owned-images/{image_id}` | Owner-only photos, including hidden listings. |
| `DELETE /listings/{id}` | Delete a listing as its owner or a superuser. |
| `GET /market/sellers/{seller}` | Public seller profile and up to 50 published listings. |
| `GET /market/my-listings` | The session user's listings, including hidden and owner-paused records, with offset pagination. |
| `GET /market/favorites/page` | Private, server-side search and pagination of the session user's published favorites (default 24 items, maximum 200; supports text refinement and newest/oldest/price ordering). |
| `GET /market/favorites` and `GET/PUT/DELETE /market/favorites/{id}` | Backward-compatible favorites list (first 100 items), saved state, add and remove. The web app uses the paginated route. |
| `GET /market/blocks`, `GET/PUT/DELETE /market/blocks/{member_id}` | Members can privately list, silence or un-silence another active member. A silence is mutual for direct messages, new barter requests and opportunity notices; existing listings and history remain. |
| `GET /market/messages` and `POST /market/messages/{listing_id}` | Backward-compatible flat inbox (up to 100 messages) and message or reply submission. |
| `GET /market/messages/conversations`, `GET /market/messages/conversation-list`, `GET /market/messages/conversations/{participant_id}` | Private inbox grouped by the other participant, with unread count and latest message per contact. The legacy summary route remains capped at 100; the web inbox uses `conversation-list` pages (default 50, maximum 100, with `offset`). Chronological thread pages use `before_id` and `limit` (default 50, maximum 100). Message snapshots retain the listing title even when the listing is later removed. |
| `GET /market/unread-count`, `PUT /market/messages/{id}/read` | Private count of unread incoming listing messages and recipient-only read acknowledgement. The web inbox acknowledges an incoming message when its bubble becomes visible. |
| `POST /market/messages/{id}/reports`, `/market/barters/messages/{id}/reports`, `/market/opportunity-messages/{id}/reports` | Participant-only report of a private message in the listing, barter or need conversation. The daily report quota is shared with listing reports. |
| `GET /market/message-reports/admin`, `POST /market/message-reports/{id}/admin` | Superuser-only message moderation, showing only the reported message and minimal context. Hide/dismiss/restore actions are audited; restore reverses only this report's hide. |
| `GET/POST /market/needs`, `GET /market/needs/page`, `POST /market/needs/{id}/close` | A member's private need requests, matching on creation, and owner-only closure. Needs expire after a member-selected 1–30 days; matching uses compatible published goods/service listings and explicit capacities, exchange mode, category, optional tags, city and approximate public-grid distance. The legacy GET remains a list capped at 100; `/page` accepts `offset` and `limit` (1–100) and returns `items`, `offset`, `limit` and `next_offset`. |
| `GET/POST /market/capacities`, `GET /market/capacities/page`, `PATCH /market/capacities/{id}/active` | A member's private, explicit goods/service capacities, exchange mode and pause/reactivation controls. Active capacities receive compatible open needs; creation is limited per member per rolling 24 hours (`429 opportunity_capacity_rate_limited` when exceeded). The legacy GET remains a list capped at 100; `/page` returns bounded pages. |
| `GET/POST/DELETE /market/interests`, `GET /market/interests/page`, `PATCH /market/interests/{id}/active` | Private member interests for direct Push by type, exchange mode, category, optional tags, city and approximate-area radius. The profile owns these filters. At most the configured number may be stored per member. The legacy GET remains a list capped at 100; `/page` returns bounded pages. |
| `GET/PUT /market/opportunity-preferences` | Reception opt-in and compatibility settings. Active interests plus `receive_offers` gate direct Push. `receive_listing_matches`, `receive_community_offers` and its radius remain for compatibility with historical/reverse matching; broad map-area offers are not used for new direct-offer delivery. Preference changes serialize with matching so an opt-out cannot recreate a pending notice. |
| `POST /market/push`, `GET /market/push/received`, `POST /market/push/{notice_id}/ignore`, `POST /market/push/{notice_id}/respond` | The offerer explicitly sends a standalone offer or reuses an active listing. The server matches opted-in members by active interests, goods/services, exchange mode, category, tags, city and approximate distance. Recipients see only their own notices and may dismiss or respond once; a response starts a private Messages thread. Delivery is deduplicated, blocked pairs are excluded, and the shared rolling 24-hour cap applies. The sender receives no recipient identities or count. |
| `GET /market/opportunities`, `PUT /market/opportunities/{id}/read` | A private inbox endpoint for open need matches. Notices deduplicate per recipient/need; delivery is capped per rolling 24 hours. The GET accepts `offset` and `limit` (1–100); its default first page remains a list of up to 100 notices. Only delivered notices can be acknowledged as read. |
| `GET /market/offers` | Compatibility endpoint for previously delivered listing notices. New direct Push uses `/market/push/received`; ordinary listing publication no longer queues offers here. No external push channel is used. |
| `GET/POST /market/needs/{id}/messages`, `PUT /market/needs/{id}/messages/{message_id}/read`, `PUT /market/needs/{id}/messages/read` | Private replies between a requester and a member matched to that need. A pending match does not authorize a first contact until its notice is delivered; existing conversations remain readable after a need closes. Participants are checked on every read and write. Only the recipient can acknowledge messages; acknowledgements are idempotent, and the bulk endpoint accepts a visible-message cursor. |
| `GET /market/messages/conversations/{participant_id}/opportunity-messages` | Chronological, paginated need discussions for one contact. Hidden or blocked-member discussions are excluded; read state is returned for each message. These messages share the conversation contact and unread-count endpoints with listing and barter conversations. |
| `GET /market/listing-transactions/conversations/{participant_id}` | Private paginated history of seller-reported listing closures for a contact. The timeline is ordered oldest first and includes participant-attributed events and read state. |
| `POST /market/listing-transactions/listings/{listing_id}` | Seller reports a cash sale or service fulfillment from an existing listing-linked conversation. The listing is reserved while the buyer responds; barter-only listings must use the barter flow. |
| `POST /market/listing-transactions/{id}/actions` | Buyer confirms or reports that the operation did not happen; the seller may cancel a pending report. Confirming hides a one-time listing from discovery; ongoing listings remain available. |
| `PUT /market/listing-transactions/events/{id}/read` | Participant-only acknowledgement for a visible listing-transaction event; unread activity contributes to the shared message badge. |
| `GET /market/barters`, `GET /market/barters/page`, `POST /market/barters/{listing_id}` | Private barter exchange history and creation of an offer using one of the member's published listings. The legacy GET remains a list capped at 100; `/page` accepts an optional `participant_id` plus bounded `offset`/`limit` and returns `items`, `offset`, `limit` and `next_offset`. Exchange records include participant-attributed lifecycle events. |
| `GET /market/my-transactions/page` | Private, unified, offset-paginated summary of the signed-in member's cash/service closures and barters, sorted by most recently updated. It identifies the other participant and the member's role without exposing conversation contents. |
| `POST /market/barters/{id}/offers`, `/actions/{accept\|reject\|cancel\|confirm}`, `/messages` | Counteroffers, explicit state transitions, bilateral completion confirmation and participant-only negotiation messages. Accepting reserves each one-time listing in the agreed pair; cancelling releases those reservations; bilateral completion marks those listings sold. Ongoing listings remain available. Conflicts return `barter_listing_unavailable`. Offers and lifecycle changes remain in exchange history. |
| `POST /market/listings/{id}/reports` | Authenticated members can privately report another member's published listing. One open report per member/listing; per-day submission limit is configurable. |
| `GET /market/my-reports` | Authenticated member's own merged, paginated listing/message reports and status only, with `private, no-store` caching. It omits message content, reviewer identity, reporter metadata and coordinates. |
| `GET /market/reports/admin?status=...`, `POST /market/reports/{id}/admin` | Superuser-only moderation queue with audit history. Reviewers may dismiss, hide or restore listings; restore only reverses a hide performed by that report. |
| `GET/PUT /auth/me/map-origin/{city}` | Read or save the signed-in user's search center for a configured city. Reads return `{"point": null}` if unset and use `Cache-Control: private, no-store`. The API resolves ownership from the session. |
| `GET /dashboard` | Operator-only counts of users, published listings, published service offers (`kind=services`), active invitations, and recent published listings. |

Undelivered notices for needs that were closed or expired can be inspected with
`python manage.py cleanup_opportunity_notices`. It is report-only by default;
add `--execute` to delete those rows. Delivered notices are retained as
history. This command is intentionally not scheduled until a notification
retention policy is defined.

Needs, capacities and offer interests accept an optional `mode` (`pesos`,
`trueque` or `both`). `both` matches either individual mode. Omitting the field
defaults to `both` for older clients, and migration
`listings.0028_opportunity_exchange_modes` backfills existing records with the
same behavior.

Public payloads with a location return the deterministic center of an
approximately 300 m grid cell and `location_radius_m: 225`. See
[`listings/privacy.py`](listings/privacy.py). The exact saved point is still
available for the owner through the private editing API, with `no-store` on
the read paths. The map search center is a separate preference and is never
included in public listing or seller responses. Photos are re-encoded to JPEG
and metadata is stripped before storage.

`GET /market/listings` first applies city, category, listing kind, text and exchange-mode
filters in the database. Geographic queries narrow candidates with the city
and coordinate index, then calculate exact distance against the public grid
center in Python so SQLite and PostgreSQL return the same privacy-preserving
results. The response page is bounded, but a dense 50 km search can still
require evaluating many bounding-box candidates; measure that path before
raising radius limits or adding database-specific geo infrastructure. The web
homepage feeds use this search in every layout and request 24 newest results
per page. Their optional 5/10 km radius is evaluated by the same server query.
The map can use the same search in a composed layout, not only when it fills
the whole page.
`GET /market/listing-density` is an aggregate read for map heatmaps. It scans
matching coordinate pairs in the application to apply the shared grid
rounding, then sends only cell centers and counts to the client. Benchmark this
aggregation on large catalogues before introducing background precomputation.
Text queries split on whitespace and require every term to match one or more
searchable fields; a term may match a different field from the others.
Categories are stored in `ListingCategory`, seeded by migration with the
existing web categories and any slugs already present in listings. Publication
accepts up to ten active categories per listing. `Listing.category` remains the
primary slug for older clients; `ListingCategoryAssignment` stores the complete
set and migration `listings.0024_listing_categories` backfills existing primary
slugs. Public search and deterministic matching include secondary assignments.
Deactivation preserves assignments on existing records, and owners may still
edit a listing without changing an inactive category. The authenticated admin
endpoint keeps configuration local to each instance and refuses to save a
catalogue with no active categories. Category tag aggregates read the indexed
`ListingTag` projection and include every assigned category; the compatible
`Listing.tags` JSON field remains the source of truth and model saves/editor
updates keep the projection synchronized. Apply migration
`listings.0021_listingtag` before deploying code that reads the projection.

Opportunity matching is deterministic: type and category must match; when both
sides supplied tags, at least one must overlap; city must match unless an offer
interest is configured for all cities; and when a member chose a point, the
other side's public approximate grid point must be inside the configured
radius. A city-wide need can match a located listing, while a located need does
not match a provider with no location. Exact listing, need and interest points
are never returned in notifications. Publishing a need or an active capacity
is the member's explicit request/supply signal. Existing listing owners receive
need matches only after enabling that preference. Direct community Push is
created only by an explicit offerer action at `POST /market/push`; it can
reference an active listing or store its own offer details. Active member
interests and the `receive_offers` preference determine eligible recipients;
the server checks kind, category, exchange mode, tags, city and approximate
public-grid distance. A regular listing remains in the marketplace without
silently notifying subscribers. Exact member and offer coordinates are not
returned in notices; blocks, deduplication and daily delivery caps apply.
Pausing/removing an interest or opting out removes undelivered Push notices
that no longer qualify; delivered history remains. The previous broad saved-map
area preference and old listing notices remain for compatibility/history but
do not receive new direct-offer deliveries. Need notices expire with their
request; a Push notice can be dismissed or answered once. All current need and
Push notices are delivered through the internal inbox. The configurable
`LIMEN_OPPORTUNITY_DAILY_LIMIT` (default 10) controls how many are delivered to
each member per rolling 24 hours across need and Push notices; pending notices
are delivered oldest first. Need, Push offer and capacity creation are limited
per member per rolling 24 hours by
`LIMEN_OPPORTUNITY_NEEDS_PER_DAY` and
`LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY` (default 10 each). Opportunity messages
are limited by `LIMEN_OPPORTUNITY_MESSAGES_PER_HOUR` (default 20). Saved
interest count is limited by `LIMEN_OPPORTUNITY_INTERESTS_PER_MEMBER` (default
20). These settings are deployment policy documented in `.env.example`; no external notification
provider is called. Barter negotiation messages use the independent
`LIMEN_BARTER_MESSAGES_PER_HOUR` limit (default 20); zero disables sending.
Listing reports are limited by `LIMEN_LISTING_REPORTS_PER_DAY` (default 5);
zero pauses report submissions while preserving operator access to existing
reports.

## Adding an endpoint

1. **Model**, if it needs storage: add it to the app's `models.py`, then
   `uv run python manage.py makemigrations <app>` and commit the migration with
   the model ([Migrations](#migrations)).
2. **Schema**: add typed request and response classes to `schemas.py`. Do not
   return a bare `dict` or `list[dict]`. These schemas become
   `/api/openapi.json`, which the Flutter client is generated from, and an
   untyped response degrades that client to `Map<String, dynamic>`.
3. **Validation lives on the server.** Check every value against an allowed set
   or range in Python, and reject with an `ErrorOut` code. A client is never
   trusted to have checked (`layouts/blocks.py` is the pattern).
4. **Router**: add the function to the app's `api.py`, with the right `auth=`
   from the table above and a `response=` that lists every status it can return.
5. **Mount it**, if the router is new, in `config/urls.py`.
6. **Test it** ([Tests](#tests)).
7. **Regenerate the clients** ([below](#keeping-the-clients-in-step)).
8. **Changelog**: add a line to [`CHANGELOG.md`](../../CHANGELOG.md), with an
  **Upgrade note** if a deployment has to act (a migration, a new variable).

## Tests

```bash
uv run python manage.py test               # everything
uv run python manage.py test server        # one app
uv run ruff check . && uv run ruff format --check .   # lint and format, as CI runs them
LIMEN_RUN_PERFORMANCE_TESTS=1 uv run python manage.py test \
  listings.tests.ListingSearchScaleTests --keepdb --verbosity 2
LIMEN_RUN_PERFORMANCE_TESTS=1 uv run python manage.py test \
  listings.tests.OpportunityMatchingScaleTests --keepdb --verbosity 2
```

Tests live next to the code in `tests.py` or `tests_<topic>.py`, as Django
`TestCase` classes.

For an operator-only endpoint, test every door, not just the happy path:

- anonymous → `401`
- signed in as a non-operator → `401`
- a Django session that never passed TOTP → `401`
- an operator, with `Client(enforce_csrf_checks=True)` and no token → `403`
- an operator, with the token → success, and the database changed as expected

Sign a test client in with `accounts.testing.force_sign_in(client, user)`.
`client.force_login` alone bypasses the API’s sign-in flow. The API refuses
those sessions, so reserve it for tests of that refusal.

The opt-in spatial-search benchmark creates 3,000 listings inside Django's
rollback-only test database, records elapsed time and SQL query count, and
checks the returned page. It never writes fixtures to the configured instance
database. `listings.tests.OpportunityMatchingScaleTests` checks matching needs
against 3,000 listings, one offer against 3,000 open needs, and 3,000 offer
interests and 3,000 capacities distributed across 150 members. All five
fixtures are opt-in locally with `LIMEN_RUN_PERFORMANCE_TESTS=1` and run in the
PostgreSQL 16 CI job, whose workflow also applies migrations to an ephemeral
database. It also exercises the PostgreSQL row lock that serializes concurrent
need and capacity creation against each member's daily quota. The concurrency
test is skipped on SQLite, which does not implement `SELECT FOR UPDATE`
semantics.
The CI job passed on the Merkado review branch on 2026-12-03: the API suite
passed on PostgreSQL 16 and all five performance fixtures completed. Results
are synthetic CI baselines, not measurements of a deployed instance.

## Migrations

`uv run python manage.py makemigrations --check --dry-run` runs in CI and fails
a pull request whose models changed without a migration. Beyond that:

- **One migration per change**, committed in the same pull request as the model.
  Name it for what it does (`0002_locality`), not `auto`.
- **Never edit a migration that has shipped in a release.** Deployments have
  already applied it. Add a new one.
- **Make upgrades safe to run on a live deployment.** A column rename or removal
  is two releases: add the new thing and write to both, then remove the old one
  later. Say so in the **Upgrade notes**.
- **Data migrations must be idempotent** and must not import the application's
  models or helpers. Use the historical models from `apps.get_model(...)`, so the
  migration keeps working after the code it was written against has changed.
- **Work on both SQLite and PostgreSQL.** Development and tests default to
  SQLite; Psycopg is available for deployments that choose PostgreSQL
  (`DATABASE_URL`). The PostgreSQL 16 CI job runs the API suite and five
  3,000-row search/matching fixtures. Check its result for each pushed change;
  local SQLite success alone does not prove PostgreSQL compatibility.

## Configuration

Settings are environment variables with safe development defaults;
[`.env.example`](.env.example) lists them all with their meaning. Misconfiguration
fails at boot with a sentence: the process refuses to start with `DJANGO_DEBUG=0`
on the public development secret key, or with debug on for a public host.
`manage.py check` also validates the deployment's city catalog
(`server/checks.py`); run `manage.py check --deploy` before a release.

Anything that varies per deployment (a name, a city, a tile host) must be a
setting or a database row, never a constant in the source. The test is: could
someone else deploy this without editing a tracked file?

## Keeping the clients in step

The API contract is `/api/openapi.json`. Two clients depend on it:

- **Flutter** is generated. With the API running (`npm run dev:api`), from
  `apps/flutter`:

  ```bash
  npm run gen:api:refresh      # re-fetch the schema, regenerate lib/api/*.dart
  ```

  `openapi.json` and `lib/api/*.dart` are committed. Never edit them by hand;
  change the API and regenerate.
- **The web app** mirrors the contract by hand in `apps/web/src/lib/api.ts`.
  Update the matching types in the same pull request.

Listings keep `category` as their primary category for compatibility and also
return `categories`, the complete list of configured category slugs. Multipart
publish/edit requests may send up to ten repeated `categories` fields. Older
clients may omit that field; edits then preserve the saved assignments. The
public search `category` filter matches either the primary or a secondary
assignment; text search also matches each assigned category's slug and
localized configured name.

## Commands you will want

```bash
uv run python manage.py seed_demo          # admin user + default layouts (idempotent)
uv run python manage.py reset_totp <user>  # re-enrol an operator's authenticator
uv run python manage.py check --deploy     # production-readiness warnings
uv run python manage.py makemigrations --check --dry-run
```
