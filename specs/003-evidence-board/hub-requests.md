# Hub requests: s3 evidence board

s3 does not edit these files. The hub applies them on `mvp`; s3 then rebases.

## HR-1: `config/site.ts`, add the evidence copy block (BLOCKING for T010+)

**Why**: principle 3 and CLAUDE.md rule 4: copy and tuning never live in components. The evidence renders about 25 strings plus two tuning values that are not yet in config. `site.parodyLabel` and `site.humanReadLabel` already exist and are reused.

**Change**: add this property to the `site` object (text may be edited by the operator; keys are what s3 reads):

```ts
  /** Evidence board copy and tuning (spec 003). */
  evidence: {
    heading: "The evidence",
    legendSuffix: "= what it means for stocks",
    statusWord: { bullish: "BULLISH", improving: "IMPROVING", pending: "PENDING", bearish: "BEARISH", neutral: "NEUTRAL" },
    statusName: { bullish: "Bullish", improving: "Improving", pending: "Pending", bearish: "Bearish", neutral: "Neutral" },
    groupHeading: "{status} · {count}",
    bullIf: "▲ BULLISH IF",
    bearIf: "▼ BEARISH IF",
    flip: "Flip: why it matters",
    flipBack: "Flip back to receipt",
    flipGlyph: "↻",
    flipLabel: "Flip: why it matters, {label}",
    why: "Why it matters:",
    watchFor: "Watch for:",
    backSource: "SOURCE {source}",
    weight: "WEIGHT {pct}%",
    contextOnly: "CONTEXT ONLY",
    eventWeight: "EVENT",
    asOf: "as of {date}",
    sourceRow: "{source} ↗",
    humanReadRow: "{label} · {date}",
    backHeading: "{label} · {weight}",
    staleGlyph: "⚠",
    linkGlyph: "↗",
    chartLink: "chart",
    goodUntil: "Good until {date}",
    stale: "STALE · last updated {date}",
    allStale: "Data delayed: showing the last known receipts",
    showAll: "Show all {n} signals ↓",
    showFewer: "Show fewer",
    showingAll: "Showing all {n} signals",
    countdown: { days: "in {d} {dayWord}, {h} h", hours: "in {h} h", minutes: "in {m} min", now: "now", day: "day", dayPlural: "days" },
    /** Cards shown on phones before "Show all" (PRD §3 mobile). */
    mobileInitial: 4,
    /** Max card tilt in degrees (PRD §2 Motion). */
    tiltMaxDeg: 2.5,
  },
```

**Impact**: additive; no other stream reads it. 002 may reuse `statusWord`/`statusName` for verdict counts.

## HR-2: `docs/factory/collisions.md` §2, extend the s3 row

**Why**: the plan adds one pure helper module and a unit-test folder that no other stream touches (C13 already prescribes `tests/unit/<area>/`). Recording them prevents a future collision.

**Change**: in the **s3 evidence** row append `components/evidence-model.ts` (pure view-model helpers) and `tests/unit/evidence/**`. Also note that `tests/e2e/evidence.spec.ts` writes `factory/evidence/s3-*.png` screenshots (the same folder `npm run screenshot` uses).

**Impact**: documentation only.

---

## Hub decisions (2026-12-09)

- **HR-1: applied** on `mvp` as `2a3f9ad`, cherry-picked onto `s3-evidence`. The keys are exactly as requested.
- **HR-2: applied** in the same commit.
- **Q1 (legend counts): keep the plan.** The legend shows `verdict.counts` (2/3/2/3). These match the hero's verdict note and the share text, and they're the numbers the needle is built from. The group headings count cards ("Pending · 4"), because event tiles appear in the Pending group but are never counted in the verdict. Each event tile already says "EVENT" in place of a weight, so the difference is visible, not hidden.
