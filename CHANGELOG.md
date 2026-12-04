# Changelog

All notable changes to Limen. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

Every release lists **Upgrade notes** when it changes something a deployment
has to act on: a database migration, an environment variable, the layout block
schema, a design token a deployment overrides. A deployment that tracks Limen
reads those before merging a release tag (see
[docs/INSTANCES.md](docs/INSTANCES.md)).

The latest database migrations, `listings.0033_explicit_community_push`
through `listings.0036_record_push_response`, add standalone explicit community
offers, recipient notices, dismissal and one-time response state. They preserve
existing listings, interests and delivered notices; legacy automatic listing
notices are no longer queued or delivered. Back up the SQLite database before
applying these migrations.

## [Unreleased]

### Added
- Added a dedicated `/login` route for members, with clear separation from the
  operator sign-in at `/admin/login`. Member entry returns to its internal
  origin with route state preserved and distinguishes incorrect credentials,
  temporary attempt limits and server connection failures. Operator MFA
  continues on the admin route.
- Clarified the UX/UI standard as a product-wide requirement: member flows
  must work without technical knowledge, use plain language, and make the
  current task, outcome and return path easy to identify. The review checklist
  now includes those usability and recovery checks.
- Sellers can report a cash sale or service fulfillment in its listing-linked
  Messages conversation. Buyers confirm or report that it did not happen;
  sellers can cancel pending reports. One-time goods are reserved pending the
  response and hidden from discovery after confirmation, while ongoing offers
  remain published. Barter acceptance reserves one-time listings, cancellation
  releases those reservations, and bilateral completion marks them sold;
  ongoing offers remain available. Existing listings migrate as ongoing, and
  existing barter records receive no reservation backfill. Transaction events
  share conversation read state and unread badges. Ratings and Karma are still
  pending.
- The map credits appear expanded on first load, then fade into MapLibre's
  compact attribution control after five seconds so the source remains
  accessible without occupying the map continuously.
- Added private offset-paginated endpoints for member needs, capacities and
  offer interests. Existing list endpoints remain unchanged for compatibility.
- Added a private paginated barter-history endpoint with an optional contact
  filter; Messages and Exchanges now traverse it beyond the legacy 100-item
  cap, while the existing list endpoint remains unchanged for compatibility.
- Corrected direct Push so ordinary listings never notify members by
  themselves. A member explicitly sends an offer; the backend delivers it only
  to opted-in members with matching private interests, while honoring blocks,
  opt-outs and the daily cap. Offers can reuse an active listing or carry their
  own details, and recipients can ignore or respond once through Messages.
- Simplified the member-facing Offers surface to one received-offer inbox and
  one explicit send action. Moved reception settings and interest management
  into Cuenta; removed the old need/capacity/interest submenus from this route
  while preserving their backend records and routes for compatibility.
- Added optional systemd service and daily timer templates for cleaning
  authentication throttle buckets after their retention period.
- Added a report-only-by-default command for pruning undelivered opportunity
  notices whose need is closed or expired; `--execute` is required to delete.
- Private need and offer notice endpoints now accept `offset` and `limit` up
  to 100 while keeping the existing default list response intact.
- The **Oportunidades** inbox now loads further need and offer notices in
  chronological batches, deduplicates appended notices and marks a notice read
  in place without resetting the loaded list.
- Django production responses use a configurable one-year HSTS max age by
  default; set `DJANGO_SECURE_HSTS_SECONDS=0` to disable it. Static web assets
  served by the staging Apache origin now receive the same HSTS policy.

### Fixed
- The map initially frames the selected search radius with a surrounding
  margin of half the radius, and reframes when the search radius changes.
- Messages show the latest barter offer as cancelled when its exchange has
  been cancelled, including offers created before this correction.
- Authenticated API responses and API errors now default to
  `Cache-Control: private, no-store`, including account, operator, layout and
  locality endpoints. CSRF-cookie and invite-validation responses are also
  non-cacheable. Public successful responses keep their existing cache policy.
