# Visual review with Playwright

Use Playwright and Chromium to review the rendered Merkado interface as part of
frontend work. The tooling is a repository development dependency and does not
ship with either deployed application.

## Setup

The repository pins the compatible Node release in `.nvmrc`. When using nvm,
install and select it without replacing the system Node used by other
services:

```bash
nvm install
nvm use
```

Install the repository dependencies and the Playwright Chromium build:

```bash
npm install
npx playwright install chromium
```

Use Node 22.13 or newer, matching the repository's root package requirement.
The Chromium build, trace viewer support and npm packages are kept out of the
deployed web and API runtimes.

On Linux, install the browser's operating-system libraries with
`npx playwright install-deps chromium` when Chromium reports a missing shared
library. This step changes the development machine only. In containers running
as root, the review script adds Chromium's `--no-sandbox` flag.

## Review a staging page

The default target is the public staging marketplace:

```bash
npm run visual:review
npm run visual:review -- --viewport mobile
npm run visual:review -- --viewport mobile --width 320 --height 844
npm run visual:review -- --viewport desktop --theme dark
```

The script writes full-page and viewport screenshots, a JSON report, a
Playwright trace and a browser video under `.artifacts/visual-review/`. These
artifacts are local and ignored by Git. Open the PNG files in an image viewer to
review the actual rendering. Use the trace with `npx playwright show-trace
.artifacts/visual-review/desktop-trace.zip` to replay the page and inspect DOM
snapshots, network activity and screenshots along the timeline.

Use `--url` to target a specific staging route, `--theme` for `light`, `dark`
or `system`, `--width` and `--height` for exact viewport dimensions, and
`--selector` to capture one component and report its bounding box and computed
layout and typography styles. Use `--mask` with comma-separated CSS selectors
to cover private elements in screenshots. Use `--output` to save artifacts
elsewhere. For example:

```bash
npm run visual:review -- --url https://merkado.datalab.ar/market --viewport desktop --selector main
```

Masks use a neutral gray by default; set `--mask-color` to another CSS color
when a lighter or darker neutral suits the page theme.

The report includes the page title and URL, resolved theme, viewport and document dimensions,
landmarks, browser console errors, uncaught page errors, and an axe accessibility
scan. The axe results are automated signals for follow-up, not a substitute for
keyboard and screen-reader review.

## Sign in and reproduce interactions

For member flows, provide actions using a staging test account and save the
resulting cookies and local storage to a private state file. Never commit
credentials, action files containing credentials, or storage-state files. Keep
them outside the repository. Playwright can load a state file with
`--auth-state /secure/path/merkado-test-user.json`.

Use a JSON action list to interact with the page and capture each resulting
state. Selectors should identify stable roles or labels when possible:

```json
[
  {
    "action": "fill",
    "selector": "input[name=email]",
    "value": "seller@example.test"
  },
  {
    "action": "fill",
    "selector": "input[name=password]",
    "value": "from-your-secret-store"
  },
  { "action": "click", "selector": "button[type=submit]", "waitMs": 1000 }
]
```

Save that file outside Git, then pass it with `--actions /secure/path/login.json`
and `--save-auth-state /secure/path/merkado-test-user.json`.
The script restricts the saved state file to its owner. Supported actions are
`click`, `fill`, `check`, `uncheck`, `selectOption`, `focus`, `press` and `scroll`.
The trace, video and numbered screenshots preserve the interaction
sequence and visible transitions. Screenshot masks do not redact trace/video
content. Treat all generated artifacts as potentially sensitive when a
signed-in user is involved.

## Frontend workflow

For each user-visible frontend increment, review at least the affected staging
route at desktop and mobile sizes. Capture the relevant component when needed,
check the report and accessibility findings, and replay the trace for interactive
flows. Record visual defects and verify the updated rendering before starting a
separate frontend increment. If a route requires authentication, use a dedicated
staging test account and a private storage state.

The review script supports other reachable deployments and local web servers
through `--url`. Set `PLAYWRIGHT_EXECUTABLE_PATH` to use an existing compatible
Chromium executable instead of Playwright's downloaded browser.
