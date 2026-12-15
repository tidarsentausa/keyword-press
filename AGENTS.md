# AGENTS.md — working on Keyword Press

Guidance for coding agents (and humans) editing this repository. Read this before changing code, docs or
deployment files.

## What this project is

Keyword Press is a free, self-hostable keyword research tool. It mines live autocomplete from Google Web,
YouTube, Bing and Wikipedia, classifies search intent, scores relevance (0-1400 heuristic), reads Google News
coverage for market context, and exports keywords as CSV or JSON.

Stack:

- **Frontend:** React 19 + Vite 8, plain CSS (`src/styles.css`), bundled fonts, no UI kit, no Tailwind.
- **Backend:** zero-dependency Node ESM (`server/`), Node 20+ built-ins only.
- **Shared:** pure text helpers and locale data used by both sides (`shared/`).
- **Runtime shape:** one Node process serves the prebuilt `dist/` and the `/api/*` routes.

## Non-negotiable rules

1. **Keep the server dependency-free.** Files under `server/` may import only `node:*` built-ins and relative
   modules. `tests/hygiene.test.js` enforces this. Do not add Express, dotenv, axios, fastify, etc.
2. **Keep `dist/` committed and current.** `dist/` is tracked so a fresh clone runs with `node server/index.js`
   and no `npm install` or build step. After any change under `src/`, `public/` or `index.html`, run
   `npm run build` and include the regenerated `dist/` files in the same change.
3. **Stay self-hosted and private by default.** No CDN scripts, Google Fonts, analytics, tag managers, remote
   images, cookies or telemetry. `tests/hygiene.test.js` blocks remote asset and tracker patterns. The browser
   talks only to its own origin (CSP in `server/index.js` is `'self'`).
4. **Only these outbound calls are allowed from the server:** Google/YouTube autocomplete
   (`suggestqueries.google.com`), Bing autocomplete (`api.bing.com`), Wikipedia (`*.wikipedia.org`), Google News
   RSS (`news.google.com`), and the optional operator-configured `SEARX_URL`. Do not add third-party CORS
   proxies, fonts, shorteners or callbacks.
5. **Never log or persist seed keywords server-side.** Request logs keep method, path, status and duration only.
   Browser history and projects stay in localStorage or user-downloaded files.
6. **No environment-specific or personal data in the repo.** No hostnames, IPs, tailnet names, home-lab paths,
   emails, tokens or screenshots of private data in code, docs, tests, comments or examples. Use placeholders
   such as `your-domain.example`, `<tailnet>.ts.net`, `127.0.0.1`.
7. **No invented facts in the UI.** Do not add testimonials, customer counts, “trusted by” logos, fake search
   volumes or 0-100 difficulty numbers presented as real metrics. Score, intent, trend and coverage signals are
   labelled as heuristics.
8. **No leftover `.xyz` / Keyword Sheeter branding in the interface.** Attribution lives only in `README.md`.
   `tests/hygiene.test.js` fails if `keywordsheeter` or `.xyz` appears in `index.html`, `src/` or `public/`.

## Commands

Run from the repository root.

| Task | Command |
| --- | --- |
| Run production server (no install needed) | `node server/index.js` -> http://127.0.0.1:8787 |
| Install dev dependencies | `npm install` |
| Build frontend into `dist/` | `npm run build` |
| Unit tests | `npm test` (Node test runner, `tests/*.test.js`) |
| API server with reload | `npm run dev:server` |
| Vite dev server (proxies `/api` to 8787) | `npm run dev` |
| Hallmark sloplint | `node <hallmark>/skills/hallmark/scripts/sloplint.mjs src index.html --genre editorial --scope app` |
| Impeccable detect (source) | `npx impeccable detect src/ index.html` |
| Impeccable detect (rendered) | `npx impeccable detect http://127.0.0.1:8787` (server must be running) |

There is no linter or formatter configured beyond `npm test` and `npm run build`; match the existing style
(2-space indent, single quotes, semicolons, ESM).

## Repository map