- Inicio now keeps text search, category/distance filters and the publication
  feed available when WebGL2 is missing or MapLibre cannot initialize. A
  map-only layout falls back to those same database-backed controls and list;
  the map error stays local to its own block.
- The open Messages thread now refreshes its conversation and activity every
  10 seconds, and immediately when the browser tab becomes visible again.
  Newly received bubbles appear without leaving the thread; the scroll only
  follows new activity when the reader was already near the bottom.
- Reduced only the right-side gutter beside the message thread scrollbar; chat
  bubble padding remains unchanged.
- Registration invite and case-insensitive email reads now retry transient
  SQLite shared-cache table locks, with regression coverage for locked reads.
- Django database-session writes now retry transient SQLite shared-cache locks
  even when Django wraps the lock as a session update error.
- Pending offer notices are reconciled with current matching interests when a
  listing is edited, moved, paused, resumed or restored by moderation; delivered
  notices remain in history.
- Category filters in the legacy feed, Explorer and map density endpoints now
  match indexed assignment IDs instead of joining every candidate listing to
  category rows. Primary-slug fallback and secondary-category results remain
  supported.
- Concurrent member mobile sign-ins now enforce the active-token limit on
  SQLite as well as PostgreSQL. Brief SQLite shared-cache lock collisions in
  throttle reads and successful-login cleanup are retried without swallowing
  unrelated database errors.
- Listing photo uploads now reject known files over 10 MB before reading them
  into application memory and bound the read when reported size is missing or
  inaccurate. The error remains `image_too_large`.
- Listing create/edit requests now have a 64 MiB total request cap and a
  streaming 60 MiB aggregate file-part cap. Oversized requests return HTTP 413
  before a partial listing can be saved; the separate map-tile upload route is
  unaffected.
- Opportunity matches now authorize a first private message only after their
  notice has been delivered. Existing conversations remain readable after a
  need closes.
- Pending opportunity notices can no longer be marked read before delivery,
  preserving the unread count until the member receives the notice.
- The rolling daily opportunity-notice cap now selects needs and offers from
  one chronological queue, so a steady stream of needs cannot starve opted-in
  offer notices.
- Invite-gated registration now claims a single-use invite with a conditional
  database update inside the account-creation transaction, preventing two
  concurrent registrations from redeeming the same token. SQLite table-lock
  collisions are retried after rolling back the transaction.
- Authentication failure counters and the post-registration session step now
  retry transient SQLite table-lock collisions, avoiding a failed signup when
  parallel requests briefly contend for the database.
- A concurrent registration that loses the unique-email race now returns
  `email_taken` and rolls back its invite claim instead of surfacing an
  integrity error.
- Member invitation quota checks and invite creation now retry SQLite table
  locks as one transaction, so concurrent requests cannot exceed the configured
  rolling limit.
- Private need messages now expose recipient read state and have an
  idempotent, recipient-only acknowledgement endpoint. Existing messages are
  backfilled as read; the web inbox behavior is unchanged in this increment.
- Need discussions now join the shared Messages contact list and unread
  counter. Their bubbles retain the need context and mark incoming messages
  read when visible; the Opportunities page also acknowledges messages it
  expands.
- Barter actions now lock only the transaction row when a related target
  listing is nullable, avoiding PostgreSQL's `FOR UPDATE` outer-join error.
- Migration regression tests now restore every app's latest migration after
  exercising historical schemas, preventing later PostgreSQL tests from
  running against a downgraded database.

### Changed
- Lowered the floating map search capsule by 4 px.
- The API lockfile now uses Django 5.2.20, including upstream security fixes
  released on 2026-12-02.
- Messages retain a small right-side gutter beside the scrollbar; bubbles keep
  their internal padding (`px-3 py-2`).
- The staging web index again references root-based `/assets/` bundles, which
  Apache serves correctly, instead of the stale `/demo/assets/` paths.

- Offer notices now preload listing categories and image metadata in batches,
  removing per-offer database queries while building the inbox. No migration.
