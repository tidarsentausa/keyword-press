# Contributing to Keyword Press

Thanks for wanting to improve Keyword Press. Issues and pull requests are welcome.

## Local setup

Requires Node.js 20 or newer. The production bundle is tracked in `dist/`, so a clone runs immediately:

```bash
git clone <your-fork-url>
cd keyword-press
node server/index.js          # http://127.0.0.1:8787, no npm install needed
```

For development:

```bash
npm install
npm run dev:server            # API + built app on http://127.0.0.1:8787
npm run dev                   # Vite with hot reload on http://localhost:5173 (proxies /api)
```

## Before opening a pull request

```bash
npm test           # node:test unit and hygiene tests
npm run build      # production build must succeed
git add dist       # dist/ is tracked: commit the regenerated bundle with frontend changes
```

Read [`AGENTS.md`](AGENTS.md) first; it documents the architecture, API contract and UI conventions. Do not
introduce server dependencies, CDN assets, analytics, cookies or environment-specific values (hostnames, IPs,
personal paths). `tests/hygiene.test.js` guards the most important of these.

If you touch UI files, keep the existing interface conventions intact:

- Use the tokens in `src/styles.css` (`:root`) for every colour and font. No literal colours or font names
  in rules outside the token block.
- Zero border radius, ink rules (2px or 3px), hard offset shadows with no blur, flat fills. No gradients,
  glows, blur filters or glass panels.
- Labels, buttons, table heads, tags and nav links are sentence case, untracked. Uppercase is reserved for
  the wordmark and display headings (Big Shoulders Display).
- Minimum body size 15px, functional text never below 12px. Modals, drawers and panels should be usable on a
  390px wide screen, and every interactive element needs a visible `:focus-visible` state.
- Motion is transform and opacity only, with a `prefers-reduced-motion` fallback.
- Run the affected screens in a browser at desktop and 390px mobile widths before opening a pull request.

## Code conventions

- Frontend: React 19 function components with hooks, plain CSS, no UI kit.
- Backend: zero-dependency Node ESM in `server/`. Shared pure helpers live in `shared/`.
- Keep seed keywords out of logs. Request logs record method, path, status and timing only.
- New data sources or market providers should degrade gracefully (partial results, clear notices) and respect
  upstream rate limits.

## Reporting bugs

Include the browser or Node version, the seed keyword and settings (source, mode, language, region), and what
you expected versus what happened. Do not paste your whole history JSON unless it is needed; it contains your
search terms.