```
index.html              Vite entry document (meta, manifest, icon)
src/main.jsx            React entry, imports fonts and styles.css
src/App.jsx             App state: config, results, search run, history, projects, wide mode
src/config/locale.js    Accessors over shared/locale-data.json
src/lib/engine.js       Keyword miner (BFS queue), modifier expansion, relevance score, abort support
src/lib/analysis.js     Topic cloud, n-grams, intent profile, tree grouping
src/lib/export.js       CSV builder/download, clipboard formats, project save/read
src/components/         Masthead, SearchForm, StatusBanner, ResultsPanel, MarketIntel, AnalysisPanels,
                        SessionStats, LandingContent, Footer, HistoryDrawer, Modal, modals, ShareButtons, icons
src/styles.css          Design tokens (:root) + all UI styles (the only stylesheet)
shared/locale-data.json Services, regions, languages, alphabets, question/comparison terms, intent dicts, UGC list
shared/text.js          normalizeText, stemWord, extractTopics, classifyIntent (used by browser and server)
server/index.js         HTTP server: static dist, security headers, gzip, ETag, /api routes, rate limits
server/lib/suggest.js   Autocomplete proxy + 10 min TTL cache + in-flight dedupe + 429 handling
server/lib/market.js    Google News RSS (+ optional SearXNG) -> trend, competitors, LSI, coverage DNA; 5 min cache
server/lib/rss.js       Minimal RSS/Atom parser, entity decoding, <source url> publisher domains
server/lib/cache.js     TtlCache (LRU eviction)
server/lib/rate-limit.js Fixed-window per-IP limiter
server/lib/locale.js    Loads locale-data.json for the server; builds merged intent configs
tests/                  node:test suites (text, rss, engine, analysis/export, server utils, repo hygiene)
dist/                   Prebuilt frontend (tracked; never edit by hand)
docs/                   README screenshots
Dockerfile              Multi-stage build (node:24-alpine), runtime serves dist + API
```

## API contract

- `GET /api/health` -> `{ ok: true, service: "keyword-press", version, uptime }`
- `GET /api/suggest?q=&service=google|youtube|bing|wikipedia&lang=&country=` ->
  `{ query, service, lang, country, suggestions: string[], cached }`.
  - Invalid params -> `400 { error }`.
  - Upstream failure -> `502 { error, suggestions: [] }`.
  - Upstream throttling -> `429 { error, code: "rate_limited", suggestions: [] }` + `Retry-After`.
  - Client rate limit -> `429 { error: "Too many requests. Please slow down.", suggestions: [] }`.
- `GET /api/market?q=&lang=&country=` ->
  `{ query, trend, competitors: [{ domain, count }], lsiKeywords: [{ word, count, percentage }], serpAnalysis: { opportunityLevel, easyWins, titlePatterns, avgTitleLength }, sources: { web, news }, lastUpdated, cached }`.
- Static: hashed files under `/assets/*` get `Cache-Control: immutable`; `index.html` gets `no-cache`; unknown
  extension-less routes fall back to `index.html`. Path traversal is rejected.

Keep response shapes backward compatible with `src/lib/engine.js`, `src/components/MarketIntel.jsx` and saved
project JSON files (`{ config, results, history, contextData, timestamp }`).

## Frontend behavior notes

- **Search engine (`src/lib/engine.js`):** breadth-first over a queue of seed queries. For each seed it asks
  autocomplete for the exact seed, then expands modifiers (`buildModifierQueries`) and queries them in batches
  of 5 (1 at a time for Wikipedia) with 170-290 ms pacing. Recursive mode pushes new suggestions back into the
  queue. Hard cap `MAX_KEYWORDS = 10000`. Abort via `AbortController`; partial results are kept.
- **Relevance score:** `scoreRelevance` = rank (max 350) + seed coverage (450) + source weight
  (seed 200 / comparison 120 / modifier 100 / question 80) + conciseness (150 down to 10) + exact-seed bonus 150,
  clamped to 0-1400. If you change the scale, update `src/styles.css` bar math, tests and README.
- **Intent:** `classifyIntent` checks `transactional -> commercial -> informational -> navigational` by substring
  against per-language term lists, else `mixed`.
- **Tree view:** `getTreeGroups(results, language, seed)` extracts topics from filtered results, drops topics
  that contain a seed token, then assigns each keyword once; leftovers go to `Others`.
- **Market intel race guard:** `MarketIntel.jsx` bumps a request ref in an effect cleanup and ignores stale
  responses. Keep that guard when editing.
- **History:** `localStorage["keyword_history"]`, newest first, capped at 10.
- **URL prefill:** `?q=` or `?seed=` fills the seed field and shows a notice; it does not auto-run.
- **State reset:** starting a search clears results and market data; `ResultsPanel` clears selection when the
  result list becomes empty. Restoring history aborts any running search.

## Backend behavior notes

- `server/lib/suggest.js` caches successes for 10 minutes (4000 entries), dedupes identical in-flight keys, retries
  once after 150 ms, and retries short 429 cool-downs (<= 2 s). Longer upstream 429s (Wikimedia often returns
  20-50 s windows) fail fast with `code: "rate_limited"`. Wikipedia uses a descriptive User-Agent and the client
  queries it sequentially.
- `server/lib/market.js` uses **Google News RSS only** by default. Bing RSS was removed on purpose: during
  testing it returned irrelevant and unsafe results. Never reintroduce it without a validation layer. Web
  results are merged only when `SEARX_URL` points at an operator-run SearXNG instance with JSON output enabled.