- The sample-data UI inventory is now restricted to superusers at
  `/admin/ui-inventory`; the old `/kitchen-sink` path redirects there.
  Marketplace listing and seller routes continue to read database-backed API
  data. No migration.
- Pausing or deleting a saved offer interest now removes undelivered offer
  notices that no longer match any active interest. Delivered notices remain,
  and a pending notice is retained when another active interest still matches
  its listing. Matching fan-out serializes with interest changes to prevent a
  concurrent publication from re-creating a notice after opt-out. No migration.
- Needs, member capacities and saved offer interests now declare whether they
  accept or seek money, barter, or either. Deterministic direct and reverse
  matching only connects overlapping modes; `both` overlaps with either.
  Existing records and older clients default to `both`. Needs, capacities,
  interests and opportunity notices display the selected mode in
  **Oportunidades**. Apply `listings.0028_opportunity_exchange_modes`.
- Capacity creation now has its own configurable rolling-24-hour per-member
  limit (`LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY`, default 10), matching the
  existing need-creation protection against unbounded matching fan-out. Set it
  to 0 to disable capacity creation.
- PostgreSQL CI now has concurrency regression tests ensuring simultaneous
  need and capacity requests cannot exceed the per-member daily limits.
- In an existing Messages thread, members can send a general message without
  linking it to a listing or barter. The composer labels the context selector
  and offers an explicit “General conversation (no listing or barter)” option.
  Its placeholder also switches from “reply” to “message” in the general
  context. The API only permits this for an existing contact and still
  enforces member blocks; no migration is required.
- General message bubbles have no context heading. Listing and barter context
  references remain inside their bubbles, with the normal internal padding.
  The chat activity list uses the available width with no extra right gutter
  between outgoing bubbles and the scrollbar. In the Messages composer, the
  context label and selector share one compact row (or
  collapse to a single context line when there is only one option); Enter
  submits and Shift+Enter inserts a line break.
- The Messages contact list now loads in server-side pages of 50, with a
  localized “Load more conversations” control. Older conversation summaries
  are no longer hidden by the legacy 100-contact response limit; that original
  API route remains available to existing clients.
- Favorites now use a private server-side page endpoint, removing the web
  interface's 100-item ceiling while keeping text refinement, four orderings,
  page sizes, and all three display formats. The legacy list endpoint remains
  available to older clients.
- Turning off need-match notifications now cancels that member's undelivered
  need notices, matching the existing offer opt-out behavior while preserving
  notices already delivered to the member.
- Matching now serializes offer and need notice fan-out with the recipient's
  notification preference, so a concurrent opt-out cannot be overtaken by an
  in-flight notification.
- New service needs now match compatible, published service listings from
  members who opted into need matching, alongside explicit service capacities.
- Fixed the desktop categories panel starting 60px below the map when docked
  left without a city selector.
- On desktop, the map category panel docks to either side, minimizes to a thin
  strip, and expands back to its fixed width. Expanded categories use two
  columns; dock controls sit beside the title.
  The dock reserves map width and recenters the floating search bar; the side
  preference persists in the browser. Mobile behavior is unchanged.
- Fixed the mobile category dock being hidden: its rail now has a bounded map
  height, so the panel's `max-block-size` resolves and the collapsed trigger is
  visible.
- On mobile, map categories now dock directly under the header in a collapsible
  strip. The collapsed trigger keeps the selected category's icon and name
  visible; choosing a category closes the strip.
- Opening a listing from a message bubble now records the active contact in the
  messages URL. Closing the listing returns to that conversation.
- Trueque negotiation now lives in the Messages thread: offers and
  counteroffers appear as linked activity cards with the available actions,
  and `/exchanges` redirects to `/messages`. Incoming barter messages and
  lifecycle events contribute to the unread badge and become read when shown.
  Apply `listings.0027_bartermessage_read_at`.
- Fixed the messages chat reply placeholder, made linked listing titles open
  their publication, and kept the selected thread visible when its contact is
  clicked again.
