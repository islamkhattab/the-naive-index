# Quickstart: validate spec 005

Prerequisites: `npm ci`; hub requests HR-1 (`prebuild`) and HR-2 (`.gitignore`) applied on `mvp` and rebased in. Port 3005 (collisions C14).

## 1. Render the cards from the Dec 8 fixture
```
npm run cards
```
Expect three lines (`og.png 1200x630 …`, `age-well.png 1200x675 …`, `receipt.png 1080x1080 …`), each ≤ 300 000 B, total < 20 s. Run it again: `cards up to date`.

Open `public/cards/*.png` and check by eye (AS-1.1, AS-3.1, AS-4.1):
- OG: 45, "47 Tabs Open", zone strip with marker, Bond Guy post with "Overheard on X · parody" and a BEARISH stamp, mascot polaroid "me, today", tagline sticky, naiveindex.com on caution tape, disclaimer, FRED notice.
- Age-well: black, "Did this post age well?", Bond Guy post, 5.03%, NEEDED UNDER 4.5%, READS AS BEARISH, sparkline, SRC: FRED DGS10, big BEARISH stamp, domain, disclaimer.
- Receipt: yellow, "Today's market, itemized", 12 lines with icon + word marks, counts, TOTAL VIBE 45, 47 Tabs Open, CASHIER: SOME GUY ON X, DEC 8 2026 · 2:00 PM ET, NO REFUNDS. NOT FINANCIAL ADVICE., disclaimer, domain, barcode.

## 2. Unit tests
```
npm test -- tests/unit/cards
```
Covers `pickFeaturedSignal`, the models (text, truncation, share URLs), the metadata, card text contents, sizes, byte budget, determinism, the missing-glyph guard and timing.

Golden hashes (Linux CI only). To seed or update after an intended visual change:
```
docker run --rm -v "$PWD":/w -w /w node:24 bash -c "npm ci && UPDATE_GOLDEN=1 npx vitest run tests/unit/cards/golden.test.ts"
```
Commit `tests/unit/cards/golden.json` with the change.

## 3. Share sheet in the browser
```
PORT=3005 npm run e2e -- tests/e2e/share.spec.ts
EVIDENCE=1 PORT=3005 npm run e2e -- tests/e2e/share.spec.ts   # also writes factory/evidence/s5/*.png
```
Manual pass at 1280 and 390: click Share → dialog with three thumbnails; Tab cycles inside; Escape returns focus to the Share button; Download saves `naive-index-og-2026-12-08.png`; Copy link shows "Link copied"; Post to X opens the intent with "Today's market vibe: 45 — 47 Tabs Open. 2 bullish, 3 bearish. naiveindex.com"; LinkedIn opens share-offsite for `…/?d=2026-12-08`.

## 4. Head tags
```
npm run build && grep -o '<meta[^>]*\(og:\|twitter:\)[^>]*>' out/index.html
```
Expect `og:image` = `https://the-naive-index.pages.dev/cards/og.png?v=2026-12-08`, width 1200, height 630, alt, and `twitter:card` summary_large_image.

## 5. Gate
```
npm run check && npm run e2e && npm run build
```
Then the evaluator (read-only) collects its own evidence, runs Lighthouse (Performance ≥ 90, Accessibility ≥ 95), and the operator does AS-1.3 (X and LinkedIn inspectors) after deploy.
