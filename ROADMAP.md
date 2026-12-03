# Roadmap

Limen is an early prototype. This page says honestly what works, what does not
exist yet, and in what order we intend to build it, so you can see where help is
most useful. Interfaces will change, and the order below is a plan, not a
promise.

Work is tracked as [issues labelled `roadmap`](https://github.com/hipersonal/limen/issues?q=label%3Aroadmap).
Ones that suit a first contribution carry `good first issue`. Read
[CONTRIBUTING.md](CONTRIBUTING.md) and the [API guide](apps/api/README.md)
before you start.

## What works today

- **Operator console** (`/admin`): sign-in with a mandatory second factor,
  invite-only registration, user and invite management. Failed password,
  invite-validation, registration and TOTP attempts are rate-limited through
  shared database state. Proxy trust is configurable; staging still needs the
  operator to configure trusted hops so address limits can distinguish
  visitors instead of sharing the local Apache/Gunicorn address bucket.
- **Page layouts**: operators compose the homepage from blocks, draft and
  publish it, and the web and mobile clients render the published layout.
- **A deployment's identity**: name, description, logo, favicon and brand
  colours, set from the admin panel and served to clients.
- **Cities and map**: a configurable city catalogue, a locality page, and
  optional self-hosted map tiles.
- **Clients**: a web app, and a Flutter app that connects to any server its user
  names.
- **Flutter public browsing**: its home feed now uses the instance's paginated
  listing search, category, listing-type and submitted text filters, photos
  and public listing detail. Feed cards and detail resolve every assigned
  category through the connected instance's catalogue. The API now has
  revocable member bearer tokens;
  the Flutter app does not yet persist or send them, so map result markers and
  private/member actions remain unavailable there.
- **Publishing a listing**: a signed-in user posts a listing with up to six
  photos from `/publish` on the web, classifies it as a good or service, and
  can add free-form arrangement/schedule details to service offers, and uses a
  crop step and live preview. The
  server validates it, re-encodes the photos (dropping their GPS tags) and
  stores them. Listings can be classified in multiple configured categories;
  the primary `category` field remains for older clients. Category filtering
  and deterministic opportunity matching include secondary assignments, whose
  configured labels appear in listing cards, details and map results. The
  Flutter wizard can publish goods or services with photos
  and optional arrangement details; member sign-in is still unavailable.
- **Web marketplace**: regular members sign in with a password, browse real
  listings and seller profiles, edit their own listings, save favorites and
  send private messages. Authenticated API responses, API errors and
  token-bearing CSRF/invite validation responses default to `private, no-store`;
  public successful responses retain their cache policies. The inbox groups
  listing, barter and need discussions by contact,
  pages the contact list and thread history, shows the related
  listing or need context inside the thread and maintains unread counts across
  all three message types. Contact rows are bounded to
  each requested page in the API; a local 3,000-transaction SQLite fixture
  measured 5 queries / 22.4 ms. PostgreSQL 16 CI measured 6 queries for a
  page of 50 at both 3,000 transactions / 24.5 ms and 30,000 / 81.3 ms. These
  are synthetic figures. The private `/my-transactions` feed now has a
  repeatable mixed-sale/barter benchmark: pages of 100 used 3 SQL queries on
  SQLite at 3,000 and 30,000 rows (11.7 and 61.5 ms for the first page; 11.5
  and 64.7 ms at the midpoint). PostgreSQL 16 CI also used 3 queries (11.0 and
  38.0 ms for the first page; 10.6 and 41.2 ms at the midpoint). These figures
  use synthetic data and are not staging latency guarantees. The inbox still
  aggregates each member's barter history separately, so larger histories
  need further measurement. The operator
  dashboard reads database counts and recent listings. Member sign-in has its
  own `/login` route and returns to the page that requested it; operator
  sign-in and second-factor verification remain under `/admin/login`.
- **Needs and capacities (reverse push, UX deferred)**: the backend can match
  member requests to compatible listings and declared capacities, subject to
  deterministic filters and rate limits. The older request/capacity screens
  are retained in code and data, but are outside the corrected direct-offer UX
  until the owner reviews that separate flow. Needs, capacities and interests
  distinguish cash, barter or either, and matching respects overlap. New needs
  match compatible published goods/service listings and explicit capacities.
  Matching has reproducible 3,000-record PostgreSQL benchmarks: compatible
  need matching took 25 ms / 9 queries, capacity matching 32 ms / 8 queries,
  and offer fan-out to 3,000 needs took 396 ms / 29 queries in CI run
  `47030016899`. The same run measured a 50-contact message page over 30,000
  barter transactions at 101.5 ms / 6 queries, but its 3,000-transaction
  fixture took 4,120.6 ms / 6 queries. That reversed-size result conflicts
  with earlier runs. A repeat with `EXPLAIN ANALYZE` measured 23.7 ms at 3,000
  and 67.2 ms at 30,000 (six queries each); execution of the barter aggregate
  took 5.95 ms and 49.1 ms respectively. The 4.1 s outlier did not repeat and
  appears to be runner noise. The plans scan full message/event tables because
  the synthetic fixtures make every row relevant; no index change is justified
  without more representative data. Both opportunity-notice
  endpoints now accept `offset`/`limit` pages of up to 100 while preserving the
  existing list response by default. Existing reverse-need discussions remain
  available in `/messages`; the simplified member-facing Offers page does not
  expose needs, capacities or interests as separate submenus. No external push
  channel is used.
- **Community invitations**: members can issue a configured number of
  single-use invitation links per rolling 30-day window. The system records
  inviter and redeemer, lets inviters revoke pending links and keeps member
  history private. No automated email, waitlist or cascading trust-level
  policy exists yet.
- **Direct Push**: an offerer must explicitly choose «Ofrecer a la comunidad»;
  ordinary catalogue publication does not notify members. `/market/push`
  stores an offer that may reuse an active listing or contain its own details,
  then the backend selects only members with active, compatible interests and
  enabled reception. Category, goods/services, exchange mode, city, tags and
  approximate distance are checked server-side. Recipient interests and exact
  points are not exposed to the sender; blocks, opt-outs, deduplication and the
  shared daily cap apply. Recipients can ignore the offer or respond once,
  opening an existing private Messages conversation. The profile at `/account`
  owns reception preferences and interests; `/opportunities` is now the single
  Offers inbox/send surface. Legacy broader map-area subscriptions and
  automatic listing notices remain readable in storage but no longer receive
  new deliveries. Paid promotion remains future work.
- **Web map and Explorer**: proximity and text filtering, saved search points,
  clustered counts, approximate public listing locations and an optional
  heatmap. The Explorer supports photos, list and card formats with sorting,
  text refinement and pagination.
- **Making it your own**: pages, blocks, wording and colours added as files,
  without editing Limen ([docs/INSTANCES.md](docs/INSTANCES.md)).

## What does not exist yet

The web marketplace is usable for staging. Categories are now persisted per
instance and editable by an operator; the API reports real published counts.
The API also offers paginated text, mode and radius search, aggregate heatmap
points and published category-tag aggregates. All homepage layouts page their
feed through the API, and composed layouts can use the map search endpoints.
The Flutter app has a partial public browse path but does not have marketplace
parity. The web/API now support
private needs and capacities, deterministic reverse matching and private
replies. Direct Push now requires an explicit offerer action and delivers only
to members who opted into compatible interests; ordinary listings and saved
map centers alone do not trigger direct-offer notices. Reception settings and
interests live in `/account`; one `/opportunities` surface handles incoming
offers and sending. The legacy broad-area preference and notice records remain
for compatibility/history but are not used for new direct-offer delivery. No
external push channel is configured.
Structured barter proposals,
counteroffers, private negotiation and bilateral completion confirmation are
implemented on the web and API. Member listing reports and a superuser
moderation queue support hide, restore and dismiss actions with an audit
history. Report submitters can see their own paginated status and resolution
date. Cash/service closure is now available from a listing-linked Messages
thread: the seller reports completion, the buyer confirms or reports that it
did not happen, one-off listings are reserved then hidden after confirmation,
and ongoing listings stay available. A private transaction history now
combines barter and cash/service closures for both participants; reciprocal
ratings remain unimplemented pending eligibility and abuse-control policy.
Public email sign-up remains unimplemented. Members can report private listing,
barter and opportunity messages; superusers can dismiss, hide or restore them
through the audited moderation queue. Appeals and member/profile reporting
remain open. The
[staging handover](docs/STAGING-HANDOVER-2026-12-01.md) records the current
behavior and limits. The [product vision](docs/PRODUCT-VISION.md) records the
remaining concepts, including broader direct offers, community trust, karma,
semantic matching and integrations. Those concepts are not all committed
roadmap items and should not be read as implemented features.

## The plan, in order

Ranked by what each step unblocks.

**Current working agreement:** keep increments visible in the owner's staging
app at `https://merkado.datalab.ar` before starting another product increment.
Flutter feature work is paused by the owner; do not continue mobile parity until
they explicitly resume it. Staging runs on CT `merkado` (`192.168.0.108`), with
the working clone at `/root/merkado/limen`, API source at `/srv/limen/app` and
Apache's web root at `/srv/limen/www`. Never push to `origin` or deploy
production.

The category taxonomy is now multi-assignment for listings, with existing
records backfilled and the web publisher, read filters and matching updated.
PostgreSQL query plans have now been measured for text and category filtering
at 30,000 listings. Category filtering uses an indexed assignment-ID subquery;
text matching still scans the city/kind feed. Current staging SQLite reads
returned 390–988 text matches with 20–21 ms median from CT108 and 28–29 ms
through the public proxy, so a text index or new search dependency is not yet
justified. Re-measure as real-catalog size grows. Flutter session work remains
paused by the owner.

1. **Paused by owner — finish native authentication.** The API now issues revocable, expiring
   bearer tokens to regular members and accepts them on member endpoints;
   privileged accounts remain behind web TOTP. Integrate login/logout and an
   OS-backed credential store in Flutter. Members can now list/revoke lost
   mobile sessions and the instance caps simultaneous tokens. Then unlock
   favorites, messages, needs, offers and barter. Flutter Web requires a
   separate browser-storage and CORS threat model. *Blocks authenticated
   Flutter features.*
2. **Finish the listings read side.** Homepage layouts use paginated server
   search and Flutter now uses that API for its feed and public detail. Add
   map result markers and remaining read-side facets after mobile
   authentication is in place. Public listings distinguish goods and services,
   and the web Explorer filters by type. Radius search narrows candidates in SQL and
   calculates distance against approximate public-grid positions in Python.
   Public seller profiles now use server pagination and a visible continuation
   control. Private need, capacity and interest collections now have additive
   offset-paginated API routes. Direct-offer interests are managed from Cuenta;
   the older need/capacity management screens are retained in code/data but
   hidden pending separate product review.
   The Messages and Exchanges web views now traverse paginated barter history;
   the legacy endpoint remains available to older clients.
3. **Native session completion and browser-origin policy.** The bearer API
   groundwork is in place. Add exact-origin CORS only if a browser client is
   actually deployed cross-origin; native Flutter does not require CORS.
4. **Barter follow-through and media.** Owner pause/reactivation is now
   available from My listings and remains separate from moderation hides.
   Cash/service fulfillment closure is implemented in the listing-linked
   conversation, with buyer confirmation and one-off versus ongoing listing
   behavior. Barter acceptance now reserves one-time listings, cancellation
   releases them and bilateral completion marks them sold; ongoing listings
   remain available. A private, paginated My transactions view now combines
   both cash/service closures and barters for either participant. Next, define
   eligibility, visibility and abuse controls before adding reciprocal ratings.
   Keep Karma based on verified events and defer its
   issuance/benefits policy. Also consider a pluggable storage backend for
   photos (currently stored in the database). The web/API already support
   barter proposals, counteroffers, private conversation, explicit states,
   bilateral completion confirmation and an actor-attributed lifecycle event
   history.
5. **Consumer sign-up with an emailed one-time code.** Needs an email backend
   setting.
6. **Moderation follow-through.** Listing reports and reports for private
   listing inquiry, barter and opportunity messages have superuser queues and
   audited reversible actions, and members can track their own listing and
   message reports. Member-controlled silencing stops new contact and push
   notices without deleting history. Add member/profile reporting if product
   policy requires it.
   Define appeals and appropriate retention rules before implementing them.
   Configurable member invites now record inviter/redeemer;
   waitlist and trust-level policies remain open product work.
7. **Hardening.** Shared per-account/address auth throttles are implemented.
   The PostgreSQL 16 CI job now passes the API suite, lock-concurrency tests
   and repeatable 3,000-record performance fixtures. Configure and verify the
   staging proxy CIDRs, then extend CI to any remaining backend-specific paths.

All homepage layouts use paginated server-side search and database-aggregated
category tags backed by a normalized projection; layouts can combine the
server-backed map with other blocks. Migration `listings.0021_listingtag`
backfills that projection and keeps it synchronized on listing edits.
Reverse-need matching also uses the tag index to narrow candidate listings
before the existing approximate-distance checks; untagged offers remain
eligible. Local SQLite and PostgreSQL CI synthetic 3,000-row fixtures both
reduced tagged candidates to 150. The PostgreSQL need-matching case used nine
SQL queries; the corresponding capacity and interest matching cases used
eight. These synthetic timings do not establish staging latency.
Offer-to-need notification fan-out uses bounded batches and filters blocks in
SQL: the local 3,000-need fixture created 3,000 notices in 41 statements,
versus up to 12,000 statements in the former per-need path. A 2026-12-02 rerun
after serializing notification opt-outs measured 44 statements / 262 ms on
in-memory SQLite; earlier runs recorded 41–42 statements. PostgreSQL CI
created 3,000 notices in 29 statements (409 ms) and verified the bounded-batch
path; these synthetic timings do not establish production latency.
Private interests have a separately backfilled tag projection; explicit Push
matching prunes candidates by tag and checks the remaining filters in the
backend. Ordinary listing publish/edit endpoints now invoke only reverse-need
matching. Direct offer notices are created solely by `/market/push`, with
recipient deduplication and current preference/block rechecks.
Need and capacity tags use the same approach: the local 3,000-capacity fixture
narrows to 150 candidates in six SQLite queries and eight PostgreSQL CI
queries. Existing needs and capacities are backfilled by migration
`listings.0023_marketneedtag_membercapacitytag`.
Radius search narrows candidates with ordinary latitude/longitude columns,
then computes distances against approximate public positions. Category
configuration is stored in the instance database. A 2026-12-02 rerun of the
3,000-listing search measured 25 ms and four SQL queries on local in-memory
SQLite; the PostgreSQL CI fixture returned a 24-item nearest page in four
queries (50 ms). These are synthetic baselines, not production latency.
Consider PostGIS only if measured needs require more geometry support.

## Open questions

Your view is welcome on any of these; open or join the issue.

- **Sign-up:** open with an optional invite code, or invite-only?
- **Roles:** a ladder of consumer, vendor, moderator, community leader and
  platform administrator, with what each may do configurable per deployment.
  Where should the line between the operator console and in-app roles sit?
- **Media storage** for production: which backends should be supported first?
- **Geo:** are plain coordinates enough, or should PostGIS be required?
- **Closing a transaction:** is the seller's report enough, or must the buyer
  confirm? How should one-off goods, quantities, replenishable goods, services,
  partial fulfillment, cancellation and mistaken closure affect listing
  availability?
- **Ratings and Karma:** who can rate whom after closure, when are ratings
  visible, how are disputes and manipulation handled, and which verified events
  may contribute to non-transferable platform Karma?

## How we decide

Anything that varies between deployments must be a setting or a database row,
never a constant in the source. A change that cannot meet that bar belongs in an
extension point ([docs/INSTANCES.md](docs/INSTANCES.md)), not in Limen.
