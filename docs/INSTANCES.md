# Customising Limen for a deployment

Limen is a template. A real marketplace (an *instance*) is a copy of it that
adds its own pages, blocks, wording and colours, and keeps taking Limen's
updates: backend security fixes, new pages, new blocks.

That only works if an instance never edits a file Limen also edits. Two edits
to one file is a merge conflict on every upgrade. So Limen ships a set of
**extension points**: empty directories where an instance **adds files**. Git
never conflicts on a file only one side touches.

> Rule of thumb: if you are about to change a tracked Limen file to make your
> deployment different, look for an extension point below. If there is none,
> the change belongs in Limen itself: open it there first, then take it back
> down in your next upgrade.

## The extension points

| Surface | You add | Limen reads it from |
| --- | --- | --- |
| Public pages | `apps/web/src/instance/routes/<name>.tsx` | `lib/instance.ts` → `App.tsx` |
| Layout blocks (web) | `apps/web/src/instance/blocks/<page-type>.tsx` | `data/page-blocks.tsx`, `data/block-registry.ts` |
| Layout blocks (API) | `apps/api/instance/blocks.py` | `layouts/blocks.py` at startup |
| Wording, new locales | `apps/web/src/instance/i18n/<locale>.json` | `i18n/index.tsx` |
| Colours | `apps/web/src/instance/<name>.css` | `lib/instance-theme.ts` → `main.tsx` |

Every directory is empty in Limen apart from a README, so a stock Limen build
is unaffected.

### A page

```tsx
// apps/web/src/instance/routes/delivery.tsx
import type { InstanceRoute } from "@/lib/instance"
import { DeliveryPage } from "@/instance/pages/delivery"

const routes: InstanceRoute[] = [
  { path: "/delivery", element: <DeliveryPage /> },
]
export default routes
```

Put the page component anywhere under `src/instance/` too. Use the design
system's components and tokens as the rest of the app does.

### A layout block

A block exists in two places, because the server's catalog is the authority and
rejects any layout naming a block it does not know.

```python
# apps/api/instance/blocks.py
from layouts.blocks import register_block

register_block("home", "delivery", {"radius": frozenset({1, 5, 10})})
```

```tsx
// apps/web/src/instance/blocks/home.tsx
import { Navigation } from "lucide-react"
import type { BlockDef } from "@/data/page-blocks"

const blocks: BlockDef[] = [
  {
    id: "delivery",
    pageType: "home",
    labelKey: "instance.delivery.label",
    descriptionKey: "instance.delivery.description",
    icon: Navigation,
    options: [
      {
        key: "radius",
        type: "choice",
        labelKey: "instance.delivery.radius",
        values: [1, 5, 10],
        fallback: 5,
      },
    ],
    render: (ctx, options) => <DeliveryZones city={ctx.city} options={options} />,
  },
]
export default blocks
```

The file is named for the page type it extends: `home.tsx`, `mobile-home.tsx`
or `dashboard.tsx`. Limen refuses to let an instance block reuse the id of a
block Limen ships (the API raises at startup, the web client logs a warning
and drops it), because that would change what every client already understands
by that id. Instance blocks are leaves; they cannot be containers.

Once registered, the block appears in **Admin → Design → Layout** like any
other, and operators place it from there.

### Wording

```jsonc
// apps/web/src/instance/i18n/es.json
{ "city": { "label": "Barrio" }, "instance": { "delivery": { "label": "Zona de entrega" } } }
```

The file is deep-merged over Limen's dictionary of the same locale, so you list
only the keys you change. A file for a locale Limen lacks adds that locale; give
it a `"$name"` (how the locale is written in its own language) and add the code
to `LIMEN_LOCALES` on the server.

### Colours

```css
/* apps/web/src/instance/theme.css */
:root {
  --primary: #0b6e4f;
}
```

Override **semantic** tokens only (`--primary`, `--background`, …). The design
system has three levels (primitive → semantic → component), and an instance
sits above all of them: it re-points a semantic token and the components follow.
Never restyle a component here, and never edit `packages/ui/tokens/**`.

