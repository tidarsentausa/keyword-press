# Keyword Press

**Long-tail keyword research, hot off the press.** A free, self-hostable keyword tool that mines live
autocomplete from Google, YouTube, Bing and Wikipedia, labels search intent, scores relevance, and reads live
news coverage for market context. Built for digital marketers who want a fast tool with no signup, no credits
and no tracking.

![Keyword Press home page](docs/screenshot-desktop.png)

| Results and market intelligence | Mobile |
| --- | --- |
| ![Keyword Press results](docs/screenshot-results.png) | ![Keyword Press on mobile](docs/screenshot-mobile.png) |

## Credit and lineage

Keyword Press is an independent rebuild **inspired by [Keyword Sheeter](https://keywordsheeter.xyz)**
(`keywordsheeter.xyz`), originally created by Batu. The workflow, feature set and data-source choices follow
that tool. The name, visual identity and codebase are new, and this project is not affiliated with or endorsed
by the original author. Attribution lives here in the README and in the first commit; the interface itself
carries no third-party branding.

## Self-contained by design

- **Prebuilt app included.** The production bundle lives in `dist/` in this repository. A fresh clone runs with
  `node server/index.js` (Node.js 20 or newer). No `npm install`, no build step, no registry access needed on
  the host.
- **Zero server dependencies.** `server/` imports only Node built-ins and local files. There is no Express,
  dotenv, axios or database driver. A test in `tests/hygiene.test.js` enforces this.
- **No external frontend assets.** React, fonts (Big Shoulders Display, Archivo, JetBrains Mono), icons and CSS
  are bundled locally. No CDN, no Google Fonts, no remote images, no analytics or tag managers, no cookies.
- **No third-party proxies or callbacks.** The browser talks only to your own origin; the Content Security Policy
  is `'self'`. The server makes outbound HTTPS calls only to the public data endpoints listed under
  [Network requirements](#network-requirements) (plus your own SearXNG instance if you opt in with `SEARX_URL`).
- **No database and no accounts.** Nothing is stored on the server. Projects are JSON downloads; history lives in
  the browser's localStorage.
- **No environment coupling.** No cloud services, queues, Redis or filesystem writes are required. One Node
  process, one port, in-memory caches.

---

## What it does

**Keyword mining**
- **Four live sources:** Google Web, YouTube, Bing and Wikipedia (per-language editions).
- **Search modes:** Standard (A-Z suffixes, prefixes or both), Questions (who, what, where...) and Comparison
  (vs, or, alternative...).
- **Wildcard (`*`):** put `*` anywhere in the seed (`best * for dogs`) to expand it across the language alphabet.
- **Recursive mode:** every suggestion becomes a new seed until you press Stop or reach 10,000 keywords.
- **34 languages and 41 regions** with per-language alphabets, question words, comparison terms, stop words,
  suffixes, intent dictionaries and headline patterns.
- Live progress (queries done, keywords found, pending), gentle pacing, retries and rate-limit notices.

**Results workspace**
- Sortable table with search intent badges and a 0-1400 heuristic relevance score.
- Include and exclude filters (comma = OR) plus minimum word count.
- **Tree view** that groups filtered keywords under leading topic words, ignoring seed words so groups stay useful.
- Copy as broad, `[exact]`, `"phrase"` or `#hashtags`; build a **negative keyword list**; open **bulk allintitle**
  checks.
- **Search result preview** modal with a generated title, description and SEO tip.
- **CSV export** (UTF-8 BOM) filtered by intent: `Keyword, Intent, Source, Relevance, Modifier, WordCount`.
- Wide mode, top-500 on-screen rendering with a note to export the rest.
- **Projects:** save and load JSON; recent-search **History** drawer (localStorage, last 10); shareable `?q=seed`
  links.

**Analysis sidebar**
- **Market intelligence:** topic trend (Trending now, Evergreen coverage or Neutral), coverage DNA (opportunity
  level, UGC easy-win domains, listicle / how-to / year patterns), context keywords, top sources.
- **Topic cloud**, **common phrases (n-grams)**, **intent distribution** and **session data**.

**Landing page and extras**
- How it works, what you get, FAQ accordion, privacy policy and terms modals.
- Bookmark / PWA install button, web app manifest, self-hosted fonts, full mobile layout.

---

## Design: "Press Room" neubrutalism

Keyword Press looks nothing like a dark terminal or a default SaaS template, on purpose. The identity is a print
shop: cool paper stock, heavy ink rules, hard offset shadows, sharp corners, an acid-yellow hero slab, electric
blue signal and coral alerts, set in condensed industrial display type.

- **Display:** Big Shoulders Display 900. **Body and UI:** Archivo (variable, 500/700). **Data:** JetBrains Mono
  (keyword strings, numbers, CSV).
- **Tokens only:** every colour and font resolves through `:root` in `src/styles.css`. Zero gradients, glows,
  blur filters or glass panels; radius is 0 everywhere; shadows are `Xpx Ypx 0 ink`.
- **Labels are sentence case and untracked.** Uppercase is reserved for the wordmark and display headings.
- **No emoji icons, no icon-tile feature cards, no cards inside cards.** Inline SVG icons from one hand-drawn set.
- **Accessible by default:** visible `:focus-visible` rings, 4.5:1 text contrast, 12px minimum functional text,
  reduced-motion fallback, no horizontal scroll from 320px to 1920px.

The system is documented in [`DESIGN.md`](DESIGN.md). The redesign was swept with two open-source design linters:

| Tool | Before (first build) | After (Press Room) |
| --- | --- | --- |
| [Hallmark](https://github.com/Nutlope/hallmark) `sloplint` | 271 FAIL, 111 REFLEX, 22 WARN | **0 FAIL, 2 WARN** (both confirmed benign) |
| [Impeccable](https://github.com/pbakaus/impeccable) `detect` | 24 findings | **0 source, 0 rendered** |

The two remaining Hallmark warnings are length heuristics on "Fetch market intel" and "Copy phrase match"; both
controls already carry `white-space: nowrap` and never wrap. Intentional neubrutalist hard shadows are waived in
markup with Impeccable's documented `data-impeccable-ignore="hard-offset-shadow"` attribute.

---

## Quick start

### Run it now (no install, no build)

Requirements: **Node.js 20 or newer**. The prebuilt frontend is already in `dist/`.

```bash
git clone <your-repo-url> keyword-press
cd keyword-press
node server/index.js
# open http://127.0.0.1:8787
```

`PORT` and `HOST` can be set in the environment (see [Configuration](#configuration)). Nothing is downloaded or
written to disk.

### Docker

```bash
docker build -t keyword-press .
docker run --rm -p 8787:8787 -e TRUST_PROXY=1 keyword-press
# open http://localhost:8787
```

The image binds to `0.0.0.0:8787` and has a `HEALTHCHECK` on `/api/health`.

### Development setup

```bash
npm install
npm run dev:server   # API + built app on http://127.0.0.1:8787
npm run dev          # Vite with hot reload on http://localhost:5173 (proxies /api to :8787)
```

Other scripts:

```bash
npm run build        # rebuild dist/ (commit the regenerated files -- dist/ is tracked)
npm test             # 27 unit tests (node --test)
npm start            # production server from dist/
```

---

## Full self-host guide

This walkthrough covers a small Linux VPS or home server. The same process works on macOS and Windows.

### 1. What you need

- **Node.js 20+** (Node 24 LTS recommended) or Docker.
- **One free TCP port**, default `8787`, bound to `127.0.0.1` unless you set `HOST=0.0.0.0`.
- **Outbound HTTPS (443)** from the server to the public data endpoints. No inbound access is needed from the
  internet if you put a reverse proxy in front.
- Optional: a domain name and a reverse proxy for HTTPS. HTTPS is recommended so clipboard copy and PWA install
  work in every browser.

### Network requirements

The app itself loads everything from your origin. The **server** calls:

| Host | Used for |
| --- | --- |
| `suggestqueries.google.com` | Google Web and YouTube autocomplete |
| `api.bing.com` | Bing autocomplete |
| `*.wikipedia.org` | Wikipedia autocomplete |
| `news.google.com` | Market intelligence coverage |
| your `SEARX_URL` host (optional) | Extra web results for market intelligence, only if configured |

If your egress firewall uses an allowlist, permit those hosts. No other outbound traffic occurs: there is no
telemetry, update check or license call. The UI loads offline from the bundled assets, but keyword and market
results naturally require these upstreams.

### 2. Install without a build step (recommended)

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin keywordpress
sudo git clone <your-repo-url> /opt/keyword-press
# or copy the folder, then:
sudo chown -R keywordpress:keywordpress /opt/keyword-press
```

Run it once in the foreground to confirm:

```bash
cd /opt/keyword-press
sudo -u keywordpress PORT=8787 HOST=127.0.0.1 node server/index.js
# from another shell:
curl -s http://127.0.0.1:8787/api/health
# {"ok":true,"service":"keyword-press","version":"1.0.0","uptime":3}
```

### 3. Keep it running with systemd

Create `/etc/keyword-press.env` (readable only by the service user):

```bash
sudo install -m 600 -o root -g root /dev/null /etc/keyword-press.env
sudo tee /etc/keyword-press.env >/dev/null <<'EOF'
NODE_ENV=production
PORT=8787
HOST=127.0.0.1
TRUST_PROXY=1
RATE_LIMIT_SUGGEST=1200
RATE_LIMIT_MARKET=30
SEARX_URL=
QUIET=0
EOF
```

Create `/etc/systemd/system/keyword-press.service`:

```ini
[Unit]
Description=Keyword Press
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=keywordpress
Group=keywordpress
WorkingDirectory=/opt/keyword-press
EnvironmentFile=/etc/keyword-press.env
ExecStart=/usr/bin/node server/index.js
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ProtectKernelTunables=true
ProtectControlGroups=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=true
LockPersonality=true

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now keyword-press
systemctl status keyword-press
journalctl -u keyword-press -f      # logs: one line per request, no seed keywords
```

Adjust `ExecStart` if `node` lives elsewhere (`which node`). `HOST=127.0.0.1` is correct when a reverse proxy runs
on the same machine; use `HOST=0.0.0.0` only if clients connect to the port directly (for example inside a
container).

### 4. Put HTTPS in front (reverse proxy)

Any reverse proxy works. Keep the app on `127.0.0.1:8787` and set `TRUST_PROXY=1` so per-IP rate limiting reads
`X-Forwarded-For` from the proxy.

**Caddy** (`/etc/caddy/Caddyfile`) gets certificates automatically:

```caddyfile
keyword.example.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:8787
}
```

**nginx** (`/etc/nginx/sites-available/keyword-press`):

```nginx
server {
    listen 80;
    server_name keyword.example.com;

    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
```

Then issue a certificate (`sudo certbot --nginx -d keyword.example.com`) and reload. Open only ports 80 and 443
in the host firewall; leave 8787 closed to the public internet when proxying.

Why HTTPS matters: browsers only expose `navigator.clipboard` and PWA installation in secure contexts. Over plain
HTTP on a LAN address the copy buttons fall back to a legacy method, and “Install app” will not appear.

### 5. Optional: private access on a tailnet

If you only need access from your own devices, skip the public reverse proxy and use Tailscale Serve, which
terminates HTTPS with a valid certificate and keeps the app off the public internet. Use a dedicated HTTPS port
rather than 443: browsers silently upgrade `http://` to `https://`, so claiming 443 on a hostname that already
serves another app (Forgejo, Gitea, a dashboard) would shadow that app.

```bash
tailscale serve --bg --https=8787 http://127.0.0.1:8787
# -> https://<machine>.<tailnet>.ts.net:8787/   (tailnet only, not Funnel/public)
tailscale serve status            # inspect mappings
tailscale serve --https=8787 off  # remove this mapping
```

Devices need the Tailscale app connected to the same tailnet and must open the `https://` URL with the port
explicitly. Keep `HOST=127.0.0.1`; only Tailscale Serve talks to the app.

### 6. Deploy on a PaaS (Render, Railway, Fly.io, and similar)

- **Build command:** `npm ci && npm run build` (or skip the build and run the committed `dist/` directly).
- **Start command:** `node server/index.js` or `npm start`.
- **Environment:** `HOST=0.0.0.0`, `PORT` from the platform (most platforms inject it), `TRUST_PROXY=1`.
- **Health check path:** `/api/health`.
- Use a single instance. Caches and rate limits are in memory per process.

### 7. Docker Compose example

```yaml
services:
  keyword-press:
    build: .
    restart: unless-stopped
    ports:
      - "127.0.0.1:8787:8787"
    environment:
      TRUST_PROXY: "1"
      RATE_LIMIT_SUGGEST: "1200"
      RATE_LIMIT_MARKET: "30"
      SEARX_URL: ""
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:8787/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]
      interval: 30s
      timeout: 4s
      retries: 3
```

Pair it with Caddy or nginx on the host, or with a reverse proxy container on the same Docker network.

### 8. Static-only hosts

Cloudflare Pages, Netlify and GitHub Pages cannot run the `/api/*` routes by themselves. Two options:

1. Run the Node server (or Docker image) on a VPS, Fly.io, Render, Railway or similar and put a CDN or proxy in
   front; or
2. Serve `dist/` statically and port `server/lib/suggest.js` and `server/lib/market.js` to your platform's
   functions or Workers. They rely only on `fetch` and the helpers in `shared/`.

### 9. Configuration

Copy `.env.example` as a reference. The server reads standard environment variables and does **not** auto-load
`.env`; use `EnvironmentFile=` in systemd, `-e` in Docker, `node --env-file=.env server/index.js`, or your host's
environment settings.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | HTTP port. |
| `HOST` | `127.0.0.1` | Bind address. Use `0.0.0.0` in containers or PaaS. |
| `TRUST_PROXY` | `0` | Set `1` only behind a trusted reverse proxy so rate limiting uses `X-Forwarded-For`. |
| `RATE_LIMIT_SUGGEST` | `1200` | Suggestion requests per IP per minute. |
| `RATE_LIMIT_MARKET` | `30` | Market intelligence requests per IP per minute. |
| `SEARX_URL` | empty | Optional: base URL of a self-hosted SearXNG instance with JSON output enabled. Web results are merged into market intelligence. |
| `QUIET` | `0` | Set `1` to silence request logs. |

Request logs contain only method, path, status and duration. Seed keywords are never logged. Caches (10 minutes
for suggestions, 5 minutes for market data) and rate-limit counters live in memory and reset on restart.

### 10. Upgrades, backups and monitoring

- **Upgrade:** `git pull` (or copy the new release) and restart the service. If you rebuilt the frontend yourself,
  `npm ci && npm run build` before restarting. There are no migrations.
- **Backups:** nothing needs backing up on the server. Keyword projects are JSON files downloaded by users;
  search history lives in each browser's localStorage.
- **Health check:** `curl -fsS http://127.0.0.1:8787/api/health` (or your public URL).
- **Monitor:** watch the health endpoint and, for public instances, request-rate limiter responses. Logs go to
  stdout/stderr (journald, Docker logs or your PaaS log viewer).
- **Rollback:** check out the previous commit or image tag and restart.

### 11. Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| `EADDRINUSE` on start | Another process uses the port. Change `PORT` or stop the other service. |
| Search returns 0 or stalls on Google | Google is throttling autocomplete from your server IP. Wait a moment, or switch the source to YouTube, Bing or Wikipedia. The UI shows a notice when throttled. |
| `429` with `code: "rate_limited"` | The upstream source is throttling (often Wikimedia). Results already collected are kept; wait briefly and retry. |
| “Unable to fetch external data” in market intel | Google News returned no items for that seed. Try a broader seed or check outbound access to `news.google.com`. |
| All clients share one rate limit | You are behind a proxy but `TRUST_PROXY` is not `1`, or your proxy does not send `X-Forwarded-For`. |
| Copy buttons or PWA install behave oddly | The page is served over plain HTTP. Use HTTPS (reverse proxy or Tailscale Serve). |
| Frontend shows “has not been built yet” | `dist/` is missing. `git checkout -- dist` or run `npm run build`. |
| Empty results in Docker on a restricted network | Allow outbound HTTPS to the hosts in [Network requirements](#network-requirements). |

### 12. Security checklist for public instances

- [ ] App listens on `127.0.0.1` and a reverse proxy terminates TLS; port 8787 is not exposed publicly.
- [ ] `TRUST_PROXY=1` is set only when a trusted proxy is actually in front.
- [ ] Rate limits suit your traffic (defaults are generous for a single team, modest for the open internet).
- [ ] Health endpoint monitored; logs reviewed; no seed keywords appear in logs.
- [ ] No `.env` or local files were committed. The only tracked build output is `dist/`.
- [ ] Audit outputs from Hallmark and Impeccable are still clean after any UI change.

---

## Architecture

```
index.html              Vite entry document (meta, manifest, icon)
src/                    React 19 frontend (Vite, plain CSS, bundled fonts)
  components/           Header, SearchForm, ResultsPanel, MarketIntel, AnalysisPanels, modals, ...
  lib/engine.js         BFS keyword miner, modifier query builder, relevance scoring, abort support
  lib/analysis.js       Topic cloud, n-grams, intent profile, tree grouping
  lib/export.js         CSV, clipboard, project save/load, download helpers
  config/locale.js      Accessors for the shared locale data
shared/
  locale-data.json      Services, regions, languages, alphabets, question/comparison terms, intent dicts, UGC list
  text.js               Pure text helpers shared by browser and server (topics, stemming, intent classification)
server/
  index.js              Zero-dependency HTTP server: static dist/, security headers, gzip, ETag, API, rate limits
  lib/suggest.js        Autocomplete proxy (Google/YouTube/Bing/Wikipedia), TTL cache, dedupe, 429 handling
  lib/market.js         Google News RSS (+ optional SearXNG), trend, sources, context keywords, coverage DNA
  lib/rss.js            Dependency-free RSS/Atom parser with entity decoding and publisher-domain extraction
  lib/cache.js          TTL/LRU cache
  lib/rate-limit.js     Per-IP fixed-window limiter
dist/                   Prebuilt frontend (tracked so clones run without npm install)
docs/                   Screenshots used in this README
tests/                  Unit and repo-hygiene tests (node --test)
```

### API

| Route | Description |
| --- | --- |
| `GET /api/health` | `{ ok, service, version, uptime }` for probes. |
| `GET /api/suggest?q=&service=&lang=&country=` | Returns `{ suggestions: [...] }` in autocomplete display order. `service`: `google`, `youtube`, `bing` or `wikipedia`. Cached 10 minutes; identical in-flight requests are de-duplicated. |
| `GET /api/market?q=&lang=&country=` | Returns `{ trend, competitors, lsiKeywords, serpAnalysis, sources, lastUpdated }`. Cached 5 minutes. |

All responses are JSON. Invalid parameters return `400`, client rate limits `429` with `Retry-After`, upstream
failures `502`, and upstream throttling `429` with `code: "rate_limited"`.

### Why a backend proxy?

Autocomplete endpoints are not CORS-enabled and RSS feeds cannot be read cross-origin from the browser. The
original tool used browser JSONP plus public CORS proxies for feeds, which are unreliable. A small server gives
caching, pacing, retries and per-IP limits, and keeps the browser talking only to your own domain.

---

## Data sources and behavior notes

- **Google Web, YouTube and Bing** autocomplete were verified working during the rebuild. Sample run:
  `digital marketing` returns 493 keywords in about 3 seconds.
- **Wikipedia** uses the MediaWiki `opensearch` API with a descriptive User-Agent, sequential pacing and cache.
  Wikimedia's anonymous rate limit is tight from shared IPs; when throttled the run keeps partial results and
  shows a notice instead of hanging.
- **Market intelligence** uses **Google News RSS**, which returned clean, locale-aware coverage (about 100 items,
  30 to 60 publisher domains) across tested languages and regions. Top sources come from each item's
  `<source url>` publisher domain.
- **Bing RSS was deliberately dropped.** During testing, `bing.com/search?format=rss` returned irrelevant results
  and, for some parameter combinations, adult spam, which is unsafe to display. For web SERP data, connect your
  own **SearXNG** via `SEARX_URL` (verified with a mock: web results merge into sources, context keywords,
  easy-win UGC detection and headline patterns). Public SearXNG instances and other free SERP endpoints were
  bot-walled.
- **Score (0-1400)** is a heuristic, not search volume: autocomplete rank (max 350), seed coverage (max 450),
  source weight (seed 200, comparison 120, modifier 100, question 80), conciseness (150 down to 10) and an
  exact-seed bonus (150).
- **Trend:** from the top 20 news items. With more than 3 items, 30% or more published in the last 72 hours means
  Trending; otherwise Evergreen. Too few items means Neutral.

## Differences from the original Keyword Sheeter

- **New identity and UI:** Keyword Press with the Press Room neubrutalist design system instead of the dark
  terminal look. Attribution to Keyword Sheeter is kept in this README and the first commit, not in the app UI.
- **English UI**; all 34 data languages remain selectable. The original shipped partial UI translations.
- **No analytics, tracking, ads or cookie banner.** No cookies are set; history lives in localStorage.
- **Bugs fixed:** tree view grouped everything under "Others" because of a case mismatch; the score bar was never
  populated (relevance was hardcoded to 0); CSV and JSON escaping was fragile; Google News items yielded
  `news.google.com` as every competitor; Wikipedia requests are paced and cached.
- **Removed:** the hidden non-functional "AI Content Strategist" stub, archive-rewritten URLs, third-party
  tracking and the original author's personal contact details.
- **Added:** server-side proxy with caching and per-IP rate limits, optional SearXNG integration, structured
  progress and rate-limit notices, unit and hygiene tests, prebuilt `dist/`, Docker image, CI workflow, security
  headers (CSP, nosniff, frame deny), gzip and ETag.

## Known limitations

- Autocomplete-based research does not provide search volume. Treat scores, intents, context words and trend
  signals as directional heuristics.
- Topic cloud and n-grams tokenize on whitespace and Unicode letters, tuned for space-delimited languages; CJK
  text has limited segmentation.
- Wikipedia and Google availability depends on their rate limits for your server's IP.
- Market intelligence needs news coverage for the seed; very niche terms can return "Unable to fetch external
  data."
- UI strings are English only; caches and rate limits are in memory, so run a single instance and expect cold
  caches after a restart.

## Contributing

Issues and pull requests are welcome. See [`CONTRIBUTING.md`](CONTRIBUTING.md) for setup and the design-system
checklist, and [`AGENTS.md`](AGENTS.md) for a detailed guide to the architecture, conventions and audit commands
used by coding agents.

## License

[MIT](LICENSE).

## Credits

- **Inspiration:** Keyword Sheeter (`keywordsheeter.xyz`) by Batu, archived copy referenced via the Internet
  Archive Wayback Machine capture of 2026-01-09. Feature set and workflow follow that tool; this project is an
  independent rebuild and is not affiliated with or endorsed by the original author.
- **Design audit tooling:** [Nutlope/hallmark](https://github.com/Nutlope/hallmark) and
  [pbakaus/impeccable](https://github.com/pbakaus/impeccable), both open source.
- **Fonts:** Big Shoulders Display, Archivo and JetBrains Mono (SIL Open Font License), self-hosted via
  `@fontsource`.
