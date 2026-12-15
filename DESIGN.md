# Keyword Press design system ("Press Room")

A print-shop neubrutalist system: cool paper stock, heavy ink rules, hard offset shadows, sharp corners,
acid yellow ground, electric blue signal, coral alerts and condensed industrial display type. It is a
deliberate break from the original Keyword Sheeter look (dark terminal, yellow glow, tracked mono capitals).

## Tokens

All colours and fonts live in `:root` in `src/styles.css`. Nothing else declares a literal colour or font.

| Role | Token | Value |
| --- | --- | --- |
| Page paper | `--paper` | `#edf0f5` (cool light grey-blue, not cream) |
| Deep paper | `--paper-2` | `#e2e7ef` |
| Panel surface | `--surface` | `#fbfcfe` |
| Ink text and rules | `--ink` | `#15171c` |
| Secondary text | `--ink-soft` / `--muted` | `#2b2f3a` / `#4b5162` |
| Hero ground / primary fill | `--yellow` | `#ffdd3d` |
| Signal / links / focus links | `--blue` | `#2547f5` |
| Alerts and danger fills | `--coral` | `#ff6b5a` |
| Success and informational | `--mint` | `#62e3a7` |
| Navigational accent | `--orange` | `#ff9f43` |

Tint variants (`--blue-soft`, `--coral-soft`, `--mint-soft`, `--orange-soft`, `--yellow-soft`, `--blue-wash`)
carry ink text always. Grey text never sits on a coloured fill.

Structure:

- Borders: `--border: 2px`, `--border-thick: 3px`, solid `--ink`.
- Radius: `0` everywhere.
- Shadows: `--shadow-sm` 2px, `--shadow-md` 4px, `--shadow-lg` 6px, `--shadow-xl` 10px, all `Xpx Ypx 0 var(--ink)`.
  No blur, no coloured glow.
- Spacing: multiples of 4px (4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64, 80).
- Motion: `--dur: 140ms`, `--ease: cubic-bezier(0.2, 0, 0, 1)`; only `transform`, `opacity`,
  `background-color`, `color`, `border-color`, `box-shadow`; reduced-motion turns transitions off.

## Typography

| Role | Face | Weight | Usage |
| --- | --- | --- | --- |
| Display | Big Shoulders Display (900) | 900 | Hero H1, section H2, step numerals, stat values, wordmark |
| Body / UI | Archivo Variable | 500, 700 | Everything else: labels, buttons, nav, prose, table headers, badges |
| Data | JetBrains Mono | 500 | Keyword strings, CSV / negative textarea, numeric counts |

Rules that follow from the type system:

- Uppercase only on the wordmark and display headings (line-height 1.02 or higher).
- Labels, nav links, table heads, chips, tags and buttons are sentence case and untracked.
- Functional text is never below 12px; body text is 15.5px at 1.55 line height; running prose max-width 62-68ch.
- Fonts are self-hosted via `@fontsource` (no external font CDN).

## Layout signatures

- **Masthead:** ink bar, yellow press-mark tile, wordmark with "Press" in a yellow block. Not sticky.
- **Hero:** flat yellow slab with a three-line condensed uppercase headline and one sentence. The search form
  (the workbench) sits on the slab with a 10px ink shadow. Headline, sentence and Generate button all fit
  inside 1280x800.
- **Press form:** one bordered grid with rows separated by ink rules: seed + full-height Generate cell,
  four option cells, scan direction segmented control and recursive switch strip, details and project
  actions. No nested input boxes.
- **Panels:** white surface, 3px ink border, 6px ink shadow (sidebar panels use 2px + 4px for hierarchy).
  Inside panels there are no inner cards: sections use top borders, strips and flat tags.
- **Table:** ink header bar, sticky inside the scroll body, hairline row dividers, pale yellow row hover,
  solid yellow selected rows, flat boxed intent badges, outlined score bars.
- **Results preview:** full-bleed white band inside the modal with a blue-wash tip strip. No fake browser
  chrome.
- **Footer:** ink band with the wordmark, one-line product tagline, Privacy, Terms, Back to top and share buttons.
  Attribution to the original inspiration lives in the README, not in the interface.

## What was removed from the first build (AI-UI tells)

Glow shadows, yellow gradient border glow, blurred translucent header, dot-grid hero, pill/rounded cards,
tracked uppercase mono labels everywhere, emoji as icons (brain, flame, tree, gem), three equal feature
cards with icon tiles above headings, nested boxed sub-cards, centred hero with accented word, card-within-card
table header, lower-contrast placeholders, sub-11px text and long unbroken prose lines.

## Audits

Tools used (both open source):

- **Hallmark** (`Nutlope/hallmark`) `scripts/sloplint.mjs` on `src` + `index.html`, editorial genre, app scope.
  Before: 271 FAIL, 111 REFLEX, 22 WARN. After the Press Room rewrite: **0 FAIL, 2 WARN**. The two WARNs are
  heuristic long-label notices for "Fetch market intel" and "Copy phrase match"; both controls carry
  `white-space: nowrap` and do not wrap at 320px.
- **Impeccable** (`pbakaus/impeccable`) `impeccable detect` on source and the rendered page.
  Before: 24 findings (dark glow, 3 icon-tile stacks, nested cards, 6 undersized UI text, 4 low-contrast,
  6 long-line, tiny text, unbalanced heading, straggler). After: **0 source findings, 0 rendered findings**.
  The five intentional neubrutalist hard-offset shadows are waived in markup with
  `data-impeccable-ignore="hard-offset-shadow"`, as the rule itself recommends.

Re-run before shipping UI changes:

```bash
npx impeccable detect src/ index.html
npx impeccable detect http://127.0.0.1:8787     # needs the server running
```

With Hallmark checked out locally:

```bash
node <hallmark>/skills/hallmark/scripts/sloplint.mjs src index.html --genre editorial --scope app
```
