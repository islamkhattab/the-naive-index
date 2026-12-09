# UI Contract: Evidence Board (s3)

What other streams and tests may rely on. Changing anything here after merge needs a note in `factory/board.md`.

## Exports

| Module | Export | Consumers |
|---|---|---|
| `components/Evidence.tsx` | `Evidence({ board }: { board: Latest })` | `app/page.tsx` slot (hub). Signature unchanged from I0 |
| `components/Stamp.tsx` | `Stamp({ status, size?, className? })`, `STATUS_ORDER` | s3 cards and legend; 002 verdict counts; 005 (adapts for Satori) |
| `components/StampLegend.tsx` | `StampLegend({ counts }: { counts: Counts })` | s3; 002 may reuse on mobile |
| `components/SignalCard.tsx` | `SignalCard({ card, copy })` | s3 only |
| `components/Sparkline.tsx` | `Sparkline({ values, threshold })` | s3; 005 may reference the geometry |
| `components/evidence-model.ts` | pure helpers (data-model.md) | s3; 005 may reuse `formatDate`, `bullThreshold` |

`Stamp` keeps I0's `status` prop and default rendering so 002 compiles before and after s3 merges.

## DOM and ARIA contract (asserted by `tests/e2e/evidence.spec.ts`)

```
section#evidence[aria-labelledby=evidence-title]
  h2#evidence-title                         "The evidence" on an ink plate
  div[data-testid=stamp-legend]             BULLISH n · IMPROVING n · PENDING n · BEARISH n · "= what it means for stocks"
  p[data-testid=all-stale]                  only when every signal is stale
  div#evidence-groups
    section[data-status=<status>]           one per non-empty group, STATUS_ORDER
      h3                                    "Bearish · 3"
      ul > li > article#card-<id>[tabindex=-1][aria-labelledby=label-<id>][data-status][data-stale]
        div  post                           avatar initials (span, no img), name, "Overheard on X · parody", text
        div  faces
          div[data-face=front][inert?]      h4#label-<id>, Stamp, value, note, ▲/▼ lines, sparkline, source row a[href^=https] (min-height 44px), as-of
          div#back-<id>[data-face=back][role=region][aria-labelledby=label-<id>][inert?]
                                            "<label> · WEIGHT 15%", Why it matters, Watch for, SOURCE <name> (text, not a link)
        button[aria-expanded][aria-controls=back-<id>]   min 44×44, same accessible name in both states
  button[data-testid=show-all][aria-expanded][aria-controls=evidence-groups]  sm:hidden, min-height 44px
  p[role=status][data-testid=show-all-status]
```

Invariants:
- Exactly one `https://` link per article (keeps hub `skeleton.spec.ts` green).
- The inactive face always has `inert` and `visibility: hidden`.
- No `aria-live` inside cards.
- Stale receipts and Neutral stamps have computed `opacity: 1` (the only opacity in a card is the inactive face of the crossfade, which is also `visibility: hidden`). No `@` appears in `#evidence` text.
- Interactive elements under `#evidence` are ≥ 44px in both dimensions.
- Cards with `globalIndex ≥ 4` are `display: none` below 640px while collapsed.
