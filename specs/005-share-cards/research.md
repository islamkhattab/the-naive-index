# Research: Share Cards and Share Sheet (spec 005)

Phase 0 of `/speckit-plan`. Each entry: Decision, Rationale, Alternatives considered. Sources are the installed package docs (the versions the build actually uses) with their upstream URLs.

> Doc sources. The context7 and next-devtools MCP servers were not reachable from the planning session, so every library decision below was checked against the docs shipped in the pinned packages, per CLAUDE.md rule 2 ("`node_modules/next/dist/docs/`"): `node_modules/satori/README.md` (satori 0.64.3), `node_modules/@resvg/resvg-js/README.md` (2.6.2), `node_modules/next/dist/docs/app/api-reference/functions/generate-metadata.md` (Next 16.5.1). The builder should re-confirm R1–R4 through context7 / next-devtools when available and note any drift in the PR.

## R1. Renderer: `satori` → `@resvg/resvg-js`, not `@vercel/og`

- **Decision**: `satori` (0.64.3, already pinned in devDependencies by I0) turns card JSX into SVG; `@resvg/resvg-js` (2.6.2, already pinned) rasterises it to PNG with `font.loadSystemFonts: false`. Script: `scripts/render-cards.tsx`, run with `tsx` (4.23.15, already pinned).
- **Rationale**: spec Clarification Q1. `@vercel/og` wraps the same two libraries for route handlers, and a static export has no route runtime (principle 5). Satori renders text as `<path>` (font embedding on by default), so resvg needs no fonts and output does not depend on the machine's fonts. Sources: https://github.com/vercel/satori#font-embedding, https://github.com/thx/resvg-js#example ("loadSystemFonts: false … faster").
- **Alternatives**: `@vercel/og` `ImageResponse` (needs a route; `opengraph-image.tsx` file convention would prerender, but it renders one image per segment and cannot emit the two share cards or take the `?v=` cache-buster); Playwright screenshots of HTML (slow, heavy, browser-dependent pixels).
- **New dependencies**: none. `satori`, `@resvg/resvg-js`, `tsx` and `react` are already pinned in `package.json` (collisions C1). No lockfile change.

## R2. Satori layout limits drive a dedicated card layer