- The web messages inbox groups listing conversations by contact. Selecting a
  contact opens the chronological chat, shows each listing reference inline,
  keeps the reply composer at the bottom, and pages older history. The API
  exposes private contact summaries and thread pages. The redundant page title
  is omitted so the contact and chat container start directly below the app
  header.
- The web header shows the same unread incoming listing-message count on the
  messages icon and notifications bell. Counts persist until incoming message
  or barter activity becomes visible in its thread; the bell opens that inbox.
  The compact badge uses white digits. Existing listing messages and barter
  activity are treated as read by migrations
  `listings.0026_listingmessage_read_state` and
  `listings.0027_bartermessage_read_at`.
- Owners can pause and reactivate their own listings from **My listings**.
  Owner pause is stored separately from operator moderation, removes listings
  from public search, category counts, matching and barter, and can be undone
  without overriding a moderation hide. Apply `listings.0025_listing_owner_paused`.
- Listings can belong to multiple configured categories. The original
  `category` remains the primary slug for older clients; `categories` is now
  returned by listing APIs and accepted as repeated multipart fields when
  publishing or editing. Filters, category counts, tag totals and deterministic
  opportunity matching include secondary categories. Their configured labels
  appear in cards, details, map results and the Explorer; text refinement also
  matches category slugs and names. Writes are capped at ten categories and
  validate their active slugs in one database query. Apply
  `listings.0024_listing_categories` to backfill existing primary categories.
  The Flutter public feed and detail screen also resolve and display secondary
  category labels, falling back to stable slugs when the instance catalogue is
  unavailable.

- Category tag totals now use a normalized relational index and database
  aggregation instead of scanning published listing JSON. The JSON field and
  API response stay compatible. Apply migration `listings.0021_listingtag`;
  it backfills existing listing tags.
- Reverse matching of member needs now narrows tagged listing candidates in SQL
  through that index, while still considering untagged listings.
- Offer, supplier-opt-in and capacity matching now create notices in bounded
  batches with SQL-side block filtering and idempotent need-recipient pairs.
- Offer-interest tags now have a normalized, backfilled index so the database
  can skip incompatible subscriptions before proximity matching. Apply
  migration `listings.0022_marketinteresttag`.
- Need and capacity tags are now indexed too, so offers and needs can prefilter
  their opposite-side candidates in SQL while retaining untagged matches.
  Apply migration `listings.0023_marketneedtag_membercapacitytag`.
- Added member reporting and audited, reversible moderation for private listing
  messages. Hiding a message removes it from participants' inboxes; the
  operator queue exposes only the reported message and minimal context. Apply
  migration `listings.0017_listingmessage_is_hidden_messagereport_and_more`.
- Members can now track listing and private-message reports together in one
  owner-scoped paginated history without exposing the reported message body or
  moderator metadata.
- Members can silence and un-silence another member from that member's profile.
  It prevents new direct contact, barter requests and matching notices in both
  directions while preserving existing listings and history. Apply
  `listings.0019_memberblock`.

- Verified password sessions for regular web members and a database-backed
  operator dashboard with current counts and recent listings.
- The web marketplace reads real listings, listing tags, and seller
  profiles. It supports owner editing with photo ordering, favorites, and
  private listing messages and replies.
- The map can fill the homepage body, with optional movable, resizable
  categories. It supports text/category filters, a saved search center,
  proximity radii, clustered counters and a citywide heatmap.
- The Explorer and Favorites share photos, list and card formats, in-place
  refinement, sorting and selectable pagination. Map popups support their own
  pagination and open the selected group in the Explorer.
- A backward-compatible `GET /api/market/listings` endpoint provides typed,
  paginated text, mode, city, category, sort and approximate-radius search.
  Feed and geographic indexes support the first server-side query path, and
  the generated OpenAPI snapshot and Dart client now include the endpoint.
- `GET /api/market/listing-density` returns filtered heatmap counts aggregated
  by public approximate area, without exposing individual records or points.
- The published map-only homepage and Explorer now use paginated server search
  and aggregated heatmap data instead of downloading the full city catalogue.
  Explorer refinement requires every typed term to match somewhere in a
  listing, consistent with the former client-side behavior.
