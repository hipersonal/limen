# Staging handover · 2026-12-01

This records the day's work on the marketplace fork, compared with the cloned
Limen tree at `deb7af4` after release 0.1.0. It covers the result at the end of
the session, including behavior that replaced earlier experiments. See the
[Unreleased changelog](../CHANGELOG.md#unreleased) for the release summary and
the [API guide](../apps/api/README.md) for the backend contract.

## Repository and tooling

- The checkout keeps the upstream monorepo layout. Web is in `apps/web`, Django
  in `apps/api`, Flutter in `apps/flutter`, and shared design tokens and
  components in `packages/ui`. The day's work edits shared Limen files where it
  adds platform behavior. Deployment branding and data are configured on the
  instance. See [instance extension points](INSTANCES.md) before adding
  fork-specific UI.
- Node now requires 22.13 or newer. Web TypeScript uses project builds
  (`tsc -b`), the Vite alias uses `import.meta.dirname`, and MapLibre GL moved to
  6.x. The separate MapLibre ESM worker is emitted by Vite and uses the same base
  path as the app. Updates to Style Dictionary and Vitest and the scoped
  `glob` override are recorded in the npm manifest and lockfile.
- The API adds Psycopg 3 with binary wheels, recorded in `uv.lock`. Staging
  still uses SQLite. CI also runs the UI tests and a Flutter analyze/test job
  with a pinned SDK. Shared token changes regenerate CSS and Flutter theme
  output. The web marketplace work is not a Flutter implementation.
- Include new source files and both new migrations when preparing the fork.
  This session left the work in the working tree. Local rollback copies of
  earlier map files and data loading scripts were kept under `/tmp`, outside
  the fork. See [upgrade notes](../CHANGELOG.md#unreleased) before deploying.

## Accounts, operator console and branding

- Regular members sign in with a verified password session. Staff and
  superusers still require TOTP. Operator routes in Django and the API enforce
  the second factor, and admin-only API endpoints still require a superuser.
  Redeeming an invitation creates a member session and takes the new member
  to the marketplace. Login can return an anonymous visitor to the page
  that asked them to sign in. Public self-registration, email one-time
  codes and native sign-in remain pending.
- Dashboard figures now come from the database through `GET /api/dashboard`.
  Operators see counts of published listings and services, users and
  invitations, and recent published listings. Empty, loading and failed
  states replace invented activity. Placeholder admin entries such as
  Categories, Communities, Plugins and Tools and their synthetic badges were
  removed. A homepage with no published layout uses the default. An
  intentionally empty published layout stays empty, and a failed fetch uses
  the last published layout in the browser when available. The fallback
  warning is reserved for development.
- The tab title follows the deployment name. The header waits for branding to
  load before rendering the mark and reuses the resolved server response
  when navigating. The uploaded mark is the deployment's configuration.
- The web header and footer stay fixed and reserve their own height. The
  header is 56 px and the footer is 30 px. The footer fits the Limen credit
  and social icons in one line. The social destinations are placeholders
  until real URLs are configured. Controls have accessible labels and
  hover titles where applicable. Cards, buttons, fields, menus and segmented
  controls use subtler radii from the shared tokens.
- The account trigger shows the signed-in user's initials and a name tooltip.
  The menu repeats their identity and offers **My listings**, **Favorites**,
  **Publish** and **Sign out**. Guest sign-in preserves the entry point.

## Listings, sellers, favorites and messages

- The public web feed, listing detail and seller pages use API data. Category
  buttons use the web catalog, and the directory derives tags from
  publications. The catalog itself is still a frontend taxonomy. The web
  fetches all offset pages of the city/category feed before applying the text
  and distance filters. The API feed limit of 50 is per request.
- Members can publish a price, barter or both. The form accepts up to six
  photos, city, availability, pickup instructions and an optional map point.
  The point picker is larger than the original form control and has a street
  basemap. The API transcodes photos and strips metadata. Photos live in the
  database and public image URLs are versioned by content hash.
- **My listings** lists a member's own listings, including hidden ones, with
  pagination. The full editor can change content, price or barter, and location,
  and retain, remove, reorder or add images in one save. The owner can also
  edit just the map point from a dialog on the detail page.
- The detail view is a compact card with a standard photo area, close button,
  scrollable description and an action row. In narrow layouts the actions
  wrap. The owner gets **Edit**, **Location** and **Save**. Other signed-in
  viewers can open the message dialog, save the listing and see **Barter**
  where the listing allows it. The barter action is disabled pending a real
  offer flow. A saved marker uses the primary theme color. The breadcrumb was
  removed. Close from the map, Explorer or Favorites restores the underlying
  screen and its state. Direct links close to the map.
- Sellers have profiles. Signed-in users can save or remove favorites and send
  private listing messages and replies from their inbox. The recipient and
  sender are determined by the authenticated session and the listing or
  existing conversation. There is no structured barter proposal yet.
- The owner sees the original saved publication coordinates in private edit
  responses. Public feed, detail, seller and favorite payloads expose a
  deterministic, roughly 300 m grid cell center and a 225 m display radius.
  Records without a point are omitted from map results. Ownership checks on
  edit data and images keep unpublished records private. The public position
  is approximate and keeps its shape across reloads.

## Map and Explorer

- **Map only** is a preset in the existing layout builder. A single visible map
  block fills the space between the fixed header and footer. The map block's
  optional `showCategories` setting adds a translucent floating category panel.
  On desktop it can be moved horizontally and resized, with preferences
  remembered in the browser. On mobile it has a single swipeable row without a
  visible scrollbar. Long labels truncate and the collapsed panel displays the
  active category. Docking to an edge was discussed and not implemented.
- The basemap comes from the deployment's map tiles or OpenFreeMap. Attribution
  is small and placed at the bottom right. Desktop zoom controls sit there too,
  while mobile uses gestures. The camera can zoom out past its initial view.
  The main map enables the street-name layer when its horizontal footprint is
  at most about 12.8 km, subject to the zoom level and the names available in
  the vector tiles. The publishing map has its own label configuration.
- The bottom search bar filters by text and category. It also contains the
  controls to choose a point on the map, use device location, select a radius,
  open the Explorer and toggle the heatmap. The device location control
  appears after the browser grants permission. If permission is still
  undecided, a separate control can request it. Manual selection works
  independently. A manually selected center is saved per city in the account
  when signed in and in local storage for visitors. Device location is
  temporary. The original reset-to-default button was removed.
- The default search radius is **2 km** and the menu offers **1, 2, 5, 10, 20
  and 50 km**. Distances are calculated from the public, approximate listing
  coordinates. The selected search area is tinted with a radial gradient that
  fades to transparent toward the edge. Results are ordered by distance before
  applying the map cap. The cap is proportional to area, using 100 results at
  2 km: 25, 100, 625, 2,500, 10,000 and 62,500 respectively. It cannot include
  more listings than the filtered data contains. When capped, the status below
  the bar shows the nearest count and **See all** opens the full filtered set.
- The initial citywide circles became unreadable at 1,100 listings. The final
  proximity view groups nearby public cell centers according to their screen
  separation. White counters always open listings. In a popup covering
  multiple cells, a separate zoom action splits the view into smaller groups.
  The center dot stays underneath the result counters. The map only draws
  counters in and near the visible viewport.
- The popup is clamped to the map and stays above the search bar. Its maximum
  size increased to 336 px wide and 24 rem high, with smaller limits on short
  or narrow maps. The heading shows the listing count, with close, optional
  zoom and maximize controls. Maximize opens the scope of that popup in the
  Explorer. The compact photo/title/price list scrolls internally and
  paginates at 5, 10 or 20 items. A single listing uses its compact detail card.
- **Heatmap** is an optional citywide density view based on the same public
  areas. Weighted colors indicate concentration. Starting a text search or
  changing category returns to counters, where individual results can be
  opened. When the heatmap is on, its results shortcut opens the filtered city
  feed. In proximity mode the shortcut opens all matches within the radius.
- **Explorer** occupies the map body and is also reused in **Favorites**. The
  three formats are photos only, a full width list with photo, title,
  description and aligned price, and full cards. A central refiner searches
  the current scope as the user types and its clear control clears that text.
  Sort by nearest where distance is available, newest or oldest, lowest or
  highest price. Barter-only items follow priced entries when sorting by price.
  The pager offers 10, 25, 50, 100 or 200 per page. Favorites shares the same
  header and **Map** button. The Explorer opened from a popup keeps the popup's
  scope. The link that broadened it to all results was removed.

## Staging deployment

The staging instance is served at one HTTPS origin. An edge Apache vhost accepts
HTTP and HTTPS and proxies to the app container's Apache on port 80. Certbot
manages the certificate at the edge. The app container's Apache serves the SPA
from `/srv/limen/www` and proxies `/api/`, `/django-admin/` and `/static/` to
Gunicorn at `127.0.0.1:8000`. Keeping the Apache hop on the app container lets
it serve the static build directly. Django and Vite development servers are
not used to serve the public instance.

| Item | Staging configuration |
| --- | --- |
| API deployment | `/srv/limen/app` contains the API source, including `manage.py`. |
| Virtual environment | `/srv/limen/venv` |
| Gunicorn | `limen-api.service` under systemd, as the unprivileged `limen` user, two workers on loopback |
| Runtime environment | `/srv/limen/env`, restricted to the operator/service configuration |
| Application data | SQLite at `/srv/limen/data/db.sqlite3`, with media, branding, users, layouts and test listings in the database |
| Django static output | `/srv/limen/static`, populated with `collectstatic` |
| Container timezone | `Etc/GMT+3`, UTC−3 |
| Browser build | `VITE_BASE=/ npm run build --workspace web` |

Staging update on 2026-12-02: migration
`listings.0028_opportunity_exchange_modes` adds cash/barter/either mode to
needs, capacities and saved offer interests. Existing records use `both`,
preserving previous matching behavior. The web controls are on `/opportunities`.
Capacity creation is also limited to 10 per member per rolling 24 hours by
default; each instance can configure `LIMEN_OPPORTUNITY_CAPACITIES_PER_DAY`.

The HTTP vhost preserves the original Host and the edge must supply the correct
`X-Forwarded-Proto` for Django's HTTPS and cookie handling. The app vhost uses
`FallbackResource /index.html` for client routes, with fallback disabled for
`/assets` so missing bundles return 404. API paths are proxied before the SPA
fallback. See the [Apache example](DEPLOYMENT.md#apache-with-an-edge-proxy) for
a portable starting point.

For API changes, deploy the API source and migrations, sync the API venv from
the lockfile, run `manage.py migrate` as the service user with the deployment
environment loaded, run `collectstatic --noinput` when needed and restart
`limen-api`. For web-only changes, build at the correct base, copy new hashed
assets before switching `index.html`, and keep the previous assets available
for tabs opened before the deployment. Avoid copying databases, runtime
environment files or TLS keys into the repository.

Staging selected the local city and published the Map only layout with its
category panel enabled. The operator set the uploaded brand, a blue primary
and gold accent sampled from the mark, and generated the instance palettes.
A one-time static favicon was made from the then-current logo and stored as a
branding asset. The app vhost uses an HTML substitution on the default favicon
link to use that exact, versioned asset. It does not generate a new favicon on
future logo changes. Restore the branding data or remove the substitution when
building a new staging instance with a different favicon.

The host gained two SSH accounts with sudo access. Django operator accounts
are separate. The first operator completed sign-in and TOTP enrollment. An
additional operator was provisioned with password setup left to a protected
terminal prompt. Four ordinary seller accounts were used for the sample
catalog. Keep host addresses, account bootstrap details, passwords and TOTP
enrollment material in the private deployment handoff or secret store.

## Staging data and validation

The catalog started with one sample food listing. An additional four items
were placed in the same area, and another four in a different area, to test
single and grouped popups. The subsequent loads were:

| Added | Total | Purpose |
| --- | ---: | --- |
| 41 | 50 | Test a long popup list and neighboring areas with overlapping circles. |
| 50 | 100 | Test the full city feed beyond one API page with distinct products and photos. |
| 500 | 600 | Create concentrations in several parts of the city for the heatmap. |
| 500 | 1,100 | Spread listings over more areas and expose citywide marker overlap. |
| 1,900 | 3,000 | Expand the catalog across 12 sectors with 475 new listings per seller. |

The final database had 617 distinct stored coordinates. Public grid cells
can combine them on serialization, and the UI can group them further with
zoom. The later batches checked titles and processed-image hashes for exact
duplicates against existing records. The added publications are synthetic
test data and live in the staging database.

Sample photos came from [Wikimedia Commons](https://commons.wikimedia.org/)
for the early examples, the [DummyJSON demo product catalog](https://dummyjson.com/docs/products)
and [Fashion Product Images](https://huggingface.co/datasets/benitomartin/fashion-product-images-small-384x512).
Original Commons details are recorded on the sample listings where appropriate.
The later batches include mostly apparel photos. The database, third-party
photos and temporary seeding scripts are not fork assets. Use approved media
and preserve attribution when recreating a test catalog.

During the session, production web builds passed, the staging migrations were
applied, and Chromium checks covered marketplace sign-in and publication work,
the map and clustered popups, desktop/mobile listing actions, and the Explorer
flows checked at those stages. The full Django suite passed during the earlier
location privacy work (237 tests, with a subsequent focused listings run
passing 34). Those runs predate later work. This handover does not record a
fresh full CI run or a Flutter end-to-end run after the final changes.

## Known follow-ups for the fork

- Implement a structured barter offer with a selected listing from the
  sender. The existing message flow is functional.
- Consider edge docking for the floating category panel. Its current
  drag/resize behavior already remembers desktop placement.
- Set real social links. Move the frontend category taxonomy to configurable
  server data if the product requires it.
- Move search and proximity queries server-side if the data outgrows the
  current fetch-all approach. Seller profile and favorites/messages endpoints
  have fixed result caps. The Explorer pager divides the loaded set.
- Native authentication and feature parity, operator moderation tools,
  production media/storage policy and broader performance/release checks
  remain open. Review the [roadmap](../ROADMAP.md) and
  [upstream synchronization guidance](INSTANCES.md) before merging further
  upstream changes.
