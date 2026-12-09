# Factory board

Ledger, one row per stream. Only the hub, or `node scripts/factory.mjs board`, edits it.
Status flow: `spec` → `approved` → `planning` → `building` → `inspecting` → `review` → `escalated` | `queued` → `merged`.

| Stream | Spec | Branch | Status | Round | Updated | Notes |
|---|---|---|---|---|---|---|
| I0 | — | mvp | merged | 0 | 2026-12-09 | skeleton on mvp; deploy waits for operator |
| s1 | 001-scoring-engine | s1-scoring | merged | 0 | 2026-12-09 | merged ba000a4 as 6f76f45 (operator-approved) |
| s2 | 002-corkboard-hero | s2-hero | merged | 1 | 2026-12-09 | merged s2-hero-r2 9a54189 as 25cc054 (operator-approved) |
| s3 | 003-evidence-board | s3-evidence | merged | 0 | 2026-12-09 | merged 45fd0cc as bcf7a15 (operator-approved) |
| s4 | 004-data-pipeline | s4-pipeline | inspecting | 0 | 2026-12-09 | built 6f974d4 (40/41; 554 pipeline tests per builder); evaluator r1 + 4 reviewers (Opus on code/silent-failure + security) running |
| s5 | 005-share-cards | s5-share | inspecting | 0 | 2026-12-09 | eval r1 PASS (a11y 100, cards 91-159 KB); 4 reviews in; fp-filter running |
| s6 | 006-signal-ledger | s6-ledger | approved | 0 | 2026-12-09 | eval r2 PASS (a11y 100); 14 review fixes; ESCALATE: hub files identical to mvp + 1637-line diff; awaiting operator OK |