- Categories are persisted per instance, editable in the operator console,
  and used by the web and Flutter publication and browse flows. Published
  counts come from the database; deactivated categories stay attached to older
  listings.
- Homepage listing feeds now use 24-item server-side search pages with a
  load-more action; city, category, text and radius filters no longer require
  downloading the whole catalogue. The category directory uses published tag
  aggregates from the taxonomy API. Map search also works in layouts that
  combine the map with other blocks.
- Added private member needs and capacities for goods and services, deterministic
  city/category/tag/radius matching, expiring requests, and a deduplicated
  in-app opportunity inbox. Members can respond in a private thread. Existing
  listing owners must opt in before receiving matching needs; active capacities
  and published needs are explicit interest signals. Delivery, need creation,
  and opportunity messages have per-instance configurable limits.
- Added structured barter exchanges with participant-only access, published
  listing offers, durable counteroffer history, private conversation,
  accept/reject/cancel actions and independent completion confirmations from
  both members. The web adds a proposal dialog on barter-capable listings and
  an Exchanges page linked from the account menu. No listing is automatically
  hidden or reserved, and no money or reputation score is assigned.
- Added member-submitted listing reports and a superuser-only moderation queue.
  Reports are private, deduplicated while open and rate-limited per member.
  Operators can dismiss, hide or restore a listing; review actions retain the
  reviewer and timestamp, and restoration only reverses a hide caused by that
  report.
- Replaced the Flutter home feed skeleton with live 24-item paginated API
  results, server-side category and submitted text filters, real listing
  photos and a public listing detail screen. The mobile map still does not
  render result markers, and private actions await native member auth.
- Listings now persist whether they offer goods or services. The web publish
  form collects the type, and the server-side Explorer can filter by it.
  Existing rows and older clients default to goods. The dashboard's service
  KPI now counts this explicit type rather than assuming it from a category.
- Members can review the status and resolution date of their own listing
  reports from the account menu. The API scopes results to the session owner
  and returns no moderator identity or location data.
- Members can save private interests and opt in to receive internal notices
  when new matching listings are published. Matching uses type, category,
  tags, city and approximate location. Notices share the daily delivery cap,
  are deduplicated, and are queued in the existing opportunities inbox.
- Service listings can include an optional arrangement and availability note;
  goods continue to use the existing pickup note.
- Failed sign-in, registration/invite-validation and operator TOTP attempts
  now use configurable, database-backed per-account/address rate limits.
- The Flutter publisher now lets members choose products or services and add
  service arrangement details, using the existing listing API fields.
- The Flutter public feed can filter products and services using the existing
  paginated server-side listing search.
- A PostgreSQL 16 CI job applies migrations and runs the API suite, including
  a row-lock concurrency test that is skipped on SQLite.
- PostgreSQL CI now measures a reproducible nearest-listing search over 3,000
  spatial fixtures and reports elapsed time plus SQL query count.
- The API issues revocable, expiring bearer tokens to regular members and
  accepts them on member endpoints. Tokens are random, only SHA-256 digests are
  stored, login shares the existing rate limits, and operator TOTP protections
  are unchanged. The generated OpenAPI snapshot and Flutter client include the
  token endpoints; a daily cleanup command prunes tokens after 30 days of
  revocation/expiry. Secure token persistence and authenticated Flutter flows
  remain pending.
- Members can issue and revoke single-use invitation links, inspect their
  invite history and see who redeemed each link. A configurable rolling
  30-day quota defaults to three and can be disabled per instance; no email is
  sent automatically.
- Added an opt-in need-matching benchmark with 3,000 published listing fixtures,
  a query ceiling and deduplicated-recipient assertion. PostgreSQL CI now
  measures both spatial search and opportunity fan-out.
- Barter exchanges now retain actor-attributed events for initial and counter
  offers, acceptance, rejection, cancellation and each completion confirmation.
  The participant UI displays state changes with timestamps; no rating or
  reputation value is assigned.
