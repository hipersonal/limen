# instance/

Where a deployment customises the web app. Limen ships this directory empty
on purpose: a deployment that only **adds files here** never conflicts with an
upgrade of Limen. Do not edit tracked Limen files for deployment behaviour.

| Add this file | To |
| --- | --- |
| `routes/<name>.tsx` | add pages: default-export `InstanceRoute[]` (`{ path, element }`) |
| `blocks/home.tsx`, `blocks/mobile-home.tsx`, `blocks/dashboard.tsx` | add layout blocks: default-export `BlockDef[]` (and register the same block id in `apps/api/instance/blocks.py`) |
| `i18n/<locale>.json` | override strings, or add a locale (with its own `$name`) |
| `theme.css` (any `*.css`) | override semantic colour tokens, e.g. `:root { --primary: … }` |

See [docs/INSTANCES.md](../../../../docs/INSTANCES.md).
