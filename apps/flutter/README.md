# Limen mobile app

The iOS / Android client for a Limen server. It pins no server at build time:
on first launch a person types their server's address, and everything else
(name, logo, colours, cities, layouts) comes from that server.

## Run it

```bash
flutter pub get
flutter run
```

The API client in `lib/api/` is generated from the server's OpenAPI document,
and the copy comes from the web app's dictionaries, so after changing either:

```bash
npm run gen:l10n                 # web i18n JSON → ARB → Dart
node tool/generate_api_client.mjs --refresh   # needs OPENAPI_URL, see the script
```

Design tokens are generated too: `npm run build:tokens --workspace @workspace/ui`
from the repository root rewrites `lib/theme/tokens.dart`.

## Making it your own

Name, logo and colours shown *inside* the app follow the connected server and
need no change here. What a server cannot reach is the app's identity on the
device — the id a store listing is tied to and the name under the icon — so a
deployment sets those at build time.

It does that by **adding three files**, never by editing the ones Limen ships.
Each is ignored here and carries a tracked `.example` next to it listing every
key. That is the whole mechanism: a Limen release merges into a deployment's
repository without ever touching, or conflicting with, its identity.

| Add | Sets | Example |
| --- | --- | --- |
| `android/instance.properties` | `applicationId`, `appName` | [`instance.properties.example`](android/instance.properties.example) |
| `ios/Flutter/Instance.xcconfig` | `LIMEN_BUNDLE_ID`, `LIMEN_APP_NAME` | [`Instance.xcconfig.example`](ios/Flutter/Instance.xcconfig.example) |
| `instance.json` | `LOCK_SERVER`, `TILE_URL`, `CITY_ID` | [`instance.json.example`](instance.json.example) |

Every key in `instance.json` is optional and matches `lib/config/env.dart`;
drop the ones you do not set. It is passed whole to the build, so a key that is
not one of those becomes a define nothing reads — keep the file to what the app
asks for.

```sh
cp android/instance.properties.example android/instance.properties
cp ios/Flutter/Instance.xcconfig.example ios/Flutter/Instance.xcconfig
cp instance.json.example instance.json
# edit all three, then
flutter build apk --dart-define-from-file=instance.json
```

With none of them present — Limen itself, and CI — every value falls back to
the neutral default: `org.limen.app`, "Limen", and the server picker shown
rather than locked.

`LOCK_SERVER` is the one that changes what the app *is*. Set it and the build
is pinned to a single server with no picker, which is how an operator ships
their own app to their own store listing instead of pointing people at the
shared client. Leave it unset and the app is the shared client, where the
address is chosen at runtime. One codebase, two distribution models;
`lib/config/env.dart` has the detail.

Two things deliberately stay fixed. The Android `namespace` and the
`kotlin/org/limen/app` folder keep their names: they name the generated `R`
class and the package on disk, which the store never sees and a deployment has
no reason to move. Signing keys are a deployment's own and are ignored here
(`*.jks`, `key.properties`).

Icons are not covered by this. Replace `android/app/src/main/res/mipmap-*/` and
`ios/Runner/Assets.xcassets/AppIcon.appiconset/` in your own repository — those
are files Limen ships, so a release can conflict with them; keep the change to
the image files alone.
