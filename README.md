# Limen

Limen is an open-source platform for **neighbourhood marketplaces**: people post
and find local goods and services, paying in currency or by barter. Every
deployment is an independent server run by whoever installs it. The mobile app
connects to whichever server its user names, the way a Mastodon client does, so
there is no central operator and nothing to ask permission from.

> **Status: early prototype.** The web marketplace uses real listings and
> supports search by proximity, publishing and editing, seller profiles,
> favorites and private messages. Members can also publish private needs,
> declare capacities and get deterministic local matches in an internal inbox.
> The Flutter app connects to a server and now browses real, paginated
> listings with category/text filters and public listing details. Member
> sign-in, map results, transactions and private marketplace actions still
> await native authentication. Interfaces will change.
> See the [roadmap](ROADMAP.md) for what is next.

## What's in the repository

| Path | What it is |
| --- | --- |
| [`apps/api`](apps/api) | Django + django-ninja API: member sessions and operator TOTP, invite-only registration, marketplace, page layouts and server identity. |
| [`apps/web`](apps/web) | React 19 + Vite + Tailwind 4: the public site and the `/admin` operator panel. |
| [`apps/flutter`](apps/flutter) | iOS / Android client. Pins no server at build time: users enter their server's address. |
| [`packages/ui`](packages/ui) | The Limen design system: shadcn (base-luma) components plus a three-tier design-token pipeline. |

## Quick start

You need **Node 22.13+** (with npm 10), **Python 3.12+** and
[**uv**](https://docs.astral.sh/uv/). The Flutter SDK is only needed for the
mobile app.

```bash
git clone <this-repository> limen && cd limen
npm install

cd apps/api
uv sync
uv run python manage.py migrate
uv run python manage.py seed_demo
```

`seed_demo` creates an admin account and publishes the default page layouts. It
prints a **random one-time password** and a **TOTP enrolment URI**: copy both
now, they are not shown again. Add the URI's `secret=` value to any
authenticator app. Operators cannot sign in without the second factor. Running
it again is safe; it never resets an existing password unless you pass
`--password`.

Then start both servers, in two terminals, from the repository root:

```bash
npm run dev:api                  # Django on http://localhost:8000
npm run dev --workspace web      # Vite on http://localhost:5173
```

Open <http://localhost:5173> for the site and <http://localhost:5173/admin> for
the operator panel. Vite proxies `/api` to Django, so the browser only ever
talks to one origin. API docs are at <http://localhost:8000/api/docs>.

> Use `npm run dev --workspace web` rather than a bare `npm run dev`. The
> latter starts every workspace through Turborepo, including the Flutter app,
> which fails without the Flutter SDK.

Local development needs **no configuration**: every setting has a safe default.

## Checks

```bash
npm run typecheck --workspace web --workspace @workspace/ui   # TypeScript
npm run lint --workspace web --workspace @workspace/ui        # ESLint
npm run build --workspace web                                  # production build
cd apps/api && uv run ruff check . && uv run ruff format --check .   # Python lint and format
cd apps/api && uv run python manage.py test                    # API tests
```

(The root `npm run typecheck` and `npm run lint` also run `flutter analyze`, so
they need the Flutter SDK.) `uv run ruff format .` fixes the formatting; Ruff's
rules are in `apps/api/pyproject.toml`.

For rendered desktop/mobile frontend review with Chromium, screenshots,
interaction traces, computed styles, console errors and an axe accessibility
scan, see the [visual review workflow](docs/VISUAL-REVIEW.md). Visual review is
part of the normal staging check for frontend changes.

[CI](.github/workflows/ci.yml) runs these on every pull request, the API suite
on Python 3.12 and 3.14, and a separate PostgreSQL 16 migration/test job. It
adds checks that catch drift: `manage.py
makemigrations --check` (a model change must ship its migration) and a rebuild
of the design tokens (generated files must match their source). The PostgreSQL
job also runs a row-lock concurrency test that is skipped on SQLite.

## Deploying your own

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). The API's configuration is
documented in [`apps/api/.env.example`](apps/api/.env.example), and it **refuses
to start** in an unsafe configuration: without `DJANGO_SECRET_KEY` when
`DJANGO_DEBUG=0`, or with debug on and a public hostname.

For the December 1 staging work and the handoff to the fork, see the
[staging handover](docs/STAGING-HANDOVER-2026-12-01.md) and
[Unreleased changelog](CHANGELOG.md#unreleased).
The broader product direction and ideas that are not yet implemented are in
the [Merkado product vision](docs/PRODUCT-VISION.md). The web UX/UI standard,
staging audit and prioritized backlog are in [`docs/ux-ui`](docs/ux-ui/RESUMEN-EJECUTIVO.md).

## Design system

Colours, type and spacing are design tokens, never literals. The source of
truth is `packages/ui/tokens/**` (primitive → semantic → component);
`packages/ui/src/styles/tokens.css` is **generated**. After editing tokens:

```bash
npm run build:tokens --workspace @workspace/ui
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the rules that keep the system
coherent.

## Contributing

Write access is by invitation; maintainers review every change. Start with
[CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Limen ships no photos; a deployment's photos are its own and keep their own licences.
