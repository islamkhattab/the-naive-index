# Factory board

Ledger, one row per stream. Only the hub, or `node scripts/factory.mjs board`, edits it.
Status flow: `spec` → `approved` → `planning` → `building` → `inspecting` → `review` → `escalated` | `queued` → `merged`.

| Stream | Spec | Branch | Status | Round | Updated | Notes |
|---|---|---|---|---|---|---|
| I0 | — | mvp | merged | 0 | 2026-12-09 | skeleton on mvp; deploy waits for operator |
| s1 | 001-scoring-engine | s1-scoring | building | 0 | 2026-12-09 | fixer r1: review findings + operator decisions D1/D2 (9f2ce30) |
| s2 | 002-corkboard-hero | s2-hero | planning | 0 | 2026-12-09 | planner running |
| s3 | 003-evidence-board | s3-evidence | approved | 0 | 2026-12-09 | evaluator PASS r3, review r1 applied; waits for s1 merge |
| s4 | 004-data-pipeline | s4-pipeline | ready | 0 | 2026-12-09 | spec approved 2026-12-09 |
| s5 | 005-share-cards | s5-share | ready | 0 | 2026-12-09 | spec approved 2026-12-09 |
