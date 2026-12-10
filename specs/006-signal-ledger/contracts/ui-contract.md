# UI contract: spec 006

The hooks below are what `tests/e2e/ledger.spec.ts` and the evaluator rely on. Names are fixed; styling is not.

## Evidence order toggle (`components/Evidence.tsx`)
| Hook | Element | Contract |
|---|---|---|
| `[data-testid=order-toggle]` | `div role="group"` | `aria-label` = `site.ledger.orderLabel`; placed after the stamp legend, before `#evidence-groups` |
| `[data-testid=order-weight]` | `button type=button` | text `site.ledger.byWeight`; `aria-pressed="true"` on load; `aria-controls="evidence-groups"`; ≥ 44×44px |
| `[data-testid=order-trend]` | `button type=button` | text `site.ledger.byTrend`; `aria-pressed="false"` on load; ≥ 44×44px |
| both buttons | | `disabled` in the server HTML, enabled after hydration; activating never moves focus |
| `#evidence-groups` | `div` grid | `data-order="weight" \| "trend"`; direct children are card wrappers (key = signal id) and, in trend mode only, `h3` group headings |
| `#card-<id>` | `article` (spec 003) | DOM order = active order |

## Checklist (`components/Checklist.tsx`, rendered by `components/OutroSection.tsx` before `Outro`)
| Hook | Element | Contract |
|---|---|---|
| `#checklist` | `section aria-labelledby="checklist-title"` | after `#evidence`, immediately before the outro section (`#outro-title`'s section) |
| `#checklist-title` | `h2` | text `site.ledger.heading` |
| `[data-testid=checklist-row]` | `li` | 10 rows, `data-id=<signal id>`, `data-stale`, `data-unread`, in weight order |
| row `[data-cell=label\|summary\|weight\|value\|stamp]` | | the five cells; `value` contains the as-of text or "not read yet", and a visible source link `a[target=_blank][rel~=noopener]` to `source.url` whose text is `site.evidence.sourceRow` with the source name (≥ 44px tall) whenever the URL is not null; `stamp` holds `Stamp` (`[data-stamp]`) |
| row `[data-cell=stale]` | | present only when stale: glyph `aria-hidden` + word `site.ledger.stale` |
| `[data-testid=checklist-total]` | | `site.ledger.totalLabel` and `100%`; never-read note `[data-testid=never-read-note]` only when a scored row is unread |
| `#math-title` | `h3 tabIndex=-1` | text `site.ledger.mathHeading`; `scroll-mt-16` |
| `[data-testid=math-lines] > li` | `ol` | exactly 4, in config order |

## Link (`components/ChecklistMathLink.tsx`, rendered inside `components/HowItMoves.tsx`)
| Hook | Element | Contract |
|---|---|---|
| `[data-testid=read-full-math]` | `a href="#math-title"` | text `site.ledger.readFullMath`; ≥ 44px tall; on activation: instant scroll, `document.activeElement` is `#math-title`, the heading's top is below the sticky bar's bottom at 390px |

## Pure model API
- `components/evidence-model.ts`: `compareByWeight(configs)`, `orderByWeight(signals, configs, ctx)`, `groupSignals` (unchanged).
- `components/checklist-model.ts`: `checklistModel(board, configs, { copy: site.ledger, evidenceCopy: site.evidence, staleTradingDays })` → `ChecklistModel` (see `data-model.md`). No React, no I/O, no clock.