- **Decision**: card JSX lives in `cards/*.tsx`, flexbox only, inline `style` objects, colors from `config/tokens.ts` (`colors`), no `className`. Reused art: `components/Gauge.tsx` without `needleClassName` and `components/mascot/poses.ts` poses rendered directly (not through `Mascot`, whose wrapper carries a `className`). The page's `Sparkline` and `Stamp` use Tailwind classes, so cards draw their own `CardSparkline` and `CardStamp` with inline styles and the same token colors and status words.
- **Rationale**: Satori supports flexbox and inline styles; `className` is ignored without Tailwind (`tw`) support (https://github.com/vercel/satori#css). `backgroundImage` gradients are supported (README CSS table), so the cork dot texture can be a sparse `radial-gradient`, kept light for PNG size.
- **Alternatives**: editing `Sparkline`/`Stamp` to be Satori-safe (s3-owned files, wave 1 merged; a hub request for zero user value); the experimental `tw` prop (not covered by the token contract tests).

## R3. Fonts: vendored static TTFs, missing glyphs fail the render

- **Decision**: commit under `assets/fonts/`: `Anton-Regular.ttf`, `PermanentMarker-Regular.ttf`, `SpaceMono-Regular.ttf`, `SpaceMono-Bold.ttf`, `Inter-Regular.ttf`, `Inter-SemiBold.ttf` (static instances), plus `OFL.txt` per family. Sources: google/fonts repo (`ofl/anton`, `ofl/permanentmarker`, `ofl/spacemono`) and the rsms/inter release static TTFs. All are SIL OFL 1.1, which allows redistribution with the licence.
- **Missing glyphs**: Satori has no glyph fallback and calls `loadAdditionalAsset(code, segment)` when a segment has no font (https://github.com/vercel/satori#dynamically-load-emojis-and-fonts). The renderer passes a `loadAdditionalAsset` that **throws** `Missing glyph for "<segment>"`, so a tofu box can never ship and no network fetch is possible (FR-009). Status marks (▲ ↗ … ▼) are inline SVG icons (FR-001), not glyphs; the en dash, middle dot, ™ and ® are checked by this guard in the unit render tests.
- **Rationale**: Satori now accepts WOFF2 and variable fonts (README "Fonts"), but variable fonts render only their default instance, so Inter SemiBold needs a static file; TTF keeps to the spec's decision.
- **Alternatives**: reading `next/font` downloads (they live in `.next/` only after a build, WOFF2, subsetted); fetching Google Fonts at render time (network, violates FR-009).

## R4. Next.js metadata on a static export

- **Decision**: `app/share-meta.ts` exports `shareMetadataFor(board, site)` (pure, unit-tested) and `shareMetadata = shareMetadataFor(board, site)`. It sets `openGraph { type: "website", url, siteName, title, description, images: [{ url, width: 1200, height: 630, alt, type: "image/png" }] }` and `twitter { card: "summary_large_image", title, description, images: [{ url, alt }] }`. The image URL is absolute: `${site.url}/cards/og.png?v=<ET date of board.asOf>`.
- **Rationale**: explicit `openGraph.images`/`twitter.images` override any file convention and emit `og:image:width/height/alt` (https://nextjs.org/docs/app/api-reference/functions/generate-metadata#opengraph, #twitter; local: `node_modules/next/dist/docs/app/api-reference/functions/generate-metadata.md` lines 490–514, 714–742). An absolute URL ignores `metadataBase` (same doc, "If a metadata field provides an absolute URL, metadataBase will be ignored"), so the `?v=` query is kept verbatim. The layout already sets `metadataBase` and spreads `shareMetadata` (hub slot).
- **Alternatives**: `app/opengraph-image.tsx` (renders through `next/og` at build; a second render path for the same card, and no cache-buster); a relative URL resolved by `metadataBase` (works, but the spec asks for the absolute URL in the tag; absolute is explicit).

## R5. Where PNGs are written and when they are rendered

- **Decision**: `npm run cards` (already defined: `tsx scripts/render-cards.tsx`) reads `data/latest.json` (or `--in <path>`), validates it with `Latest.parse`, and writes `public/cards/og.png`, `public/cards/age-well.png`, `public/cards/receipt.png` plus `public/cards/manifest.json` (`{ boardSha256, files: { id: sha256 } }`). If the manifest's `boardSha256` matches and the three files exist with matching hashes, it exits 0 without rendering (idempotent, keeps 004's 60 s budget when called twice). A `prebuild` script (hub request HR-1, escalated: `package.json`) makes `npm run build` render first, so `next build` copies `public/cards/` into `out/cards/`. PNGs are never committed (spec 004 Clarification; `.gitignore` hub request HR-2).
- **Rationale**: Next copies `public/` into the export (https://nextjs.org/docs/app/guides/static-exports). `prebuild` is a standard npm lifecycle hook, so the hub-owned Playwright webServer (`npm run build && …`) and 004's workflow both get fresh cards without editing either file.
- **Alternatives**: committing PNGs (repo bloat, 004 rejected it); rendering inside `next build` via a route (no runtime under static export).

## R6. Determinism (FR-009, SC-004)

- **Decision**: (a) the PNG encoder output of resvg carries no timestamp or text chunks; (b) every input is the board plus committed fonts and config, never the clock (the receipt time is `board.asOf`); (c) the barcode and receipt number come from an FNV-1a hash of `asOf` and `index` (pure helpers). Tests: render the Dec 8 board twice in one process and assert byte equality (all platforms); a golden SHA-256 per card in `tests/unit/cards/golden.json`, asserted only when `process.env.CI && process.platform === "linux"` (spec Clarification Q1). The golden file is seeded by running `UPDATE_GOLDEN=1 npx vitest run tests/unit/cards/golden.test.ts` inside `node:24` on Linux (Docker), or from the first CI log; seeding instructions live in `quickstart.md`.
- **Alternatives**: hashing on macOS (resvg's anti-aliasing can differ across CPU/SIMD paths; the spec scopes the golden to Linux CI).

## R7. Featured signal: `pickFeaturedSignal` (lib/featured.ts)

- **Decision**: pure `pickFeaturedSignal(board, configs): BoardSignal | null`.
  1. If `board.lastFlip` names a signal present on the board whose `score !== null`, return it.
  2. Otherwise, among signals with `kind === "scored"` and `score !== null`, return the largest `|score|`; ties → larger `weightBp`; then config order (deterministic).
  3. Otherwise return `null`.
  Never-read signals (`score === null`) are never featured (spec Edge Cases, hub note). Event tiles (`score === null`) are excluded by the same rule.
- **Null board**: `render-cards` exits non-zero with `No featured signal: every scored signal is unread` and writes nothing, so the last deployed PNGs keep serving (principle 6, fail loud, serve stale). The OG card still needs the post, so there is no partial render.
- **Rationale**: one shared selector for FR-003 and FR-004 (Clarification Q3). Lives in `lib/` because it is pure scoring-adjacent logic; tests first (principle 4).

## R8. "NEEDED" line on the age-well receipt

- **Decision**: render `NEEDED` followed by the signal's config `bullIf` copy, upper-cased (Dec 8: `NEEDED ...... UNDER 4.5%`). For a human-read featured signal the same line applies.
- **Rationale**: PRD §8 asks only for "needed"; `bullIf` is the existing config copy for exactly that (principle 3) and works for band, rule and human signals. The spec's literal "NEEDED < 4.50%" comes from the design mock (principle 9: design text never creates a requirement), and deriving a comparator plus unit format from band tables is fragile (cf. `bullThreshold`'s documented limits in `components/evidence-model.ts`).
- **Follow-up**: hub request HR-4 asks the operator to amend AS-3.1's expected text to `NEEDED UNDER 4.5%` (non-blocking; the e2e/unit check asserts the config-derived string).
- **Alternatives**: a new `needed` field per signal in `signals.config.ts` (escalated file and schema change for one string).

## R9. Card copy lives in a new `config/cards.ts`

- **Decision**: a new s5-owned `config/cards.ts` holds all card and sheet copy and tuning: titles ("Did this post age well?", "Today's market, itemized", "*** RECEIPT ***", "CASHIER: SOME GUY ON X", "TOTAL VIBE", "NO REFUNDS. NOT FINANCIAL ADVICE.", "READ BY A HUMAN · {date}", "(human-read)", "not read yet", "(stale)", "READS AS", "NEEDED", "SRC: {source}", "AS OF {date}"), the card specs (id, width, height, file name, download name template, alt template), max string lengths, sheet labels (Download, Copy link, Post to X, Post to LinkedIn, Close, Link copied, fallback label), and the X/LinkedIn URL templates. Reused from `config/site.ts`: `disclaimer`, `fredNoticeShort`, `domainLabel`, `url`, `tagline`, `shareText`, `parodyLabel`, `humanReadLabel`, `meterName`, `evidence.statusWord`, `share.*`, `mascotCaption`.
- **Rationale**: principle 3 (copy in `config/`). A separate file avoids a third concurrent edit of hub-owned `config/site.ts` (s6 is requesting `site.ledger` keys in the same wave), the same precedent as s1's `config/scoring.ts`. Recorded in Complexity Tracking because principle 3 enumerates the config files; collisions §2 update requested as HR-3.
- **Alternatives**: hub request to add `site.cards` (merge contention with s6, slower).

## R10. Text fitting

- **Decision**: every dynamic string passes through `clip(text, max)` (pure, `cards/model.ts`): if longer than `max` code points, cut to `max − 1` and append `…`. Max lengths are in `config/cards.ts` (e.g. receipt line label 28, post text 110, post name 22, note 60, zone 24). Satori boxes also get `overflow: hidden` as a backstop. A long-label fixture (`tests/unit/cards/fixtures.ts`, labels and notes at 2× max) and the 12-signal Dec 8 board are rendered in tests; the PNG dimensions are asserted, and the model's text output is snapshot-tested (Clarification Q5).
- **Rationale**: the model is where truncation is testable without pixels; Satori's `lineClamp`/`textOverflow` only apply to text without inline children (README CSS table), so they are a backstop, not the rule.

## R11. Proving every card carries the disclaimer and domain (SC-002)

- **Decision**: each card module exports `XCard(model)` returning a React element; `collectText(element)` (pure, `cards/text.ts`) walks the element tree and returns its strings. Unit tests assert, per card: the disclaimer (or, on the receipt card, the PRD §8 short form "NO REFUNDS. NOT FINANCIAL ADVICE." **and** the full disclaimer line, since FR-002 says "every card … the disclaimer"), `site.domainLabel`, the FRED short notice (all three cards carry it: each card's stamp or marks derive from FRED data, and one rule is simpler than a per-card condition), and no `@` character anywhere (principle 7).
- **Note on the receipt card**: FR-002 allows the short form only "where PRD §8 specifies" it; the spec's "What changes" says every card shows the full line. Plan: the receipt shows both (short form as the receipt's footer joke, full line in small print). This satisfies both sentences.

## R12. Share sheet: native `<dialog>` and the s2 contract

- **Decision**: `components/ShareSheet.tsx` becomes `"use client"`. It renders a `<dialog aria-labelledby="share-sheet-title">` that stays closed until opened. A `useEffect` registers a `SHARE_OPEN_EVENT` listener that calls `dialog.showModal()` synchronously, then `e.preventDefault()` only if `dialog.open` is true (the s2 contract: the trigger falls back to copying the link otherwise). It stores `document.activeElement` as the invoker and restores focus on the `close` event. Escape closes it natively (`cancel` event); a visible Close button (≥ 44px) calls `dialog.close()`. `showModal()` makes the rest of the page inert (https://html.spec.whatwg.org/multipage/interactive-elements.html#dom-dialog-showmodal), meeting the "background inert" clarification without touching hub files.
- **Thumbnails** mount only after the first open (`opened` state): `next/image` with `unoptimized` (already global), fixed `width`/`height`, `loading="lazy"`, alt from the card spec. Nothing loads before the click, so Lighthouse is unaffected.
- **Status message**: the s2 `#share-status` region sits outside the modal dialog, so it is inert and drawn under the top layer while the sheet is open. The sheet therefore has its own `role="status" aria-live="polite"` line inside the dialog for "Link copied" and the fallback. The s2 region is still used by the trigger's own fallback path when the sheet could not open (contract unchanged).
- **Copy link**: `navigator.clipboard.writeText(shareUrl)`; on rejection or no API, show a read-only, auto-selected `<input>` with the URL and a label (Edge Case "No clipboard").
- **Alternatives**: a custom focus trap (more code, worse than native modal semantics); reusing the s2 status region (hidden behind the modal).

## R13. Share URLs and prefilled text

- **Decision**: pure helpers in `cards/model.ts`:
  - `shareText(board)` = `fill(site.shareText, { index, zone: zoneName, bullish, bearish, domain: site.domainLabel })` → "Today's market vibe: 45 — 47 Tabs Open. 2 bullish, 3 bearish. naiveindex.com" (Clarification Q6: no `url` param).
  - `xIntentUrl(text)` = `https://x.com/intent/post?text=${encodeURIComponent(text)}`.
  - `shareUrl(board)` = `${site.url}/?d=<ET date of asOf>`; used by LinkedIn (`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`) and by Copy link (it is "the site URL" with the day marker, per Clarification Q2 "Shared page URLs get `?d=` appended").
  - `downloadName(card, board)` = `naive-index-<id>-<YYYY-MM-DD>.png`.
  - Post actions are `<a target="_blank" rel="noopener noreferrer">`, not `window.open`, so they work without JS popups and are testable by `href`.
- **Guard**: a unit test asserts no `@` in the share text for the Dec 8 board and the long-label board.

## R14. Human-read and stale on cards

- **Decision**:
  - Age-well, human-read featured signal: show `signal.display` (the note, clipped) and `READ BY A HUMAN · <readAt date>` in place of value and sparkline; source line `SRC: <source.name>`.
  - Age-well, FRED featured signal: value, `SRC: <source.name>`, `AS OF <asOf>`; if `signal.stale`, the value is ink on paper with a `STALE · <asOf>` line (no opacity, principle 8).
  - Receipt: one line per signal in board order: label, then the mark icon and word. Suffixes: `(human-read)` for human-read, `not read yet` for `score === null && asOf === null` (non-event), `(stale)` when `stale`. No figures on the receipt (design and Clarification 2026-12-09b), so the board-level `AS OF <ET datetime>` covers principle 2.
  - All dates come from the board, never the render time (Edge Case "Stale board").
- **Mark icons**: inline SVG paths per status (up triangle, up-right arrow, three dots, down triangle, dash for neutral) beside the word: color never alone (principle 8).

## R15. Performance and size budgets (FR-001, FR-010)

- **Decision**: fonts are read once per run; the three cards render sequentially in one process. Tests assert each PNG ≤ 300 KB and the three-card render < 20 s (`performance.now()` around `renderCards`). Expected cost is a few seconds (s2's Satori test renders six images in well under that). PNG size is kept down by flat fills and a sparse dot texture; if a card exceeds 300 KB, reduce texture density first.

## R16. Ports, evidence, Lighthouse

- **Decision**: e2e runs on `PORT=3005` (collisions C14). Evidence: `EVIDENCE=1` copies the rendered PNGs and sheet screenshots (1280 and 390) to `factory/evidence/s5/`. Lighthouse is run only by the evaluator.
