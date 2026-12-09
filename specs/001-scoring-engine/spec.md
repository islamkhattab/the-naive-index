# Feature Specification: Scoring Engine

**Feature Branch**: `s1-scoring` (stream s1, wave 1, cut from `mvp`)

**Created**: 2026-12-09

**Status**: Approved by the operator (2026-12-09)

**Input**: User description: "Scoring engine: turn raw signal readings into the scored board (scores, statuses, index, zone, verdict), with all tuning in config and a Dec 8 golden fixture."

**Sources**: PRD §1 (concept), §4 (zones), §5 (signals, weights, config fields), §6 (math, status, verdict, overrides), §7 (`latest.json` shape), §12 (acceptance: unit tests and the Dec 8 fixture). Constitution principles 1, 2, 3, 4, 9 and 10.

**Screens**: none. This slice's visible result is the pipeline output `data/latest.json`, which the corkboard (002, 003) and the share cards (005) render.

## Clarifications

### Session 2026-12-09 (spec review: domain + UI/UX reviewers, hub decisions)

- Q: Event tiles are inside 48h on Dec 8, and the original assignment made `cpiDate` and `yield10` Pending. → A: The golden assignment is corrected (see Assumptions). Event tiles are never counted. The fixture `affectedBy` is fedPath ["fomc"] and cpi ["cpi"].
- Q: How can `jobs` (weight 0, no band) be Improving? → A: A context signal has a fixed score of 0 and a config `target` range (jobs: 3-month average payroll change of 100k–250k/month). It is Improving if it moved toward the target by at least `minMove` (15k), otherwise Neutral.
- Q: Monthly series are always more than 2 trading days old. → A: Staleness is split into daily and monthly rules (US5-AS1, FR-006). Brent's FRED lag of 3–7 days is flagged to 004.
- Q: How are multi-input signals (cpi, spy, aiTrade) scored? → A: Each signal declares `inputs` plus either `bands` or `rules`, and its bull line for the Improving test is the score ≥ +1 region of its bands or rules (amended 2026-12-09, s1 HR-5, operator-approved). Starting tables are below. They are config, so tuning them is not a spec change.
- Q: Improving flips on noise; which "20 days"? → A: Every 20-day lookback is 20 US trading days. Improving needs a move toward the bull line of at least the signal's `minMove` (0.05pp for yields and spreads, $1 for Brent, 0.1pp for CPI). `score_20d` applies today's bands to `value20d`.
- Q: `trend20d` can be null, yet "Bull confirmed" needs a trend above 0. → A: A null trend never satisfies "> 0". Test: bullish = 5 with a null trend gives "Leaning bull, almost confirmed".
- Q: Pending window bounds. → A: Pending iff 0 ≤ event.at − now ≤ 48h, where now is the injected clock (the board slot). Past events never count.
- Q: What do overrides affect? → A: (Amended 2026-12-09, operator decision.) A signal override is a value entered by hand in place of the source reading (`value`, optional named `inputs`, `display`). The engine scores it with the signal's normal bands or rules, so status, Improving, index and counts follow from it like any reading; its `asOf` is `setAt` and it is not stale while active. It is active iff now < `expiresAt`. Human-read signals take a new human reading instead of an override. A verdict override replaces only the label and reason; the counts stay computed.
- Q: What happens to a signal that has never been read? → A: (Amended 2026-12-09, operator decision.) It is left out: score `null`, not counted in the verdict counts, and the index is computed over the signals that have a value, with their weights rescaled to sum to 1. Its tile shows "not read yet". If no scored signal has a value, the build fails loudly.
- Q: Spark and lastFlip with several boards per day? → A: `spark` is the reading's last 5 observations (amended by HR-5, see FR-007). Dates are formatted in America/New_York. Fixture-mode tests write to a temp directory, not `data/`.

**Starting band and rule tables** (config, inclusive edges; ∪ = two-sided):

