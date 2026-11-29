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
  invite-only registration, user and invite management.
- **Page layouts**: operators compose the homepage from blocks, draft and
  publish it, and the web and mobile clients render the published layout.
- **A deployment's identity**: name, description, logo, favicon and brand
  colours, set from the admin panel and served to clients.
- **Cities and map**: a configurable city catalogue, a locality page, and
  optional self-hosted map tiles.
- **Clients**: a web app, and a Flutter app that connects to any server its user
  names.
- **Publishing a listing**: a signed-in user posts a listing with up to six
  photos from `/publish` on the web, with a crop step and a live preview. The
  server validates it, re-encodes the photos (dropping their GPS tags) and
  stores them. The Flutter wizard does the same, but the app cannot sign in yet.
- **Making it your own**: pages, blocks, wording and colours added as files,
  without editing Limen ([docs/INSTANCES.md](docs/INSTANCES.md)).

## What does not exist yet

**The marketplace is only half built.** A listing can be published and read back
from the server, but the clients' feed, detail pages and categories are still
demo fixtures, and there is no search, messaging or editing. The backend is an
operator console, a deployment-identity service and a write path for listings;
the read side of the marketplace is the main thing still to build.

## The plan, in order

Ranked by what each step unblocks.

1. **Decide the consumer authentication split.** Operators use a session cookie
   with a mandatory authenticator-app code. Consumers cannot: a mobile app has no
   useful cookie, and an emailed one-time code suits sign-up better than an
   authenticator app. Both systems must coexist. This is a product decision to
   make with the community, not an assumption to bake in. *Blocks everything
   mobile.*
2. **The listings read side.** A `Category` model and endpoint, text and
   map-area filters, and the clients' feed and detail pages reading from the
   API instead of fixtures, seeded from the existing fixtures so the clients keep
   working while it lands. (The `Listing` model and its endpoints exist.)
3. **Token authentication and CORS.** Bearer tokens beside the operator sessions,
   and cross-origin headers for browsers. *Unblocks all three Flutter targets.*
4. **Editing, and storage you choose.** Editing and withdrawing your own
   listings, and a pluggable storage backend for photos (they live in the
   database today).
5. **Consumer sign-up with an emailed one-time code.** Needs an email backend
   setting.
6. **Dashboard metrics and a moderation queue.** Real numbers and a report
   queue for the operator console, replacing the mocked dashboard.
7. **Hardening.** Rate limiting on sign-in and registration, per account as well
   as per address, and tests against PostgreSQL.

Map queries start as plain latitude/longitude columns with a bounding-box
filter, which covers every current screen on SQLite. PostGIS comes if radius or
geometry queries ever need it.

## Open questions

Your view is welcome on any of these; open or join the issue.

- **Sign-up:** open with an optional invite code, or invite-only?
- **Roles:** a ladder of consumer, vendor, moderator, community leader and
  platform administrator, with what each may do configurable per deployment.
  Where should the line between the operator console and in-app roles sit?
- **Media storage** for production: which backends should be supported first?
- **Geo:** are plain coordinates enough, or should PostGIS be required?

## How we decide

Anything that varies between deployments must be a setting or a database row,
never a constant in the source. A change that cannot meet that bar belongs in an
extension point ([docs/INSTANCES.md](docs/INSTANCES.md)), not in Limen.
