# Data Model: Corkboard Hero (s2)

s2 stores nothing. It reads three inputs, all typed by the hub-owned contract `lib/schema.ts`, and derives display values through pure helpers in `lib/hero.ts`.

## Inputs (read-only)

### Board (`Latest`, from `app/board.ts` → `data/latest.json`)
| Field | Used for | Rule |
|---|---|---|
| `asOf` (ISO UTC) | chip "UPDATED", verdict date, gauge-card time on mobile, the **clock** for the caution tape | Formatted in America/New_York. It is never replaced by the build time |
| `nextRefresh` (ISO UTC) | chip "NEXT DROP" | "NEXT DROP SOON" when the browser clock is past it (R2) |
| `index` (int 0–100) | needle angle, big number, aria-label | angle = clamp(index, 0, 100) × 1.8° |
| `zone` (`ZoneId`) | zone name, playbook line, pose, zones-card marker, chip color | Looked up in `config/zones.ts` by id. If the id is missing, the build throws (it is never shown blank) |
| `verdict.quarter` (`YYYYQn`) | "Q1 2027 VERDICT · DEC 8" | `2027Q1` → `Q1 2027` |
| `verdict.label`, `verdict.reason` | sticky note | Wraps. Never truncated |
| `verdict.counts` | stamp + count rows | B/I/P/Be always shown. Neutral shown only when > 0 |
| `events[]` (`{id,name,at,tier}`) | caution tape; "next event" in the playbook line | Tape: `tier === 1` and inside s1's 48h window from `asOf`, in time order. Next event: the earliest `at ≥ asOf`, any tier. If there is none, the playbook line stands alone |

### Zone (`ZoneConfig`, from `config/zones.ts`)
`id`, `min`, `max`, `name`, `pose` (description), `playbook`, `color` (`zone-1…5`). The five zones cover 0–100 with no gaps. The hub owns this file, and s2 asserts the coverage in a unit test (`tests/unit/hero/zones.test.ts`). The pose art is picked by `id` (`components/mascot/poses.ts` maps `ZoneId` → pose component), so the art never depends on the description text.

### Site config (`config/site.ts`)
Existing fields: `name`, `tagline`, `intro`, `introShort`, `steps`, `meterName`, `outro{heading,photoCaption,photoAlt,body,signoff}`, `links{linkedin,x,github}`, `disclaimer`, `fredNotice`, `fredUrl`, `sources`, `url`.
Fields added by HR-03, all copy:

```text
taglineHighlight: "Hopefully they were right."
stepNotes: [4 strings, PRD §1 metaphor lines]
chip: { updated: "UPDATED {time} ET", next: "NEXT DROP {time}", soon: "NEXT DROP SOON", sep: " · " }
gauge: { label: "Patience-o-Meter: {index} of 100, {zone}", bear: "BEAR", bull: "BULL", nextEvent: "{name} {when}." }
mascotCaption: "me, today"
verdict: { heading: "{quarter} VERDICT · {date}" }
caution: { suffix: "Do not trade the headline", sep: " · " }
eventTime: { fomc: "date", cpi: "datetime", jobs: "datetime" }
howItMoves: { heading: "How the needle moves", lines: [5 strings] }
zonesCard: { heading: "The zones", current: "← you are here" }
stickers: { linkedin: "LinkedIn ↗", x: "X ↗", github: "See the math on GitHub ↗" }
share: { button: "Share today's vibe", pill: "SHARE", pillLabel: "Share today's vibe", copied: "Link copied", copyFailed: "Copy this link: {url}" }
outro.photo: string | null   // "/culprit.jpg" once the owner supplies it
links: real URLs (HR-04, operator)
```

## Derived values (`lib/hero.ts`, pure, no clock reads)

| Function | Signature | Output for the Dec 8 fixture |
|---|---|---|
| `needleAngle` | `(index: number) => number` | 45 → 81 |
| `zoneById` | `(id: ZoneId, zones: readonly ZoneConfig[]) => ZoneConfig` (throws if missing) | "47 Tabs Open" |
| `zoneForIndex` | `(index: number, zones: readonly ZoneConfig[]) => ZoneConfig` (throws if uncovered) | 45 → tabs-open; used by tests to build consistent variant boards and by the zone-coverage test |
| `formatEt` | `(iso: string, style: "chip" \| "event-date" \| "event-datetime" \| "short-date") => string` | "2:00 PM", "Dec 9", "Dec 10, 8:30am", "DEC 8" |
| `chipText` | `(asOf, nextRefresh, now: Date, copy) => string` | "UPDATED 2:00 PM ET · NEXT DROP 4:00 PM". With now > nextRefresh: "UPDATED 2:00 PM ET · NEXT DROP SOON" |
| `quarterLabel` | `(q: string) => string` | "2027Q1" → "Q1 2027" |
| `verdictHeading` | `(quarter, asOf, copy) => string` | "Q1 2027 VERDICT · DEC 8" |
| `tapeEvents` | `(events, asOf, isWithin: (at: string, now: Date) => boolean) => BoardEvent[]` | [Fed decision, CPI] |
| `tapeText` | `(events, copy) => string \| null` | "Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline". `null` when there are no events (no tape) |
| `nextEvent` | `(events, asOf) => BoardEvent \| null` | Fed decision (Dec 9, 19:00Z) |
| `playbookLine` | `(zone, next, copy) => string` | "Small steady buys only. Fed decision Dec 9." |
| `fill` | `(template, vars) => string` | template filler, throws on a missing key |

**State transitions**: none. One render per build. The only runtime state is client-side: the chip's next-drop text (time → SOON) and the share status message (empty → "Link copied" → cleared after 4 s).