- Members can review and revoke active mobile sessions from their account.
  Session issuance is capped at a configurable ten active tokens per member by
  default, making lost-device recovery possible without storing token secrets.

### Upgrade notes

- Apply the new `listings.0004_listingcategory` migration before serving the
  updated clients. It seeds the existing categories and preserves any other
  category slugs already used by listings.
- Apply `listings.0005_marketneed_membercapacity_opportunitynotice_and_more`
  through `listings.0009_opportunitypreference` before serving the opportunity
  endpoints and updated clients. Add or retain the `LIMEN_OPPORTUNITY_*`
  settings from `apps/api/.env.example`; their defaults are safe for a staging
  instance and can be changed per community.
- Apply `listings.0010_bartertransaction_barteroffer_bartermessage_and_more`
  before serving the structured barter flow. Set
  `LIMEN_BARTER_MESSAGES_PER_HOUR` if the default 20/hour member limit should
  differ. No external service is required.
- Apply `listings.0011_listingreport` and
  `listings.0012_listingreport_listing_hidden_by_report_and_more` before
  serving report submission and moderation. Configure
  `LIMEN_LISTING_REPORTS_PER_DAY` (default 5) per community if needed.
- Apply `listings.0013_listing_kind` before serving the product/service
  publishing and Explorer filter changes. Existing listings are classified as
  goods by the migration default.
- Apply `listings.0014_market_interests_and_offer_notices` before enabling offer
  interests. Add `LIMEN_OPPORTUNITY_INTERESTS_PER_MEMBER` (default 20) from the
  updated API environment example; member offer notifications remain opt-in.
- Apply `listings.0015_listing_service_details` before serving the service
  arrangement field. Existing listings receive an empty value; older clients
  can continue to create listings and edits that omit this optional field.
- Apply `accounts.0003_auththrottlebucket` before serving the shared auth
  throttles. Set `LIMEN_TRUSTED_PROXY_CIDRS` only to the app-facing trusted
  proxy networks; without it, forwarded address headers are ignored. Schedule
  `cleanup_auth_throttles` daily to prune keys idle for 30 days.
- Apply `accounts.0004_mobileaccesstoken` before serving bearer-token
  authentication. `LIMEN_MOBILE_TOKEN_TTL_DAYS` defaults to 30 and accepts
  values from 1 to 90. Existing web sessions and operator TOTP enrollment are
  unaffected.
- Set `LIMEN_MEMBER_INVITES_PER_30_DAYS` to configure the member-issued invite
  quota (default 3, allowed range 0–50; zero disables member invitations). No
  migration or external mail provider is required.
- `LIMEN_ACTIVE_MOBILE_TOKENS_PER_MEMBER` configures simultaneous member token
  sessions (default 10, allowed range 1–50). No migration is required.
- Apply `listings.0016_barterevent` to store attributed exchange lifecycle
  events. Existing offers, messages and current transaction states are not
  rewritten; event attribution begins with actions performed after migration.
- Apply `listings.0017_listingmessage_is_hidden_messagereport_and_more` before
  serving member message reports and operator moderation. It preserves existing
  messages as visible and introduces no new setting.
- Apply `listings.0018_remove_messagereport_one_open_msg_report_member_and_more`
  before enabling moderation for barter and opportunity messages. Existing
  message reports are classified as listing inquiries by the migration default.
- Apply `listings.0019_memberblock` before serving member block controls. Existing
  accounts and conversations are unchanged; blocks start empty.
- Apply `listings.0020_memberblock_member_block_reverse_idx` for indexed reverse
  block lookups used by contact enforcement and opportunity matching.
- Apply `listings.0030_opportunitynotice_is_community_offer_and_more` before
  enabling broad community offers. Existing offer notices are marked as saved-
  interest matches; community delivery remains disabled for every member until
  they opt in. Its radius defaults to 5 km.

### Changed

- Public listing locations are rounded to approximate areas. Owners retain
  access to their saved points and private editing data.