| signal (inputs) | +2 | +1 | 0 | −1 | −2 |
|---|---|---|---|---|---|
| fedPath (hikes = (DGS2−DFEDTARU)/0.25) | ≤ −2 | (−2, 0.5] | (0.5, 3) | [3, 4) | ≥ 4 |
| cpi (yoy, yoy₋₁, yoy₋₂) | yoy < 2.5 and falling 2 prints | yoy < 3.0 and falling 2 prints | else | yoy > 4.0 and rising | yoy > 5.0 and rising |
| yield10 (%) | < 4.0 | [4.0, 4.5) | [4.5, 5.0] | (5.0, 5.5] | > 5.5 |
| breakeven10 (%) | [2.10, 2.25] | [2.00, 2.10) ∪ (2.25, 2.30] | (2.30, 2.60] | [1.75, 2.00) ∪ (2.60, 2.80] | < 1.75 ∪ > 2.80 |
| realYield (%) | < 1.5 | [1.5, 2.0) | [2.0, 2.5] | (2.5, 3.0] | > 3.0 |
| brent ($) | < 75 | [75, 90) | [90, 105] | (105, 120] | > 120 |
| spy (swing lows via 5-bar pivots over 60d; close vs 50-week MA) | higher low and close ≥ 1.05×MA | higher low and close > MA | else | lower low | lower low and close < MA |
| aiTrade (rel20 = basket − SPY 20d return, pp; dd = % off 52-week high) | rel20 > +3 and dd ≤ 5 | rel20 > 0 and dd ≤ 10 | else | rel20 < 0 and dd > 15 | rel20 < −3 and dd > 25 |
| hySpread (%) | < 3.0 | [3.0, 4.0) | [4.0, 5.0] | (5.0, 6.5] | > 6.5 |
| jobs (3-month average Δ, k) | — | — | always 0; Improving toward [100, 250] by ≥ 15k | — | — |

### Session 2026-12-09b (data licensing: human-read signals)

- Q: There's no licensed source for `spy`, `aiTrade` or `hySpread`. → A: They are human-read (PRD §5, constitution 1.2.0). A human reading is `{score, trend: toward|flat|away, note, link, readAt}`, validated by the schema: an https link, a note of at most 120 characters, and no `%` or decimal figures in the `hySpread` note. Improving iff score ≤ 0 and trend = toward. Stale iff now ≥ readAt + 7 days. They have no `spark` or `value20d`. Their band and rule tables stay in config as the owner's reading guide, shown on the card back.
- Q: Does the Dec 8 golden test change? → A: No. The fixture's human readings are spy +1 (flat), aiTrade −1 (away) and hySpread 0 (toward), giving the same 45 and 2/3/2/3.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - One trustworthy needle from today's readings (Priority: P1)

As the site owner, I give the engine one set of readings (a value per signal, its as-of date, and its value 20 days earlier). I get back the board the page shows: a score and status for every signal, one 0–100 index, the zone and the next-quarter verdict, all following the PRD rules exactly.

**Why this priority**: The needle is the product. Every other slice renders what this one computes.

**Independent Test**: Run the data command in fixture mode against the Dec 8 readings and compare the written `latest.json` with the expected golden values.

**Acceptance Scenarios**:

1. **Given** the Dec 8 golden readings, **When** the board is scored, **Then** the index is 45, the zone is "47 Tabs Open" (`tabs-open`), the verdict label is "Leaning bull-moderate, not confirmed", and the counts are 2 bullish, 3 improving, 2 pending, 3 bearish. (check: unit)
2. **Given** a signal whose reading falls in a band, **When** it is scored, **Then** its score is the band's value in −2…+2, and the bands come only from config. (check: unit)
3. **Given** scores for the nine scored signals, **When** the index is computed, **Then** it equals `round((Σ score × weight + 2) / 4 × 100)`, and context or event tiles (weight 0) do not move it. (check: unit)
4. **Given** index values 0, 19, 20, 39, 40, 59, 60, 79, 80 and 100, **When** the zone is chosen, **Then** each maps to the PRD §4 zone whose range contains it. (check: unit)
5. **Given** the fixture mode of the data command, **When** it runs, **Then** it writes `data/latest.json`, which passes the shared schema, and it exits 0. (check: unit)

---

