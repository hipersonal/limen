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
| `accounts/` | Users, invites, the two-phase sign-in (password, then TOTP), registration. `auth.py` holds the auth classes every endpoint uses; `security.py` the session mechanics. |
| `layouts/` | Operator-composed page layouts: draft and published block lists. `blocks.py` is the authoritative block catalog. |
| `listings/` | What people post: a listing and its photos (`images.py` validates and re-encodes every upload; `rules.py` validates the fields). Photos are stored in the database. |
| `server/` | The deployment's identity: name, branding, cities, locality, map tiles. Served to clients by `GET /api/server`. |
| `config/` | Settings, the URL composition root, the Django admin site. |
| `instance/` | Empty in Limen. A deployment adds its own backend code here ([docs/INSTANCES.md](../../docs/INSTANCES.md)). |

Each app has the same shape: `models.py`, `schemas.py` (the API contract),
`api.py` (a router), `tests*.py`, and `migrations/`.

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

**Never use ninja's `django_auth`.** It accepts any authenticated Django
session, and a session can be authenticated without the second factor. The
classes in `accounts/auth.py` also require the marker that only a completed
TOTP step sets.

Errors are `{"detail": "<machine_readable_code>"}` (`accounts.schemas.ErrorOut`).
Return a short snake_case code a client can switch on, not a sentence.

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
`client.force_login` alone produces a session nobody passed TOTP for, which the
API correctly refuses, so reserve it for the tests of that refusal.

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
- **Work on both SQLite and PostgreSQL.** Development defaults to SQLite and
  deployments are expected to use PostgreSQL (`DATABASE_URL`).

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

## Commands you will want

```bash
uv run python manage.py seed_demo          # admin user + default layouts (idempotent)
uv run python manage.py reset_totp <user>  # re-enrol an operator's authenticator
uv run python manage.py check --deploy     # production-readiness warnings
uv run python manage.py makemigrations --check --dry-run
```