- The marketplace uses fixed header/footer bars, compact cards and controls,
  and an account menu with shortcuts. Closing a listing restores its map or
  Explorer screen, including the search, pagination and scroll state.
- MapLibre GL 6 uses a separately emitted worker. Updated Node, TypeScript,
  token tooling and lockfiles, added Psycopg, and expanded UI/Flutter CI.
- Listing groups on the map now show their privacy area as a soft radial fade,
  without an outline. Numeric result markers remain the separate interaction
  for opening the listings in that area.
- Opportunity matching uses correlated existence checks for category and tag
  filters in both need-to-listing and offer-to-interest directions. Multiple
  matches do not duplicate rows or require a DISTINCT sort, and unused default
  ordering is cleared.

### Fixed

- The header waits for branding instead of showing a temporary default mark.
  The tab title follows the deployment name.
- Popups stay inside the map and above its search bar. Nearby result
  counters remain legible when they overlap the search center.
- Removed synthetic admin navigation badges and kept layout-fallback
  notices out of the public production view.

### Upgrade notes

- Run Django migrations before serving the updated web build.
  `accounts.0002_mapsearchorigin` adds private search-center preferences, and
  `listings.0002_listingmessage_favorite` adds favorites and messages.
  `listings.0003_listing_listing_feed_created_idx_and_more` adds feed and
  geographic indexes for the new search endpoint.
- Use Node 22.13+ and install dependencies with the committed lockfiles.
  Copy all Vite assets, including the MapLibre worker, with the web build.
- To use the full-body map, publish the **Map only** preset in the layout
  builder. `map.showCategories` is optional for existing layouts.
- See the [staging handover](docs/STAGING-HANDOVER-2026-12-01.md) for the
  deployment and test catalog, and the [API guide](apps/api/README.md) for
  endpoint and privacy details.

## [0.1.0] - 2026-11-29

### Added

- Operators brand a deployment from **Admin → Design → Branding**: name,
  description, logo, favicon (SVG or PNG) and the primary, secondary and neutral
  colours. `GET /api/server` serves them.
- Each brand colour is a **seed**: *Regenerate palettes* builds a full tonal
  ramp from it, the ramps are stored with the branding and served, and the web
  and Flutter apps both restyle from them.
- `manage.py branding_export` and `branding_import` move a deployment's
  branding between servers as a JSON file.
- Operators set the deployment's **locality** and can self-host map tiles
  (`LIMEN_TILES_FILE`).
- The city list comes from a file (`LIMEN_CITIES_FILE`) and `GET /api/server`;
  the web app and the Flutter connect screen both read it.
- **Instance extension points**: a deployment adds pages, layout blocks,
  strings, locales and colour overrides as files under `src/instance/` and
  `apps/api/instance/`, with no edits to tracked files. See
  [docs/INSTANCES.md](docs/INSTANCES.md).
- The Flutter app's identity is a **build-time instance layer**: a deployment
  adds `android/instance.properties`, `ios/Flutter/Instance.xcconfig` and
  `instance.json` (each shipped as a tracked `.example`) to set its application
  id, bundle identifier, name under the icon and locked server. Limen ships the
  hook and the neutral defaults, so a build with none of them present is a
  working Limen app. See `apps/flutter/README.md` and
  [docs/INSTANCES.md](docs/INSTANCES.md).
- `scripts/check-neutral.mjs`, a CI job and a pre-push hook that keep
  deployment-specific names out of Limen.
- Community files: a security policy, a code of conduct, code owners, and issue
  and pull request templates.
- A [roadmap](ROADMAP.md) of what works, what is missing and the intended order.
- A guide to the API for contributors (`apps/api/README.md`), with how to add an
  endpoint, the authentication rules, and the migration policy.

- **A publication page** at `/publish` on the web: a three-step form with a
  photo crop dialog and a live preview, opened by the home page's publish
  button. The Flutter wizard takes photos from the camera or library and posts
  to the same endpoint; it cannot sign in yet, so the server refuses it.
