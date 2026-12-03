# Deploying Limen

A reference deployment on a single Linux server: nginx in front, gunicorn
running the API on a Unix socket, the built web app served as static files.
Adapt it to your host. Where this guide uses `limen.example.org` and `/srv/limen`,
substitute your own domain and directory.

```
https://limen.example.org/        → static web build (nginx)
https://limen.example.org/api/    → nginx → gunicorn (unix socket) → Django
https://limen.example.org/django-admin/  → same gunicorn
```

One origin serves everything, so the browser never makes a cross-origin
request: no CORS to configure, and session cookies work unchanged.

The [Apache variant](#apache-with-an-edge-proxy) covers the two-container
topology used in staging. See the [staging handover](STAGING-HANDOVER-2026-12-01.md)
for the instance setup and deployment changes recorded on December 1.

The core Django commands in this guide (migrate, `collectstatic`, `seed_demo`,
gunicorn on a Unix socket, host checking, static files) have been run against
a fresh database. `cleanup_auth_throttles` is a periodic maintenance command.
`cleanup_opportunity_notices` is a manually run, report-only-by-default
maintenance command; it only deletes when passed `--execute`.
The nginx and systemd snippets and the update procedure in section 9 are
templates: read them before pasting.

## 1. Prerequisites

- A Linux server with nginx and Python 3.12+
- [uv](https://docs.astral.sh/uv/) on the server
- Node 22.13+ on **a build machine**. The server doesn't need Node: you build the
  web app elsewhere and copy `dist/` over.
- A domain pointing at the server, with TLS (see [section 7](#7-tls))

## 2. Layout

```
/srv/limen/
├── app/       ← the repository checkout
├── www/       ← built web app (nginx serves this)
├── static/    ← collectstatic output
├── data/      ← db.sqlite3, tiles.mbtiles (writable by the service user, never web-reachable)
├── run/       ← gunicorn.sock
└── env        ← environment file, mode 600
```

Only `www/` is reachable over HTTP. Keeping source and database in siblings
means neither can be fetched by URL.

Create a dedicated, unprivileged user for the service:

```bash
sudo adduser --system --group --home /srv/limen limen
sudo mkdir -p /srv/limen/{www,static,data,run}
sudo git clone <repository-url> /srv/limen/app
sudo chown -R limen:limen /srv/limen
```

## 3. Configure

Copy [`apps/api/.env.example`](../apps/api/.env.example) to `/srv/limen/env`,
fill it in, and restrict it:

```bash
sudo cp /srv/limen/app/apps/api/.env.example /srv/limen/env
sudo chown limen:limen /srv/limen/env && sudo chmod 600 /srv/limen/env
python3 -c "import secrets; print(secrets.token_urlsafe(64))"   # → DJANGO_SECRET_KEY
```

The API **refuses to start** if `DJANGO_DEBUG=0` and no `DJANGO_SECRET_KEY` is
set, or if debug is on and `DJANGO_ALLOWED_HOSTS` names a public host. Set at
least:

- `DJANGO_SECRET_KEY`: fresh for this deployment, never reused.
- `DJANGO_DEBUG=0`
- `DJANGO_ALLOWED_HOSTS=limen.example.org`
- `DJANGO_CSRF_TRUSTED_ORIGINS=https://limen.example.org`
- `FRONTEND_ORIGIN=https://limen.example.org`
- `DATABASE_URL=sqlite:////srv/limen/data/db.sqlite3`
- `DJANGO_STATIC_ROOT=/srv/limen/static`
- `LIMEN_TILES_FILE=/srv/limen/data/tiles.mbtiles`: where the map tiles set up
  in `/admin/locality` are kept.

## 4. Build and ship the web app

On a build machine, from a checkout of the repository:

```bash
npm install
VITE_BASE=/ npm run build --workspace web
rsync -av --delete apps/web/dist/ you@server:/srv/limen/www/
```

`VITE_BASE=/` builds for the root of the domain. Without it the build targets
`/demo/` (see the comment in `apps/web/vite.config.ts`), for hosts whose root
belongs to something else. Mind the trailing slash on `dist/`: it copies the
folder's *contents*.

## 5. Initialise the API

On the server, as the service user:

```bash
sudo -u limen -s
cd /srv/limen/app/apps/api
uv sync
set -a && . /srv/limen/env && set +a
uv run python manage.py migrate
uv run python manage.py collectstatic --noinput
uv run python manage.py seed_demo      # first deploy only
```

`seed_demo` creates the first administrator and publishes the default layouts.
It prints a **random one-time password** and a TOTP enrolment URI. Save both
immediately; neither is shown again. Pass `--email you@example.org` to choose
the account's address.

## 6. Run it

`/etc/systemd/system/limen-api.service`: a template; check the paths:

```ini
[Unit]
Description=Limen API
After=network.target

[Service]
User=limen
Group=limen
WorkingDirectory=/srv/limen/app/apps/api
EnvironmentFile=/srv/limen/env
ExecStart=/usr/local/bin/uv run gunicorn config.wsgi:application \
  --bind unix:/srv/limen/run/gunicorn.sock \
  --workers 3
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now limen-api
sudo systemctl status limen-api
```

Prove gunicorn works **before** involving nginx, so a failure names its own
layer:

```bash
sudo curl --unix-socket /srv/limen/run/gunicorn.sock \
  -H 'Host: limen.example.org' http://localhost/api/server
```

nginx must be able to reach the socket. If it can't, give its user access to
`/srv/limen/run` (for example, add `www-data` to the `limen` group).

Now nginx, as a template to adapt. This one serves the app from the domain root:

```nginx
server {
    listen 80;
    server_name limen.example.org;

    root /srv/limen/www;
    index index.html;
    client_max_body_size 64M;           # listing photos: up to 6 per post, 10 MB each

    # Single-page app: unknown paths fall back to index.html.
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Content-hashed assets can be cached forever; index.html must not be.
    location ~* \.(js|css|svg|png|jpg|jpeg|woff2?)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    location = /index.html {
        add_header Cache-Control "no-store";
    }

    location /api/ {
        proxy_pass http://unix:/srv/limen/run/gunicorn.sock;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /django-admin/ {
        proxy_pass http://unix:/srv/limen/run/gunicorn.sock;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    location /static/ {                 # Django admin's own assets (WhiteNoise)
        proxy_pass http://unix:/srv/limen/run/gunicorn.sock;
        proxy_set_header Host $host;
    }
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx     # reload, never restart
```

**Map tiles.** `/admin/locality` can upload a tiles file of tens to hundreds of
MB, well past the 64M above. Either raise the limit for that one endpoint, to
match `LIMEN_TILES_MAX_UPLOAD_MB`:

```nginx
    location = /api/locality/tiles {
        client_max_body_size 512M;
        proxy_pass http://unix:/srv/limen/run/gunicorn.sock;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
```

or copy the file to `LIMEN_TILES_FILE` on the server instead: it is used as soon
as it is there. The tiles themselves are served by the API under `/api/tiles/`,
with no file extension, so the asset-caching regex never claims them.

**Serving under a sub-path** (for example `/demo/`): build with the default base
and replace `location /` with a `location ^~ /demo/` block. The `^~` matters:
without it the asset-extension regex above wins and every asset 404s, leaving a
blank page with a working `index.html`.

## 7. TLS

Django must know the original scheme, or it builds `http://` links and refuses
secure cookies. It reads it from `X-Forwarded-Proto`, which the config above
sets from `$scheme`.

- **nginx terminates TLS** (for example Let's Encrypt via certbot): keep
  `$scheme`.
- **A CDN or tunnel terminates TLS** and talks plain HTTP to nginx: hardcode
  `X-Forwarded-Proto https` instead, because `$scheme` would always be `http`.
  **Then the origin must not be reachable except through that CDN or tunnel.**
  Anyone who can reach the origin directly can send the header themselves and
  have Django believe it. Restrict the origin's firewall to the CDN's address
  ranges.

Don't enable a "redirect to HTTPS" at the origin in the CDN case. The origin
only speaks HTTP, so the redirect loops.

## 8. Verify

Work outward; each step isolates one layer.

```bash
# 1. gunicorn alone          (on the server; see section 6)
# 2. nginx → gunicorn        (on the server)
curl -sS -H 'Host: limen.example.org' -H 'X-Forwarded-Proto: https' http://127.0.0.1/api/server
# 3. through the public URL  (from anywhere)
curl -sS https://limen.example.org/api/server
curl -sSI https://limen.example.org/
```

Then, in a browser, sign in at `/admin` with the account from `seed_demo`,
change a layout, publish, and reload the home page.

Django's own admin at `/django-admin/` has no login form. It opens only for a
staff account that has signed in at `/admin` with both factors, and sends
everyone else to that sign-in page.

## 9. Updating

```bash
cd /srv/limen/app && sudo -u limen git pull
cd apps/api && sudo -u limen uv sync
set -a && . /srv/limen/env && set +a
sudo -E -u limen uv run python manage.py migrate
sudo -E -u limen uv run python manage.py collectstatic --noinput
sudo systemctl restart limen-api
```

Rebuild and re-`rsync` the web app when anything under `apps/web` or
`packages/ui` changed. Don't re-run `seed_demo` unless you want to reset the
admin password or re-publish the default layouts.

## 10. Before you expose it

- **Configure proxy-aware rate limiting.** Password, registration and TOTP
  failures use database-backed per-account and per-address limits. The app
  ignores forwarded addresses unless `LIMEN_TRUSTED_PROXY_CIDRS` lists every
  trusted hop between Gunicorn and the client. With local Apache and Gunicorn,
  a blank setting can collapse all visitors into one loopback address bucket.
  Never trust broad LAN ranges or arbitrary peers.
- **Back up** `/srv/limen/data/db.sqlite3` on a schedule. SQLite handles this
  demo-sized, read-heavy workload with a few workers; move to Postgres
  (`DATABASE_URL=postgres://…`) when there is data worth losing. The tiles file
  can be downloaded or generated again, so backing it up is optional.
- Keep `/srv/limen/env` mode `600` and out of backups that leave the machine.
- `SECURE_SSL_REDIRECT` remains off when TLS terminates at an edge proxy; that
  proxy must redirect HTTP to HTTPS and forward `X-Forwarded-Proto` accurately.
  Django emits a one-year HSTS header on production HTTPS responses, but static
  files bypass Django. The staging Apache origin vhost also sets the same
  header on all responses, so it reaches static files through the TLS edge.
  For deployments whose origin does not set HSTS, add it to the edge TLS vhost
  instead. The policy does not include subdomains or enable preload.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Bare `400`, no detail | `DJANGO_ALLOWED_HOSTS` doesn't include the domain |
| API won't start: "must be set" | `DJANGO_SECRET_KEY` missing with `DJANGO_DEBUG=0` |
| `502` from nginx | gunicorn isn't running, or nginx can't read the socket |
| Repeated failed auth requests return `429` | Expected throttle; wait for `Retry-After`. Review the configured per-account/address limits before raising them. |
| Login loops, or "CSRF failed" | `X-Forwarded-Proto` isn't reaching Django, or `DJANGO_CSRF_TRUSTED_ORIGINS` is wrong |
| Redirect loop | origin redirects to HTTPS behind a CDN that already terminates it |
| Blank page, assets 404 | wrong `VITE_BASE` for where you serve it, or the `^~` missing on a sub-path |
| `/admin/design/layout` 404s on refresh | SPA fallback (`try_files … /index.html`) is missing |
| `/django-admin/` sends you to the sign-in page | expected: sign in at `/admin` first, with a staff account |
| An operator lost their authenticator | another operator resets it in `/django-admin/` (Users, "Reset TOTP enrollment"); with nobody to ask, run `uv run python manage.py reset_totp <email>` on the server, then sign in and enrol again |
| `attempt to write a readonly database` | the service user can't write the SQLite file *or its directory* |
| `Control server error … .gunicorn` in the log | harmless: gunicorn can't create its control socket in an unwritable home. Silence it with `--no-control-socket` (gunicorn 25+) |

## Apache with an edge proxy

An edge Apache can terminate TLS and forward requests to port 80 on the app
container. The app container's Apache serves the static Vite build and
proxies Django paths to Gunicorn. Use your own public host and private app
address in place of the examples.

On the edge, the port 80 virtual host can start as follows. The example
address is reserved for documentation.

```apache
<VirtualHost *:80>
    ServerName limen.example.org
    ProxyRequests Off
    ProxyPreserveHost On
    RequestHeader set X-Forwarded-Proto "http"
    ProxyPass        "/" "http://192.0.2.108/"
    ProxyPassReverse "/" "http://192.0.2.108/"
</VirtualHost>
```

After using Certbot on the edge, confirm that the HTTPS vhost uses the same
Host-preserving proxy settings and sets `X-Forwarded-Proto` to `https`.
Keep the app container's HTTP listener on the private network. Enable the
Apache modules used by the vhosts, including `proxy`, `proxy_http` and
`headers`, and check the config before reloading. In the Merkado staging origin
vhost, the following directives cover both static files and proxied API
responses, prevent MIME sniffing and framing, and keep one HSTS value when
Django also sets it:

```apache
Header onsuccess unset Strict-Transport-Security
Header always set Strict-Transport-Security "max-age=31536000"
Header onsuccess unset X-Content-Type-Options
Header always set X-Content-Type-Options "nosniff"
Header onsuccess unset X-Frame-Options
Header always set X-Frame-Options "DENY"
```

This one-year policy does not opt subdomains into HTTPS or request browser
preloading. HSTS is honored by browsers only when the public response is
delivered over valid HTTPS. CT100 terminates TLS and proxies to the CT108
Apache origin, which emits the header for both the static web root and API.

`REMOTE_ADDR` is the peer that connects directly to Gunicorn. If Apache on the
app container proxies locally to `127.0.0.1:8000`, Django sees loopback rather
than the edge proxy. To rate-limit by visitor address, list each trusted hop
between Gunicorn and the client in `LIMEN_TRUSTED_PROXY_CIDRS`, and verify that
each proxy appends `X-Forwarded-For` correctly. For example, a local Apache plus
an edge proxy could use `127.0.0.1/32,192.0.2.10/32`. The limiter walks the
forwarded chain from right to left and selects the first untrusted address; it
ignores the header when the direct peer is outside configured networks. Do not
add broad LAN ranges unless every host in them is a trusted proxy. If this
setting is blank, per-address limits use `REMOTE_ADDR`; with local Apache and
Gunicorn that can be one shared loopback bucket for all visitors.
Schedule `uv run python manage.py cleanup_auth_throttles` once a day to remove
old hashed keys; the command never touches users or sessions. The repository
includes optional
[systemd service](../deploy/systemd/limen-cleanup-auth-throttles.service) and
[timer](../deploy/systemd/limen-cleanup-auth-throttles.timer) templates. Review
their paths and service account for the instance before installing them. To
enable the timer after copying the units into `/etc/systemd/system/`:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now limen-cleanup-auth-throttles.timer
sudo systemctl list-timers limen-cleanup-auth-throttles.timer
```

The timer runs once per day, adds a random delay of up to 30 minutes and runs
missed activations after the host returns.

To inspect notices that were never delivered because their need was closed or
expired, run `uv run python manage.py cleanup_opportunity_notices`. The command
prints the candidate count and changes nothing by default. Pass `--execute` to
delete only those undelivered notice rows; delivered history is preserved. Do
not schedule this cleanup until a notification retention policy is agreed.

On the app container, bind the systemd Gunicorn service to `127.0.0.1:8000`
in place of the Unix socket in [section 6](#6-run-it). The app vhost is:

```apache
<VirtualHost *:80>
    ServerName limen.example.org
    DocumentRoot /srv/limen/www

    <Directory /srv/limen/www>
        Options -Indexes
        AllowOverride None
        Require all granted
        DirectoryIndex index.html
        FallbackResource /index.html
    </Directory>
    <Directory /srv/limen/www/assets>
        FallbackResource disabled
    </Directory>

    ProxyRequests Off
    ProxyPreserveHost On
    ProxyPass        "/api/" "http://127.0.0.1:8000/api/"
    ProxyPassReverse "/api/" "http://127.0.0.1:8000/api/"
    ProxyPass        "/django-admin/" "http://127.0.0.1:8000/django-admin/"
    ProxyPassReverse "/django-admin/" "http://127.0.0.1:8000/django-admin/"
    ProxyPass        "/static/" "http://127.0.0.1:8000/static/"
    ProxyPassReverse "/static/" "http://127.0.0.1:8000/static/"
</VirtualHost>
```

Use the public HTTPS URL for `DJANGO_CSRF_TRUSTED_ORIGINS` and
`FRONTEND_ORIGIN`, and its hostname for `DJANGO_ALLOWED_HOSTS`. Keep the
settings and working directory in the service consistent with where the API
files are deployed. Deploy new hashed web assets first and replace
`index.html` last. Keep old assets until active tabs no longer need them.

A deployment that wants a fixed first-paint favicon can serve a versioned
branding asset and substitute the default `<link rel="icon">` in the HTML
using Apache's `substitute` and `filter` modules. That vhost-specific
configuration must reference an asset that already exists on the instance.
The standard web build still serves its own fallback favicon.
