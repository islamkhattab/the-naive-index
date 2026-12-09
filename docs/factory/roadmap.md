# Roadmap

The scope is the MVP plus the share sheet and its two cards (PRD §10, amended 2026-12-09). Everything else is listed in `DEFERRED.md`.

| Increment | Spec | Branch | Builds on | Wave |
|---|---|---|---|---|
| I0 walking skeleton | none (constitution governance) | `mvp` | — | 0 |
| 001 Scoring engine | `specs/001-scoring-engine` | `s1-scoring` | I0 | 1 |
| 002 Corkboard hero | `specs/002-corkboard-hero` | `s2-hero` | I0 | 1 |
| 003 Evidence board | `specs/003-evidence-board` | `s3-evidence` | I0 | 1 |
| 004 Data pipeline | `specs/004-data-pipeline` | `s4-pipeline` | 001 | 2 |
| 005 Share cards and sheet | `specs/005-share-cards` | `s5-share` | 001, 002 (Gauge, Mascot), 003 (stamps) | 2 |
| UAT | `docs/factory/uat.md` | on `mvp` | all | 3 |
| Release | — | `mvp` → `main` (operator) | UAT | 3 |

```
I0 ──┬── 001 scoring ──┬── 004 pipeline ──┐
     ├── 002 hero ─────┼── 005 share ─────┼── UAT ── main
     └── 003 evidence ─┘                  │
         wave 1 merge: 001 → 003 → 002    wave 2 merge: 004 → 006 → 005
```

**What each wave can rely on**
- Wave 1 streams rely only on what I0 provides: the Dec 8 `data/latest.json` fixture, `lib/schema.ts`, typed config and the page slots. That is why all three can run in parallel.
- Wave 2 relies on the merged wave-1 code on `mvp`.