### User Story 2 - Status stamps that follow the rules (Priority: P1)

As a visitor, I see every signal stamped Bullish, Improving, Pending, Bearish or Neutral. The stamp follows the PRD's first-match rules, so tiles a big event is about to move are clearly marked Pending.

**Why this priority**: The stamps and their counts drive the verdict and are the main thing visitors read.

**Independent Test**: Table-driven tests over status inputs (score, the score 20 days ago, raw values and event times) with a fixed clock.

**Acceptance Scenarios**:

1. **Given** a Tier-1 event listed in a signal's `affectedBy` that is less than 48 hours away by the injected clock, **When** status is computed, **Then** the status is Pending, whatever the score. (check: unit)
2. **Given** no event in the window, **When** the score is ≥ +1 or ≤ −1, **Then** the status is Bullish or Bearish respectively. (check: unit)
3. **Given** a score of 0, **When** the score now is greater than the score 20 days ago, or the raw value moved toward the bullish line over 20 days, **Then** the status is Improving. Otherwise it is Neutral. (check: unit)
4. **Given** the event tiles (`fomc`, `cpiDate`), **When** their event is inside the 48-hour window, **Then** they show Pending. **When** it is outside the window, **Then** they show the next event's date. Event tiles are never counted in the verdict counts, inside or outside the window. (check: unit)

---

### User Story 3 - A verdict that explains itself (Priority: P2)

As a visitor, I read a next-quarter verdict that always says why: the counts per status, the confirmation rule, and which upcoming events can flip which tiles.

**Why this priority**: The verdict sticky note is the headline, and honesty about its reasoning is a core rule (principle 2).

**Independent Test**: Table-driven tests, one case per verdict row (PRD §6), plus a check of the generated reason.

**Acceptance Scenarios**:

1. **Given** status counts, the index and the 20-day index trend, **When** the verdict is computed, **Then** the first matching row of the PRD §6 table wins, in this order: Euphoria → Bull confirmed → Leaning bull → Leaning bull-moderate → Bear in charge → Mixed. (check: unit)
2. **Given** upcoming Tier-1 events, **When** the reason is built, **Then** it names the confirmation threshold and which events can flip how many tiles (for example: "Confirms at 3–4 bullish; Dec 9 and 10 can flip two."). (check: unit)
3. **Given** the current date, **When** the verdict's quarter is set, **Then** it is the next calendar quarter (Dec 8, 2026 → `2027Q1`). (check: unit)

---

### User Story 4 - Tuning and overrides without code changes (Priority: P2)

As the site owner, I can change a threshold, band, weight, copy line, parody post, zone or event in config only. I can also pin a signal's score or the verdict with an expiry date.

**Why this priority**: Principle 3. The thresholds will be argued about, and a change has to be one reviewable line.

**Independent Test**: Config tests plus override tests with a fixed clock before and after the expiry.

**Acceptance Scenarios**:

1. **Given** the signals config, **When** it is validated, **Then** the scored weights sum to 1 (±0.0001), every scored signal has a complete band table covering every value, and every signal has the PRD §5 copy fields. If any of this fails, the check fails. (check: unit)
2. **Given** an active override for a signal's value or for the verdict, **When** the board is scored, **Then** the signal is scored from the entered value through its normal bands or rules (or the verdict label and reason are replaced), and the output carries the override with its `setAt` date, so the UI can show "set by human, <date>". (check: unit)
3. **Given** an override whose expiry has passed by the injected clock, **When** the board is scored, **Then** the override is ignored. (check: unit)

---

### User Story 5 - Staleness and history-derived fields (Priority: P3)

As a visitor, I can trust that a stale reading is flagged. When history exists, I also see the 1-day change, the 20-day trend, a short sparkline and the most recent stamp flip.

**Why this priority**: These fields matter for receipts (principle 2) and for the "Did this post age well?" card (005), but the core board works without them.

**Independent Test**: Calendar tests over the holiday list, plus history-derivation tests on a small fixture history.

**Acceptance Scenarios**:

1. **Given** a daily-series reading whose observation date is more than 2 US trading days (America/New_York, weekends and listed holidays skipped) before the board date, **When** it is scored, **Then** it is `stale: true`. Exactly 2 trading days is fresh, and 3 is stale. **Given** a monthly series (CPI, payrolls), **Then** it is stale only when a scheduled release is more than 2 trading days past and the observation hasn't advanced. (check: unit)
2. **Given** a history of previous boards, **When** the board is built, **Then** `delta1d` is the change since the last board of the previous trading day, `trend20d` is the index change over 20 trading days, each signal's `spark` holds its reading's last 5 observations, and `lastFlip` names the most recent status change. With no history, `delta1d` and `trend20d` are `null` and `lastFlip` is `null`. (check: unit)

### Edge Cases

- A reading is missing for a scored signal. The previous value is kept and marked stale. With no previous value, the signal is left out: score `null`, not in the counts, and the index rescales the remaining weights to sum to 1 (amended 2026-12-09, operator decision). If no scored signal has a value, the build fails. This rule is shared with 004.
- A value lands exactly on a band boundary. The boundary belongs to the band documented in config, and a test covers each boundary.
- Two Tier-1 events fall inside the window, or an event is exactly 48 hours away. Exactly 48 hours counts as inside.
- An override pins the verdict while the counts would say otherwise. The verdict comes from the override, and the counts are still reported truthfully.
- The index lands on .5 after scaling. Half rounds up, using integer basis-point math (see Assumptions).
- Event tiles and `jobs` never change the index (weight 0), but they appear in the signal list.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST score every scored signal from −2 to +2 from config. Each signal declares named `inputs` and either `bands` (ordered thresholds with stated inclusive edges, covering −∞..+∞) or `rules` (first-match predicates over the inputs, ending in a catch-all 0). The middle values sit between the PRD §5 Bullish and Bearish lines.
- **FR-002**: The system MUST compute each signal's status using the PRD §6 first-match order (Pending → Bullish → Bearish → Improving → Neutral), with the 48-hour Tier-1 window taken from the event calendar and an injected clock.
- **FR-003**: The system MUST compute the index as `round((Σ score_i × weight_i / Σ weight_i + 2) / 4 × 100)` over the scored signals that have a value (a never-read signal is left out and the rest are rescaled; with all signals present this is the PRD formula), and the zone from the PRD §4 ranges.
- **FR-004**: The system MUST compute the next-quarter verdict from the PRD §6 table (first match wins), including the counts per status, the reason text and the quarter label.
- **FR-005**: The system MUST apply overrides from config (a hand-entered signal value, scored through the normal bands or rules, or the verdict label and reason) only before their expiry, and expose each active override with its date. It MUST score human-read signals (`spy`, `aiTrade`, `hySpread`) from their human reading: score as entered, Improving from the entered trend, `stale` when now ≥ `readAt` + the configured expiry (7 days), and `source.kind = "human"` with the chart link and read date.
- **FR-006**: The system MUST derive `stale` from the observation date and the trading-day calendar (daily series: more than 2 US trading days old; monthly series: a scheduled release is more than 2 trading days past and the observation hasn't advanced), using the holiday list and release calendar from config.
- **FR-007**: The system MUST derive `delta1d`, `trend20d` and `lastFlip` from history when history exists, and return `null` for each when it does not. `spark` is the reading's last 5 observations (history stores no values, 004 FR-005).
- **FR-008**: The system MUST keep all thresholds, bands/rules, `minMove`, weights, copy, parody posts, zones, playbook lines, the verdict reason template, events and overrides in config. Config validation MUST fail when the weights don't sum to 10000 bp, a band table leaves a gap, or a rules list lacks its catch-all.
- **FR-009**: The data command MUST have a fixture mode that reads stored readings (no network), builds the board and writes `data/latest.json` in the PRD §7 shape, validated against the shared schema.
- **FR-010**: The Dec 8 golden fixture (readings, history and events) MUST be part of the permanent test suite and produce the PRD §12 expected results.

### Key Entities

- **Signal definition (config)**: The configuration for one signal.
  - Identity and copy: id, label, parody post (name, initials, where, text), `bullIf` and `bearIf` copy, `why`, `watchFor`, source (name, URL).
  - Scoring: weight, band table, `affectedBy` event ids, and kind (scored, context or event).
- **Reading**: One input value for one signal: its named inputs, value, display string, note, observation date, and the value 20 US trading days earlier (for monthly series, the latest print available on that date).
- **Scored signal**: The output for one signal: id, value, display, note, score, status, `stale`, `asOf`, `spark`, and the override if one is active.
- **Event**: An entry in the event calendar: id, name, timestamp, tier. FOMC dates come from the static yearly list; CPI and jobs dates come from release dates.
- **Override**: A human pin: target (a signal's value, entered in place of the source reading, or the verdict), value, `setAt`, `expiresAt`.
- **Board (`latest.json`)**: `asOf`, `nextRefresh`, `index`, `delta1d`, `trend20d`, `zone`, verdict (quarter, label, counts, reason, override), events, signals, `lastFlip` (PRD §7).
- **Zone**: range, slug, name, playbook line, mascot pose id (PRD §4).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The Dec 8 golden fixture produces index 45, zone "47 Tabs Open", verdict "Leaning bull-moderate, not confirmed" and counts 2/3/2/3, on every run, from a clean checkout.
- **SC-002**: Every status rule and every verdict row in PRD §6 has at least one passing test, and every band boundary for each scored signal is tested.
- **SC-003**: Changing a threshold, band, weight or copy line changes only config files; no code file changes (shown by a sample tuning change in review).
- **SC-004**: Building the board from stored readings takes under 1 second and needs no network access.
- **SC-005**: Running the same readings and clock twice produces byte-identical `latest.json` (idempotent).

## Assumptions

- **The Dec 8 golden assignment** (clock 2026-12-08T19:00Z; FOMC Dec 9 19:00Z and CPI Dec 10 13:30Z are both inside 48h):
  - `affectedBy` in the fixture: `fedPath` ["fomc"], `cpi` ["cpi"], every other signal [].
  - Bullish: `breakeven10` +1, `spy` +1.
  - Pending: `fedPath` (score 0), `cpi` (score −1).
  - Improving: `brent` 0, `hySpread` 0, `jobs` (context).
  - Bearish: `yield10` −1, `realYield` −1, `aiTrade` −1.
  - The event tiles `fomc` and `cpiDate` show Pending but aren't counted.
  - Weighted sum: 0.10 + 0.15 − 0.15 − 0.10 − 0.10 − 0.10 = −0.20, so index 45. "Dec 9 and 10 can flip two" refers to `fedPath` and `cpi`. The fixture history gives `trend20d` = 6 (PRD §7).
- **Counts.** The verdict counts cover the 9 scored signals plus `jobs`. They include Bullish, Improving, Pending and Bearish; Neutral is reported as its own `neutral` count of 0 or more, and event tiles are never counted.
- **How Improving is tested.** "Moved toward the bullish line" is measured as `|value_now − bullLine| < |value_20d − bullLine|` for one-sided bands. For two-sided `breakeven10`, the distance is measured to the 2.0–2.3% target range.
- **Human-read inputs.** `spy`, `aiTrade` and `hySpread` come from `data/human.json` (written by 004's manual inputs), never from a fetch.
- **Who builds what.** The `fedPath` reading is the PRD proxy `DGS2 − DFEDTARU`, mapped to "hikes priced". Its exact mapping to hikes is a config table. 004 computes the raw readings; this slice only scores them.
- **Hub-owned contract.** `lib/schema.ts` and the fixture shape come from the I0 walking skeleton (hub-owned). Changing either goes through `hub-requests.md`.
- **Rounding.** Weights are stored as integer basis points that sum to 10000, and the raw sum is computed in integers so float error can't move .5 cases. Half rounds up: raw +0.10 gives 52.5, which rounds to 53, and raw −0.10 gives 47.5, which rounds to 48.

## Out of Scope

- Fetching any data (004).
- Rendering anything (002, 003).
- Share images (005).
- The "set by human" badge UI (v1.1, DEFERRED). This slice still outputs override data.
