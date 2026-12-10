# Evaluator hand-off: spec 006 (stream s6)

Branch `s6-ledger`. Preview and e2e use `PORT=3006`: `PORT=3006 npm run e2e` (builds, serves `out/`, runs desktop 1280 and mobile 390). Kill anything left on 3006 afterwards.

## Scenario to test map

| Scenario | Test (file `tests/e2e/ledger.spec.ts` unless noted) |
|---|---|
| US1-1, SC-001 default By weight, order, no h3 | "US1 evidence order › default is By weight, heaviest first, no group headings"; unit `tests/unit/ledger/order.test.ts` |
| US1-2 By trend by click, Enter, Space | "By trend by click, Enter and Space restores the spec 003 grouping" |
| US1-3 flipped card kept, focus stays | "a flipped card stays flipped, focus stays on the toggle" |
| US1-4 390px four heaviest, Show all (mobile only) | "390px: four heaviest first, Show all, trend keeps the expanded state" |
| US1-5 buttons, aria-pressed, 44px, focus ring, axe | "real buttons, aria-pressed, 44px, keyboard focus ring, words, axe" |
| Edge: no JavaScript | "US1 without JavaScript", "US3 without JavaScript" |
| US2-1 ten rows, five cells, receipts | "ten rows in weight order with the five cells and receipts"; unit `checklist-model.test.ts` |
| US2-2 total 100%, sum guard | "total reads 100%..."; unit "checklistModel total" |
| US2-3 stale, never-read | "US2 checklist variants" (stale row, never-read row); unit "stale and never-read" |
| US2-4 no horizontal scroll 1280/390/320 | "no horizontal scroll at 1280, 390 and 320..." |
| US2-5 position and heading | "sits after the evidence, directly before the outro..." |
| US3-1 four math lines | "four math lines in config order..."; unit `checklist-model.test.ts` |
| US3-2 link focuses heading, clear of sticky bar | "click jumps to the heading..." and "Enter jumps to the heading..." |
| US3-3 reduced motion | "reduced motion: the jump is instant" |
| Spec 003 default-order edits (HR-4) | `tests/e2e/evidence.spec.ts`: "By trend" clicked first in two tests; `revealAll` helper on mobile for the flip and motion tests, because `brent` is past the first four in weight order |

## SC-004: the evaluator runs this itself (the builder did not)

Lighthouse, mobile preset, on the built `out/` (served with `node scripts/serve-out.mjs 3006`): Performance >= 90, Accessibility >= 95. Also check no horizontal scroll at 320, 390 and 1280 (the e2e test covers the checklist; eyeball the whole page).

Screenshots written by the e2e run: `factory/evidence/s6-evidence-weight-<project>.png`, `s6-evidence-trend-<project>.png`, `s6-checklist-<project>.png`.
