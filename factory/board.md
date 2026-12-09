# Factory board

Ledger, one row per stream. Only the hub, or `node scripts/factory.mjs board`, edits it.
Status flow: `spec` → `approved` → `planning` → `building` → `inspecting` → `review` → `escalated` | `queued` → `merged`.

| Stream | Spec | Branch | Status | Round | Updated | Notes |
|---|---|---|---|---|---|---|
| I0 | — | mvp | merged | 0 | 2026-12-09 | skeleton on mvp; deploy waits for operator |
| s1 | 001-scoring-engine | s1-scoring | merged | 0 | 2026-12-09 | merged ba000a4 as 6f76f45 (operator-approved) |
| s2 | 002-corkboard-hero | s2-hero | merged | 1 | 2026-12-09 | merged s2-hero-r2 9a54189 as 25cc054 (operator-approved) |
| s3 | 003-evidence-board | s3-evidence | merged | 0 | 2026-12-09 | merged 45fd0cc as bcf7a15 (operator-approved) |
| s4 | 004-data-pipeline | s4-pipeline | fixing | 0 | 2026-12-09 | 5 reviews in (incl. security); fp-filter: 16 confirmed (CPI Oct-2025 gap, Jan release window, skip/redeploy, data-branch extraction...); Opus fixer r1 running |
| s5 | 005-share-cards | s5-share | approved | 0 | 2026-12-09 | eval r2 PASS (a11y 100); 9 review fixes; ESCALATE: hub files identical to mvp + large diff; needs prebuild (HR-1) before merge |
| s6 | 006-signal-ledger | s6-ledger | approved | 0 | 2026-12-09 | eval r2 PASS (a11y 100); 14 review fixes; ESCALATE: hub files identical to mvp + 1637-line diff; awaiting operator OK |