Name, description, logo, favicon and the three brand colours are not files at
all; operators set them in **Admin → Design → Branding**, and they live in the
database. Each colour is a seed: **Regenerate palettes** builds the whole tonal
ramp from it, and the ramps are stored and served, so web and mobile show the
same brand.

A database is not in git, so a fresh deploy would start unbranded. To carry the
identity across, export it and keep the file in the instance's own repository
(Limen never edits it):

```bash
uv run python manage.py branding_export branding.json    # on the live server
uv run python manage.py branding_import branding.json    # on the new one
uv run python manage.py branding_import branding.json --check   # validate only
```

The file holds the name, description, colours, palettes, logo and favicon. An
import replaces what is stored and is checked as strictly as an upload in the
panel: an invalid file changes nothing.

## Taking a Limen upgrade

```bash
git fetch limen --tags
git merge v1.4.0        # a Limen release tag
```

An instance that kept to the rules above has no conflicts here. If a merge
does conflict in a Limen file, that is the signal that something was customised
in the wrong place.

To be told when there is one, copy
[`docs/instance/sync-from-limen.yml`](instance/sync-from-limen.yml) to your
instance repository's `.github/workflows/`. Once a week it opens a pull request
for the newest Limen release you do not have yet; the file says which token it
needs.

## Keeping Limen neutral

Because an instance sits next to Limen on the same machine, a deployment's name
can end up in a commit that was meant for Limen. Two guards catch that, and
both read what to look for from configuration rather than from the repository,
since a list of names to keep out would itself name them.

- **CI** runs `scripts/check-neutral.mjs` against the regular expression in the
  repository variable `LIMEN_DENYLIST`. An instance repository sets the variable
  `LIMEN_INSTANCE` to `true` to skip the job.
- **A pre-push hook** runs the same check on whatever you are about to push to
  the public remote, and refuses to push an instance branch there at all:

  ```bash
  npm run hooks:install
  git config limen.publicRemote limen
  git config limen.instanceBranches "instance/*"
  git config limen.denylist "<extended regex>"
  ```

`scripts/neutral-allowlist.txt` lists files that still name a deployment while
they are being cleaned up. It must be empty before publishing.

## Photos and other media

Limen ships none. The demo cards render the design tokens' gradients, and a
deployment's own photos come in through the publication page (`/publish`) as
part of a listing, which stores them in the deployment's database. Keep a
deployment's brand images in the Branding page, and its demo imagery out of the
repository you share.

## The mobile app's identity

The web and API extension points above are files you add under `src/instance/`
and `apps/api/instance/`. The Flutter app works the same way, with one
difference worth stating: a deployment's phone app is a *separate listing in a
store*, so its identity is fixed at build time rather than served.

Three files, all ignored by Limen, each with a tracked `.example` beside it:

| Add | Sets |
| --- | --- |
| `apps/flutter/android/instance.properties` | `applicationId`, `appName` |
| `apps/flutter/ios/Flutter/Instance.xcconfig` | `LIMEN_BUNDLE_ID`, `LIMEN_APP_NAME` |
| `apps/flutter/instance.json` | `LOCK_SERVER`, `TILE_URL`, `CITY_ID` (`--dart-define-from-file`) |

Limen ships the hook and the neutral defaults, so a build with none of these
present is a working Limen app. `build.gradle.kts` reads the properties file
when it exists; the iOS xcconfigs declare the defaults and then `#include?` the
instance file, which overrides them because a later assignment wins.

`LOCK_SERVER` is the significant one. Unset, the app is the shared client and
the person using it chooses a server at runtime. Set, the build is pinned to
one server with no picker — a deployment's own app, on a deployment's own store
listing. Signing keys are yours and are ignored here (`*.jks`,
`key.properties`); see `apps/flutter/README.md`.

App icons are the exception to add-only: they replace files Limen ships
(`mipmap-*`, `AppIcon.appiconset`), so a release can conflict there. Keep that
change to the images themselves.

## Not covered here

- **Backend settings** are environment variables (`apps/api/.env.example`), not
  code.
- **Admin pages and sidebar entries** have no extension point yet.
- **Changing how a block Limen ships behaves** is a change to Limen.