- Trend logic: top 20 news items; more than 3 items and >= 30% published in the last 72 h -> `trending`,
  otherwise `evergreen`; too few items -> `neutral`.
- Environment variables: `PORT` (8787), `HOST` (127.0.0.1), `TRUST_PROXY` (0), `RATE_LIMIT_SUGGEST` (1200/min),
  `RATE_LIMIT_MARKET` (30/min), `SEARX_URL` (empty), `QUIET` (0). Read them in `server/index.js` only; tests and
  docs should override via env, never hardcode deployment values.
- Security headers on every response: CSP (`default-src 'self'`, no inline scripts), `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`. Do not loosen CSP to add a CDN; bundle assets.

## Design system ("Press Room" neubrutalism)

The visual identity is intentional and audited. Full reference: `DESIGN.md`. Summary:

- **Tokens only:** every colour and `font-family` must resolve through `:root` in `src/styles.css`; no literal
  hex/rgb/named colours or font names in rules. The stamp comment on the first two lines of the stylesheet must
  stay.
- **Palette:** `--paper #edf0f5`, `--surface #fbfcfe`, `--ink #15171c`, `--yellow #ffdd3d`, `--blue #2547f5`,
  `--coral #ff6b5a`, `--mint #62e3a7`, `--orange #ff9f43`. Ink sits on every tinted fill.
- **Shape:** zero border radius, 2px/3px ink borders, unblurred hard shadows (`--shadow-sm` 2px, `--shadow-md`
  4px, `--shadow-lg` 6px, `--shadow-xl` 10px). No gradients, glows, blur/glass, or shadows with blur.
- **Type:** Big Shoulders Display 900 for display headings, numerals and wordmark; Archivo (variable) 500/700 for
  all UI and prose; JetBrains Mono 500 for keyword strings and numeric data only. Do not add another family.
- **Labels:** nav links, buttons, table heads, chips, tags and field labels are sentence case, untracked,
  12.5px or larger. Uppercase is only for the wordmark and display headings (line-height >= 1.02). Never use
  mono for labels. Functional text never below 12px.
- **Spacing:** multiples of 4px for padding, margin and gap. Prose max-width 62-68ch.
- **Interaction:** one hover signal per control (no layout shift, constant border width), `:focus-visible` ring
  on ink, an outline on ink surfaces changed to yellow, `:active` press for shadow buttons, disabled controls keep
  opacity + cursor + the native attribute, transitions only on transform/opacity/colour/shadow properties, and a
  `prefers-reduced-motion` fallback.
- **No card-in-card:** inside `.panel` use borders, bands and flat chips instead of nested bordered boxes.
  Intentional hard shadows carry `data-impeccable-ignore="hard-offset-shadow"`.
- **Icons:** one inline SVG set in `src/components/icons.jsx`; every decorative `<svg>` has explicit
  `aria-hidden="true"` and `focusable="false"`. No emoji as icons.

After UI changes run both audits (commands above). Expected state: Hallmark `0 FAIL` (two label-length WARNs are
known false positives because those controls use `white-space: nowrap`); Impeccable `0` source and `0` rendered
findings. Update `DESIGN.md` numbers if they legitimately change.

## Copy rules

- Plain, concrete English. No em dashes or en dashes, no middle dots, no three-dot ellipses in UI strings (use
  `…`), no stock SaaS buzzwords or invented proof.
- Say what the tool does with its own nouns; avoid “Not X. Y.” cadence.
- Keep the README credit to Keyword Sheeter (`keywordsheeter.xyz`) as the inspiration; keep it out of the UI.

## Definition of done

1. `npm test` passes (add or update tests for logic changes).
2. `npm run build` succeeds and the regenerated `dist/` is staged/committed.
3. If UI changed: manual or Playwright check of seed input, Generate/Stop, filters, sorting, tree view, copy,
   CSV, negative list, allintitle, result preview, market intel, history, project save/load, wide mode and a
   390px mobile viewport (no horizontal overflow).
4. If UI changed: both design audits are clean or diffs are explained in `DESIGN.md`.
5. No secrets, hostnames, IPs, personal paths, `.xyz` links or remote asset URLs were added anywhere.
6. README / AGENTS.md / `.env.example` updated when behavior, env vars, endpoints or setup steps change.

## Do not

- Do not add a database, accounts, sessions, cookies or server-side project storage.
- Do not expose `HOST=0.0.0.0` by default in code or docs examples without saying it is for containers/PaaS.
- Do not disable rate limiting, CSP, `TRUST_PROXY` validation or the static path traversal checks.
- Do not commit `node_modules`, `.env`, logs, Playwright artifacts or screenshots that show private data.
- Do not reintroduce the original dark theme, glow effects, emoji icons, icon-tile feature cards or tracked
  uppercase labels; this project's identity is the Press Room neubrutalist system.
