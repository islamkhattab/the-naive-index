# Quickstart: validating the evidence board (s3)

## Prerequisites
- Worktree `the-naive-index-wt/s3` on branch `s3-evidence`, rebased on `mvp` after HR-1 landed (`grep -n "evidence:" config/site.ts`).
- `npm ci` done; Playwright browsers installed.

## 1. Unit (offline, ~1 min)
```bash
npm run check          # lint + typecheck + Vitest (includes tests/unit/evidence/**)
npx vitest run tests/unit/evidence
```
Expected: helper tests pass (grouping order, tilt bounds, dates "Dec 7", countdowns "in 1 day, 0 h" and "in 1 day, 18 h", thresholds 4.5 / 2.0 / 90 / 3.0 / 0.5 / 2.0 / 100), guardrail test passes, Dec 8 golden test still passes.

## 2. e2e (static export, desktop 1280 + mobile 390)
```bash
PORT=3003 npm run e2e                                   # whole suite incl. hub skeleton.spec.ts
PORT=3003 npx playwright test tests/e2e/evidence.spec.ts --project=desktop --project=mobile
```
Expected: groups in order Bullish (2), Improving (3), Pending (4), Bearish (3), no Neutral group; 12 cards, 12 source links; flips change one card; `aria-expanded` toggles; reduced motion swaps instantly; at 390px 4 cards plus "Show all 12 signals ↓", then all 12, focus on the first new card, status "Showing all 12 signals"; zero axe violations; `factory/evidence/s3-stale.png` written.

Note: the fixture's group counts differ from `verdict.counts` (pending 2) because event tiles and jobs carry statuses but aren't counted in the verdict; the legend shows `verdict.counts`, the group headings count cards.

## 3. Build
```bash
npm run build          # static export to out/
```

## 4. Manual / evaluator
- Serve `out/` on 3003 (`PORT=3003 npm start`) and check 1280px and 390px: no horizontal scroll, tilts stable across reloads, focus ring visible on paper and yellow faces.
- Keyboard: Tab to a flip button, Enter and Space flip; focus stays; the hidden face can't be tabbed into.
- Lighthouse (evaluator or hub only, collisions C14): Performance ≥ 90, Accessibility ≥ 95, desktop and mobile.
