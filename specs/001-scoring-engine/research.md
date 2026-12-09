# Research: Scoring Engine (001)

Every decision below is checked against the I0 fixture `data/latest.json`, which 001 must reproduce
byte for byte.

## R1. Integer basis-point index, half up

- **Decision**: `sumBp = Σ score_i × weightBp_i` (integers, −20000…20000).
  `index = Math.floor((sumBp + 20000 + 200) / 400)`. This is
  `round((raw + 2) / 4 × 100)` with half up, because `(raw + 2)/4 × 100 = (sumBp + 20000)/400`.
- **Checks**: −2000 → 45 (fixture); +1000 → 53; −1000 → 48; −20000 → 0; +20000 → 100.
- **Rationale**: no float can move a .5 case (spec Assumptions, Rounding).
- **Alternatives**: `Math.round` on floats: rejected, `0.1 × 1500`-style products drift.

## R2. `spark` comes from the reading

- **Decision**: each FRED/context reading carries `spark` (its last observations, newest last); the
  board keeps the last 5. Human-read and event tiles get `null`.
- **Rationale**: `HistoryEntry` stores only score and status by contract (004 FR-005: never values
  or spark), so a board-by-board spark cannot be derived from `history.json`. The I0 fixture's CPI
  and jobs sparks are monthly prints, and Brent's differs from a daily board carry, so the fixture
  is an observation series. 004's own assumption agrees ("latest.json keeps … a spark of at most 20
  points" taken from the fetched series).
- **Spec wording**: the clarification "last board value of each of the last 5 trading days" is read
  as "the last 5 values"; FR-007's `spark` derivation therefore lives in the reading, while
  `delta1d`, `trend20d` and `lastFlip` come from history.
- **Alternatives**: add values to `HistoryEntry` (rejected: contradicts 004's licensing rule and
  the hub contract).

## R3. Bull line for the Improving test, derived from config

- **Decision**: `bullRegion(config)`:
  - `bands`: the union of intervals whose score ≥ +1 (yield10 `(−∞, 4.5)`, brent `(−∞, 90)`,
    realYield `(−∞, 2.0)`, fedPath `(−∞, 0.5]`, breakeven10 `[2.0, 2.3]`).
  - `rules`: `(−∞, v)` where `v` is the value of the `<`/`<=` condition on the first input in the
    +1 rule (cpi: `yoy < 3.0`); `>`/`>=` mirrored.
  - `context`: the config `target` range (jobs `[100, 250]`).
  - `distance(value)` = 0 inside the region, else the gap to the nearest edge.
