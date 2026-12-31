# Deferred

One list. Each item says what it is, why it is deferred, where it came from and its target. Reopening a "Left out" item (constitution) needs an amendment, not just a row here.

## v1.1 (PRD §10)
| Item | Why deferred | Source | Target |
|---|---|---|---|
| History chart with event markers (Recharts or visx) | Needs a chart library, which v1 leaves out; needs `history.json` depth | PRD §10 | v1.1 |
| `overrides.json` "set by human" badge UI | Overrides are rare in month one. The data contract supports them from 001 | PRD §10 | v1.1 |

## End-of-Q1 scoring review (2027-03-31)
The scoring rules (bands, rules, weights) are frozen from the v3 merge (approved 2026-12-31) until this review. Log ideas here; don't change the rules before then.

| Item | Why deferred | Source | Target |
|---|---|---|---|
| `fedPath` is measured against the current Fed rate, so a hike that is already priced in can make the tile look better. Example: a 2-yr at 4.87% gives ~2.5 hikes now, but ~1.5 after a January hike | Rules are frozen; needs its own decision | Owner, 2026-12-31 | 2027-03-31 |

## Later (PRD §10)
| Item | Why deferred | Source | Target |
|---|---|---|---|
| AI-written two-sentence mood blurb (labelled AI) | Left out (constitution) | PRD §10 | Later |
| Zone-cross alerts | Left out | PRD §10 | Later |
| What-if sliders | Left out | PRD §10 | Later |
| Halal-screened ETF lens | Not in scope for the experiment | PRD §10 | Later |
| Private overlay on an authenticated route | Left out (no auth) | PRD §10 | Later |
| Animated mascot transitions | Static poses are enough for v1 | PRD §10 | Later |

## Spec review (2026-12-09)
| Item | Why deferred | Source | Target |
|---|---|---|---|
| Native Web Share API action in the share sheet | The four required actions already cover the PRD; this is extra scope | 005 review | v1.1 |

## Wave 1

## Wave 2

## UAT

## Override badge before the first override (from s2 review SF4, 2026-12-09)
- An active signal override still shows the signal's FRED source and link, and no "set by human, <date>" line. The data carries `override` (setAt, expiresAt), but no component renders it (the badge UI was deferred to v1.1 in spec 001).
- **Gate:** don't put a signal entry in `config/overrides.json` until the card shows "Set by human · <date>" and drops the source link. Constitution principle 3 requires the badge. `overrides.json` is empty today, so nothing is misleading yet.

## Fixture board must not ship as live (s2 review SF10, owner s4)
- The build parses whatever `data/latest.json` holds. s4 should fail the production build, or show a delayed banner, when `board.asOf` is older than a configured maximum.

## Hero freshness marker (s2 review SF1/SF2, rejected as new scope for 002)
- The hero chip shows only "UPDATED 2:00 PM ET · NEXT DROP SOON". It has no date, so after a dead cron it still looks current. Add the date when `asOf` isn't today (ET), and a "data delayed since <date>" state after a configured grace period. Consider an "N of M signals stale" note by the gauge. Take this up with s4 (pipeline health) or v1.1.

## Share-card golden hashes (s5 T031)
- The byte-exact PNG SHA-256 goldens for the share cards need seeding on Linux (node:24 Docker, or from the first CI run), because font rasterisation differs on macOS. Until then, the card tests check structure and size, not pixels. Owner: s5 follow-up after the first CI run on mvp.