- **Listings API** (`/api/listings`): signed-in users publish a listing with up
  to six photos in one request; reading the feed, a listing and its photos is
  public. Photos are re-encoded server-side (JPEG, 1600 px at most), which also
  removes their location data, and are stored in the database.

### Changed

- **Design** in the admin menu is now a group with **Layout**
  (`/admin/design/layout`) and **Branding**. `/admin/design` redirects.
- Limen ships **no photos**. The demo listings render the token gradients; a
  deployment's own photos are uploaded through the publication page.
- The API's default server name and description are neutral ("Limen"), and
  there is no default city.
- The Flutter app is neutral: the package is `limen`, the Android application
  id and iOS bundle identifier are `org.limen.app`, and the name under the icon
  is "Limen". A deployment sets its own once; see `apps/flutter/README.md`.
- The web header's built-in mark, shown until a deployment sets its branding,
  is Limen's own wordmark, coloured by the design tokens. The demo fixtures in
  the web app are placed in Buenos Aires.
- Contributors: the API is linted and formatted with Ruff, and CI runs Ruff and
  the web and design-system ESLint on every pull request.
- The **wall** icon in the site header links to `/admin` and is shown only to a
  signed-in operator, the same rule the admin routes use. The session is read
  app-wide so the marketplace header can see it.
- The map component is `components/limen-map/` (`LimenMap`); its CSS classes
  were already `limen-*`. A deployment that imported it by path updates the
  import.
- A deployment no longer edits `build.gradle.kts`, `project.pbxproj`,
  `AndroidManifest.xml` or `Info.plist` to make the app its own. Those are
  Limen's files and now read their values from the instance layer, so taking a
  Limen release cannot conflict with a deployment's identity.

### Fixed

- The site header overflowed on a phone: 602px of content in a 375px viewport.
  Help, theme and locale move into the navigation drawer below `sm`, and the
  header search leaves the layout below `lg` rather than collapsing, since its
  border and padding alone forced the overflow.
- A second login in the same session was handed the first user's pending TOTP
  enrolment secret.
- Django admin and API sessions now require the second factor, including the
  Locality endpoints.

### Upgrade notes

- Run `python manage.py migrate`: new `server` migrations add the branding and
  locality tables, and the new `listings` migration adds the listing tables.
  The API now needs Pillow (`uv sync` installs it).
- Flutter: the Dart package is renamed from its previous name to `limen`, and
  the application id and bundle identifier change. An instance with an app
  already published must keep its own: copy them into
  `android/instance.properties` and `ios/Flutter/Instance.xcconfig` (see the
  `.example` beside each) rather than taking Limen's. An instance that
  previously edited the native files directly can revert those edits once the
  two files are in place — that is the point of the change.
- Set `LIMEN_CITIES_FILE` if you relied on the built-in city list; unset, a
  neutral example city is served.
- If you set `LIMEN_SERVER_NAME` or `LIMEN_SERVER_DESCRIPTION` in the
  environment, they now act as defaults that the Branding page overrides.

### Changed — staging My listings

- My listings now shares the Explorer's formats, search, ordering and paging,
  while keeping publication status and owner controls.

### Changed — staging transaction history

- Transaction history uses more compact cards and distinguishes cancelled and
  completed statuses with red and green badges.

### Fixed — staging barter proposals

- Clarified the owner of each proposed article in Messages. Disabled the legacy
  counteroffer flow and acceptance of invalid historical counteroffers until
  negotiations can represent both sides accurately.

### Changed — staging barter conversation

- Barter updates appear as cards in Messages, with pending confirmation or
  cancellation actions on the latest event instead of the original proposal.

### Changed — pending barter actions

- A pending offer shows Accept and Reject to its recipient and Withdraw offer
  to its sender, removing the redundant cancellation button for the recipient.

### Changed — barter confirmation guidance

- Barter event cards describe the two items as an exchange and explain when to
  confirm or cancel an accepted exchange.

### Changed — barter acceptance wording

- The accepting member sees the proposer's name and both articles described
  from their own perspective, with clearer confirmation guidance.
