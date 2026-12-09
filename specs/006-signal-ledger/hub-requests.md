# Hub requests: s6 signal ledger

s6 doesn't edit these files. The hub applies them on `mvp`, marks each **Done (sha)**, and s6 rebases. HR-1 to HR-3 block the build tasks (see `tasks.md` Phase 1).

## HR-1: `lib/schema.ts` and `config/signals.config.ts`, a `summary` field (BLOCKING for T005 and T007+)

**Why**: FR-005 and FR-009. Each checklist row needs a one-line summary, and copy lives in config (principle 3). `lib/schema.ts` and signal copy are hub-owned (collisions C2, C4).

**Change in `lib/schema.ts`** (`SignalConfig`):
```ts
    summary: z.string().min(1).max(80).optional(), // one line for "The whole checklist" (spec 006); required unless scoring.kind is "event"
```
and, after `.strict()`:
```ts
  .refine((c) => c.scoring.kind === "event" || c.summary !== undefined, {
    message: "Every scored and context signal needs a summary (spec 006)",
    path: ["summary"],
  })
```
(If the hub prefers a required field on all 12 entries, s6 is fine with that too; the event tiles then need a line each.)

**Change in `config/signals.config.ts`**: add `summary` to these 10 entries (written from each signal's `why` and `watchFor`; operator to review; all ≤ 80 characters, counted):

| id | summary | chars |
|---|---|---|
| `fedPath` | What bond traders expect the Fed to do over the next 12 months. | 63 |
| `cpi` | Inflation. It decides whether the Fed can stop hiking. | 54 |
| `yield10` | The 10-year Treasury yield. Higher yields make stocks look expensive. | 69 |
| `breakeven10` | Inflation bond traders expect over 10 years. Cool gives the Fed room. | 69 |
| `realYield` | The cost of money after inflation. High real yields squeeze everything. | 71 |
| `brent` | Oil prices, which feed straight into inflation and consumer wallets. | 68 |
| `spy` | Higher lows in SPY: buyers keep stepping in on dips. Price is the final vote. | 77 |
| `aiTrade` | Whether the AI leaders that carry the index keep beating SPY. | 61 |
| `hySpread` | How nervous lenders are about risky companies. Fast widening is the warning. | 76 |
| `jobs` | Monthly job growth. Gentle cooling is the sweet spot; too weak means recession. | 79 |

No figures are copied from licensed sources (principle 2); `hySpread` names no ICE level.

## HR-2: `config/site.ts`, a `ledger` copy block (BLOCKING for T005 and T007+)

**Why**: FR-009, principle 3. Every new string for the toggle, the checklist and the math footer. Existing keys are reused where they fit: `site.evidence.asOf`, `site.evidence.notReadYet`, `site.evidence.staleGlyph`, `site.evidence.statusWord` (through `Stamp`).

**Change**: add to the `site` object (text may be edited by the operator; keys are what s6 reads):
```ts
  /** Evidence order toggle, "The whole checklist" and "The math at a glance" (spec 006). */
  ledger: {
    orderLabel: "Order the evidence",
    byWeight: "By weight",
    byTrend: "By trend",
    pressedGlyph: "✓",
    heading: "The whole checklist",
    columns: { signal: "Signal", weight: "Weight", reading: "Reading", stamp: "Stamp" },
    weight: "{pct}%",
    contextOnly: "context only",
    stale: "STALE",
    totalLabel: "Total",
    total: "{pct}%",
    neverReadNote: "Never-read signals are left out of the index; the rest are rescaled.",
    mathHeading: "The math at a glance",
    /** Exactly four lines, in this order: scoring, index, verdict, staleness. {days} comes from config/scoring.ts. */
    mathLines: [
      "Each signal scores −2 to +2 from its band table.",
      "The index is the weighted average mapped to 0–100. Never-read signals are left out and the rest are rescaled.",
      "The verdict is the first matching row of the rule table.",
      "Data older than {days} US trading days goes grey and is marked stale.",
    ],
    readFullMath: "Read the full math ↓",
  },
```

## HR-3: `app/page.tsx`, pass the board to the outro slot (BLOCKING for T014)

**Why**: the checklist renders board values and lives in the outro slot (collisions §2, s6 row). Every other slot already receives `board`.

**Change** (one hub commit, so `mvp` typechecks at every step):
1. `app/page.tsx`: `<OutroSection />` → `<OutroSection board={board} />`.
2. `components/OutroSection.tsx`: the signature only, `export function OutroSection({ board: _board }: { board: Latest })` with `import type { Latest } from "@/lib/schema"`; the body stays `return <Outro />;`. s6 owns this file in wave 2 and asks the hub to make this one-line edit so the shell and the slot change together. s6's T014 then uses `board`.

## HR-4: `docs/factory/collisions.md`, s6 row (non-blocking, record only)

**Why**: s6 changes the evidence default from trend to weight, so two s3 assertions that encode the old default need one extra click (research R13).

**Change**: append to the s6 row: "updates `tests/e2e/evidence.spec.ts` where it assumes the trend default (click 'By trend' first); no other s3 test edits".

## HR-5: `tests/unit/hero/render.test.ts` (s2 file), pass the board to `OutroSection` (applied by s6, please ratify)

**Why**: once `OutroSection` renders the checklist it needs `board`; the two s2 render tests called it with no props and threw, so `npm run check` failed.

**Change made on `s6-ledger`**: `createElement(OutroSection)` becomes `createElement(OutroSection, { board })` in the two places (the `board` from `dec8()` is already in scope). No assertion changed. Hub: keep this when merging, or apply the same two-line edit on `mvp`.

## HR-6: `components/MobileTopBar.tsx` (s2 file), add `data-testid="mobile-top-bar"` (applied by s6, please ratify)

**Why**: the "Read the full math" e2e measured `header` for the sticky bar, which is not the sticky element on mobile, so it always measured 0 (review TA1). The test needs the real bar.

**Change made on `s6-ledger`**: one attribute on the root `<div>`. No class, markup or behaviour change. Hub: keep this when merging, or apply the same one-attribute edit on `mvp`.
