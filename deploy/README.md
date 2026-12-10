# Static demo deployment

Configure the chosen host and record the release SHA and target before deployment.
For hosted account and production releases, see the [roadmap](../docs/product-roadmap.md).

The app is a client-only SPA on the default demo build (without Supabase env
vars): `npm run build` writes static assets to `dist/`. The repository also
contains an opt-in, local-only Supabase account slice; see `docs/tenant-foundation.md`.
Public pages (`/`, `/about`, `/for-suppliers`) ship as their own static HTML so
link previews and crawlers see the right head and can index them. Every other
path falls back to `app.html`, a static `noindex` shell, so session-bound
routes stay out of search. `VITE_NOINDEX=true` is an optional manual kill switch
(off by default) for a deliberately unindexed build. Set `VITE_SITE_URL` to the
public origin (including a sub-path) so `canonical`, Open Graph and `sitemap.xml`
use the deployed URL instead of the localhost default.

## Option A — Netlify

1. New site from the repo (or `npx netlify deploy --dir=dist`).
2. Copy `deploy/netlify.toml` to the repo root (or paste its `[[redirects]]`).
   It rewrites unknown paths to the noindex `app.html`; public pages keep their
   own static files and stay indexable. Set `VITE_SITE_URL=https://<site>` in
   the site environment.

## Option B — Cloudflare Pages

1. Connect the repo; build `VITE_SITE_URL=https://<site> npm run build`, output
   `dist`.
2. Copy `deploy/_redirects` and `deploy/_headers` into `dist/` (or the publish
   root) so unknown paths rewrite to the noindex `app.html`. Do not add a global
   `X-Robots-Tag: noindex`; it would also deindex the public pages.

## Option C — Vercel

1. Import the repo; framework preset Vite, output `dist`.
2. Copy `deploy/vercel.json` to the repo root (`app.html` fallback, public pages
   indexable). Set `VITE_SITE_URL=https://<site>` in the project environment.

## Option D — GitHub Pages (sub-path caveat)

A project site is served under `/<repo>/`, so set Vite `base` before building:

```bash
VITE_BASE="/<repo>/" VITE_SITE_URL="https://<owner>.github.io/<repo>" npm run build
```

Then publish `dist/` (e.g. to a `gh-pages` branch). The Pages workflow
(`.github/workflows/deploy-demo.yml`) already builds with the base and the site
URL and copies `app.html` to `404.html` for the noindex SPA fallback.

## Safety checklist before publishing

- [ ] Record the exact **demo** commit, target and operating mode.
- [ ] The **demo banner** is visible on every screen.
- [ ] `public pages` (`/`, `/about`, `/for-suppliers`) return `index, follow`;
      private/auth/workspace routes still return `noindex, nofollow`.
- [ ] `canonical`, Open Graph and `sitemap.xml` use the deployed origin from
      `VITE_SITE_URL` (not `http://localhost:4173`).
- [ ] `VITE_NOINDEX=true` is set **only** for a deliberately unindexed build
      (it is off by default and is not part of the deploy configs).
- [ ] No secrets, real data, analytics or external calls are added to enable the
      host.
- [ ] Rollback is agreed (delete the deployment; nothing persists server-side).

## Option E — serve it directly on this host (no new account, no domain)

`deploy/serve-local-demo.sh` builds `dist/` and serves it with nginx on a
**dedicated port** (default `8080`), reversibly:

```bash
./deploy/serve-local-demo.sh          # listens on port 8080; local check at 127.0.0.1:8080
./deploy/serve-local-demo.sh 8090     # a different port
```

It does **not** touch any other site, domain, certificate, DNS record or cloud
firewall rule on the host. It builds with `VITE_SITE_URL=http://127.0.0.1:$PORT`;
override `VITE_SITE_URL` when the demo is exposed under another origin. Undo:

```bash
sudo rm /etc/nginx/sites-enabled/horeca-demo && sudo systemctl reload nginx
sudo rm -rf /var/www/horeca-demo
```

Nginx listens on all IPv4 and IPv6 interfaces on the chosen port. The script's
request to `127.0.0.1` is a local smoke check, not an access restriction.
Reachability from other hosts depends on the firewall and network; the script
does not change firewall rules or DNS. On this host, only ports 22/80/443 are
reachable from the internet, and 80/443 already serve an unrelated production
site. Keep the chosen port blocked from networks that should not reach the demo.

## Option F — publish under a hostname with free TLS (this host)

`deploy/serve-domain-demo.sh` serves the demo under **your** subdomain on ports
80/443 with a free Let's Encrypt certificate, **without touching any other vhost
or certificate** on the host (it matches your `server_name` only):

```bash
# after you add:  demo.spokogastro.bond  A  34.116.173.67
./deploy/serve-domain-demo.sh demo.spokogastro.bond you@example.com
```

Prerequisites:

1. Add a DNS **A** record: `<sub>.spokogastro.bond -> 34.116.173.67`.
   If the provider proxies (Cloudflare orange cloud), set it **DNS-only** so the
   HTTP-01 challenge can be served.
2. Ports 80 and 443 must be reachable from the internet (they already are here,
   because the existing site uses them).

The script builds `dist/` with `VITE_SITE_URL=https://<host>` (override it if the
public origin differs), installs an isolated vhost, runs `certbot --nginx`
(which edits only the matching server block), and verifies HTTPS. On a redeploy
with an existing certificate it migrates this managed vhost to the indexable
build: it removes the legacy global `noindex` response header and repoints the
SPA fallback from `/index.html` to the noindex `app.html` shell, validates
nginx and reloads; other sites and Certbot TLS blocks are untouched. It then
verifies the raw robots directives: the homepage matches the directive in the
build artifact (so a deliberate `VITE_NOINDEX=true` build expects `noindex,
nofollow`) and a private route always returns `noindex, nofollow`. Undo:

```bash
sudo certbot delete --cert-name <host>
sudo rm /etc/nginx/sites-enabled/horeca-demo-domain && sudo systemctl reload nginx
sudo rm -rf /var/www/horeca-demo
```

It is a client-only static build: no backend, no real orders, no external
service is called. The repo's opt-in local Supabase slice is not part of this
static build.