- **Rationale**: matches the spec Assumption ("distance to the bull line; two-sided breakeven
  measured to the 2.0–2.3% range") with no new schema field; retuning a band moves the line
  automatically (principle 3). Exported so 003 can draw the dashed threshold on the sparkline.
- **Alternatives**: explicit `improvingInput` + `bullLine` config fields (spec mentions them):
  rejected for now, it needs a schema change and duplicates what the bands already say. If the hub
  prefers explicit fields, HR-1 can add an optional override without changing the engine API.

## R4. Improving rules per kind

- Scored (bands/rules), score 0: Improving iff `score20d` (today's table applied to `value20d` /
  `inputs20d`) is lower than today's score, **or** `distance(value20d) − distance(value) ≥
  improvingMinMove` and `distance(value) < distance(value20d)`. A null `value20d` never improves.
- Context (`jobs`): score fixed 0; Improving iff the distance to `target` shrank by ≥ `minMove`
  (15k). Fixture: −6 vs −31 → 106 vs 131, moved 25 → Improving.
- Human: Improving iff score ≤ 0 and `trend = "toward"` (only reachable at 0 because Bearish wins
  first).
- Fixture check: brent 91 vs 96 → distance 1 vs 6, moved 5 ≥ $1 → Improving.

## R5. Dates and time zone without a library

- **Decision**: board dates use `Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" })`
  (gives `YYYY-MM-DD`). Trading-day arithmetic works on `YYYY-MM-DD` strings with
  `Date.UTC`-based day stepping, skipping Saturdays, Sundays and `holidays.closed`. Early closes
  count as trading days.
- **Rationale**: `Intl` with IANA zones ships with Node 24 full-ICU; deterministic, pure, no
  dependency (collisions C1 allowed a timezone library only "if Intl isn't enough").
  Ref: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat#timezone
- `new Date(isoString)` is allowed in `lib/` (it has an argument); argless `new Date()` and
  `Date.now()` are banned (principle 4). A unit test greps `lib/` for both.

## R6. `asOf` and `nextRefresh` are inputs

- **Decision**: the input carries `now` (the schedule slot, becomes `asOf`) and `nextRefresh`.
- **Rationale**: the fixture's `nextRefresh` (21:00Z after a 19:00Z slot) is the scheduler's
  business (004 `shouldRun`/slots). Keeping it an input avoids s1 owning the cron schedule.

## R7. `latest.events` and event tiles

- **Decision**: the full calendar = config FOMC dates + input release dates (cpi, jobs). Tier comes
  from `config/scoring.ts` (all Tier 1 per 004 US4-AS1). `latest.events` = the next occurrence
  (`at ≥ now`) of each event id that some tile depends on (any `affectedBy` or an event tile's
  `scoring.event`), sorted by time. Today that is `fomc` and `cpi`; `jobs` drives no tile.
- Event tiles: `nextEventAt` = next occurrence; status Pending iff inside the window, else the
  first-match rules give Neutral (score null). `display` = NY date (`"Dec 9"`), plus time when
  config says so (`"Dec 10, 8:30am"`). `note` from config (cpi: `"{month} CPI"`, month = release
  month − 1 → "November CPI"). `asOf` = board date; `stale` false; never counted.
- **Rationale**: reproduces the fixture; 002 reads `events` for the caution tape and the "next
  event" line, which PRD and 002 describe as "a Fed decision or CPI".

## R8. Staleness

- Daily: stale iff `tradingDaysBetween(asOf, boardDate) > 2`, counting trading days in
  `(asOf, boardDate]`. Fixture brent Dec 4 → Dec 7, Dec 8 = 2 → fresh (boundary).
- Monthly (`cpi` → cpi releases, `jobs` → jobs releases; map in `config/scoring.ts`): take the
  latest release `R ≤ now` with `tradingDaysBetween(date(R), boardDate) > 2`; expected observation
  month = month(R) − 1; stale iff `asOf` month < expected. No such release → fresh.
- Human: stale iff `now ≥ readAt + HUMAN_READING_TTL_DAYS` days.
- The 2-day and 48-hour numbers live in `config/scoring.ts`.

## R9. History-derived fields

- Entries are ordered by `asOf`; "the board of day D" = the last entry whose NY date is D.
- `delta1d` = index − board of the previous trading day; none → `null`.
- `trend20d` = index − board of the trading day 20 trading days before; none → `null`.
  Fixture: Nov 9 (index 39) → 6.
- `lastFlip`: walk history (oldest → newest) then today's board; for scored + context signals,
  the most recent status change; `at` = NY date of the board where the new status first showed.
  Ties in one board → config order. None → `null`. Event tiles are excluded (their Pending/Neutral
  toggles are calendar noise, not stamp flips).
- **Fixture note**: PRD §7 and the I0 fixture put `lastFlip.at` on 2026-12-05, a Saturday. The
  fixture history therefore contains a Dec 5 board; the derivation does not validate weekdays,
  and `delta1d` stays `null` because no board exists on Dec 7. A real pipeline cannot produce a
  Saturday board; HR-3 offers the hub a one-line fixture correction but the plan works either way.
- `toHistoryEntry(board)` is exported so 004 appends entries in exactly this shape.

## R10. Verdict and reason

- Order (PRD §6) is code; thresholds and labels are config:
  Euphoria (`index ≥ 80`) → Bull confirmed (`bullish ≥ 4` and `trend20d > 0`, null never) →
  Leaning bull (`bullish ≥ 3`) → Leaning bull-moderate (`bullish + improving ≥ bearish + 1`) →
  Bear in charge (`bearish ≥ 5` or `index < 20`) → Mixed.
- Reason template (config): `"Confirms at {lean}–{confirm} bullish; {dates} can flip {n}."`.
  `{dates}` = NY dates of window events that make a counted signal Pending, compressed when they
  share a month (`"Dec 9 and 10"`, three: `"Dec 9, 10 and 11"`, cross-month `"Dec 31 and Jan 2"`);
  `{n}` = number word of counted Pending signals. No event in the window →
  `"Confirms at {lean}–{confirm} bullish; no big event in the next 48h."`.
- Quarter = next calendar quarter of the NY board date (Dec 8, 2026 → `2027Q1`).
- Verdict override replaces only `label` and `reason`; counts stay computed.

## R11. Fixture mode and byte equality

- `npm run data -- --fixture [--fixture-dir data/fixtures/dec8] [--out data]`.
  Reads and zod-validates inputs, builds, validates with `Latest`, writes
  `JSON.stringify(board, null, 2) + "\n"` (verified to equal the I0 file's formatting).
  Key order follows the `Latest` schema order.
- Fixture overrides come from the fixture dir, so a live override in `config/overrides.json` never
  breaks the golden test.
- Tests call the exported `runFixture({ fixtureDir, outDir })` with `fs.mkdtemp(os.tmpdir())` and
  spawn the CLI once with `--out <tmp>`; nothing writes to `data/` in tests.
- Without `--fixture` the script exits 2 with "live mode arrives with 004".

## R12. Missing readings and overrides

- Missing FRED/context reading (004 already substitutes the previous reading on fetch failure):
  score 0, `stale: true`, `value: null`, `spark: null`, display/note from config. Weight still
  counts.
- Missing human reading (`human.json` entry null, the real first-run state): score 0,
  `stale: true`, display from config. Its receipt needs a chart link and no read date: HR-2 asks
  for nullable `asOf`/`readAt`/`expiresAt` in that case and HR-3 for default chart URLs in config.
  Until HR-2 lands, the engine cannot emit a schema-valid never-read signal, so the build fails
  loudly rather than invent dates (principle 2).
- Overrides (`config/overrides.json`, schema in HR-1): signal `{ score, setAt, expiresAt, note? }`,
  verdict `{ label, reason, setAt, expiresAt, note? }`; active iff `now < expiresAt`. An active
  score override replaces the score everywhere (status, index, counts) and is emitted as
  `override: { setAt, expiresAt, note? }`.

## R13. 2027 FOMC dates

- `config/events.2026-2027.json` lists only 2026 meetings, so the `fomc` tile has no next date
  after Dec 9, 2026. A task adds the 2027 decision dates from
  https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm (14:00 ET, DST-aware UTC), with
  `verifiedAt` updated.
