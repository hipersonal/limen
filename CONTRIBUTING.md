# Contributing to Limen

Write access to this repository is **by invitation**. Maintainers review every
change before it reaches `main`. If you'd like to help and don't have access,
open an issue describing what you'd like to work on.

Limen is released under the [MIT license](LICENSE). By contributing you agree
that your contribution is licensed under the same terms.

Be kind: see the [code of conduct](CODE_OF_CONDUCT.md). Found a security
problem? Don't open an issue; follow [SECURITY.md](SECURITY.md).

Looking for something to work on? See the [roadmap](ROADMAP.md) and the issues
labelled `good first issue`.

Set up a working copy by following the [README](README.md#quick-start).

## Workflow

1. Branch from `main`: `feat/…`, `fix/…`, `refactor/…`, `docs/…`.
2. Keep changes small and focused. A pull request should do one thing.
3. Commit in the style of the existing history ([Conventional
   Commits](https://www.conventionalcommits.org/)), scoped to the area:
   `feat(web): …`, `fix(api): …`, `refactor(ui): …`, `chore: …`.
4. Run the checks the README lists before you push. CI runs the same ones on
   every pull request, and maintainers merge only when they pass.
5. Open a pull request against `main`. Say what changed and why, and include a
   screenshot for anything visual.

## Design-system rules

The interface is built from one system, and most review comments are about
keeping it that way.

- **Tokens, never literals.** No raw hex, px or ad-hoc font values. Use
  shadcn's semantic variables (`bg-primary`, `text-muted-foreground`, …) or
  Limen's (`var(--color-*)`, `--type-*`, `--space-*`, `--component-*`). Reuse an
  existing token before adding one, and respect the hierarchy:
  **primitive → semantic → component**.
- **Adding or changing a token** means editing `packages/ui/tokens/**` (JSON),
  then `npm run build:tokens --workspace @workspace/ui`.
  `packages/ui/src/styles/tokens.css` is generated; never edit it by hand.
- **Use the components we already have.** Compose from
  `@workspace/ui/components/*` and the app-level components in
  `apps/web/src/components/` instead of writing one-offs. When something new is
  needed, find its nearest existing sibling and build it to match: same
  structure, same patterns, same token use.
- **`packages/ui/src/components/*` stays stock.** Components that come from
  shadcn (base-luma) must remain byte-identical to upstream, so upstream
  updates stay mergeable. Add them with `npx shadcn@latest add <item>` from
  inside `apps/web`, and apply Limen tokens at the **call site** through
  `className`, not inside the component.
- **Base UI, not Radix.** Components take a `render` prop (not `asChild`).
  Popups portal to `document.body`, which is why the admin theme attribute
  lives on `<html>`, never on a wrapper element.
- **Headings** use `font-heading`, which resolves to the display family. Don't
  substitute shadcn's `cn-font-heading`; it does not exist in this build.
- **The admin theme ("Limen ZeroOne", see [DESIGN.md](DESIGN.md))** is a token
  layer scoped to `[data-limen-theme="zero-one"]`. Its block must remain the
  **last** one in `tokens.css`, because source order beats `.dark`.

## Copy and translation

All user-facing text lives in the dictionaries `apps/web/src/i18n/en.json` and
`es.json`, never inline in components. Add every key to **both** locales. Keep
structural data (ids, tones, figures) in `apps/web/src/data/` and copy in the
dictionaries.

## Backend

The API's layout, conventions and a step-by-step for adding an endpoint are in
[apps/api/README.md](apps/api/README.md). The short version:

- **Mount routers in `config/urls.py`**, the one place apps are wired together.
  Apps don't import each other's routers.
- **Typed schemas, validated on the server.** Every request and response has a
  schema in `schemas.py`, and every value is checked server-side. Errors are
  `{"detail": "<code>"}`.
- **A model change comes with its migration**, in the same pull request. Never
  edit a migration that has shipped; add a new one. CI fails a model change
  without one.
- **Test every door** of an operator endpoint: anonymous, non-operator, no second
  factor, missing CSRF token, and the success case.
- **Regenerate the clients** when the contract changes (see below).
- **Nothing deployment-specific in the source.** A name, city or host is a
  setting or a database row.

## API contract

Schemas live next to each API app (`apps/api/*/schemas.py`); the web client's
types in `apps/web/src/lib/api.ts` mirror them, and the Flutter client is
generated from the API's OpenAPI document (`npm run gen:api` in
`apps/flutter`). Change both sides of a contract in the same pull request.
Sessions use CSRF: non-GET requests must send `X-CSRFToken`.

## Sign-in flow

A correct password does not sign anyone in. It opens a five-minute pre-auth
window in the session (`start_pre_auth` in `apps/api/accounts/security.py`),
and only a valid TOTP code, or a completed first-time enrolment, turns it into a
real login.

- **Pre-auth state belongs to one password step.** Whatever the window keeps in
  the session (today: the user, the start time, the attempt count and the
  pending enrolment secret) is reset by `start_pre_auth` and removed by
  `clear_pre_auth` on success, exhaustion or expiry. A second login in the same
  browser session must never inherit the first one's state. When you add
  pre-auth state, handle it in both functions and add a test.
- **The pending secret is stable within a window and fresh across logins.**
  `POST /api/auth/totp/setup/begin` returns the same secret on a refresh, so a
  QR code someone already scanned isn't swapped out, and a new one after every
  new password step.
- **A session is signed in only once it has passed the second factor.**
  `complete_login` marks the session, and nothing else may. Endpoints that need
  a user authenticate with `session_auth` or `superuser_auth` from
  `apps/api/accounts/auth.py`, never django-ninja's `django_auth`, which
  accepts any Django session. Django admin has no login form for the same
  reason: `/django-admin/login/` redirects to the web sign-in
  (`apps/api/config/admin_site.py`). In tests, sign in with `force_sign_in`
  from `apps/api/accounts/testing.py`. `client.force_login` alone is refused,
  which is what the refusal tests use it for.

## Security and data hygiene

- **Never commit secrets**: keys, tokens, passwords, `.env` files, database
  files, signing keys. `apps/api/.env.example` is the only env file that
  belongs in the repository, and it holds placeholders.
- **Demo data is fictional.** Use reserved ranges: `555-01xx` phone numbers,
  the `.example` top-level domain.
- **Don't open public issues for security problems.** Use the repository's
  private vulnerability reporting (the *Security* tab, *Report a
  vulnerability*) so a fix can ship before the details are public.
- **Assets need a licence.** Only add images, fonts or icons you have the right
  to redistribute, and state the source and licence in your pull request.
  Watermarked previews and screenshots of other people's work don't qualify.
