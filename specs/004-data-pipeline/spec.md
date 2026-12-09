# Feature Specification: Data Pipeline

**Feature Branch**: `s4-pipeline` (stream s4, wave 2, cut from `mvp` after wave 1 merges)

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "Fetch real data on a schedule, score it with the engine, write latest.json and history.json to the data branch, refresh the share images, and redeploy the static site, failing loudly but always serving the last good data."

**Sources**: PRD §5 (sources per signal), §7 (job, pipeline, calendar, keys, market feed, licensing, failure handling, `latest.json`), §9 (hosting), §11 (guardrails), §12 (cron under 2 min, survives one source failing). Constitution principles 2, 5, 6 and 7.

**Screens**: none. The visible result is fresh data on the live page and in the `data` branch history.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The board updates itself (Priority: P1)

Every 2 hours during US market hours on weekdays, plus once after the close, the board refreshes from real data with no human involved, and the live site shows the new receipts.

**Why this priority**: Without it, the board is a static mock-up and not an experiment.

**Independent Test**: Run the pipeline locally with recorded source responses, then run it once on GitHub Actions against live sources.

**Acceptance Scenarios**:

1. **Given** valid source data, **When** the pipeline runs, **Then** it fetches every FRED series and the market feed, builds the board with the scoring engine, writes `latest.json`, appends one entry to `history.json`, renders the share images, commits to the `data` branch and triggers a site deploy. (check: unit)
2. **Given** the schedule, **When** it is evaluated in US Eastern time across a daylight-saving change, **Then** runs happen at about 9:30, 11:30, 13:30 and 15:30 ET plus one after 16:00 ET on weekdays that are not market holidays, and at no other times. (check: unit)
3. **Given** a full run against live sources on the CI runner, **When** it completes, **Then** the whole job takes less than 2 minutes. (check: manual)
4. **Given** the same inputs, **When** the pipeline runs twice, **Then** the second run produces no new commit (idempotent). (check: unit)

---

### User Story 2 - One broken source never breaks the board (Priority: P1)

When one source fails or returns nonsense, that tile keeps its last value and goes stale, everything else still updates, the job fails loudly so the owner notices, and the site keeps serving the previous good data.

**Why this priority**: Free sources flake (principle 6). This is a PRD §12 acceptance check.

**Independent Test**: Use recorded responses with one source returning an error, a timeout or a malformed body.

**Acceptance Scenarios**:

1. **Given** one source returns an error or times out, **When** the pipeline runs, **Then** that signal keeps its previous value marked stale, every other signal updates, the new board is still written, and the job exits non-zero. (check: unit)
2. **Given** a source returns a malformed or out-of-range value, **When** it is validated, **Then** it is treated as a failure for that signal, not written as data. (check: unit)
3. **Given** the built board fails schema validation, **When** the pipeline reaches the write step, **Then** nothing is committed, the previous data stays live, and the job exits non-zero. (check: unit)

---

### User Story 3 - Correct readings from raw series (Priority: P1)

The readings that feed the engine are computed correctly from raw source data, each with its as-of date and the value 20 days earlier.

**Why this priority**: A wrong reading is a wrong receipt, which breaks principle 2.

**Independent Test**: Unit tests over recorded raw series with hand-computed expected readings.

**Acceptance Scenarios**:

1. **Given** the raw CPI index series, **When** the CPI reading is computed, **Then** it is the year-over-year % change of the latest print, and the "falling for 2 prints" trend is derived from the last 3 prints. (check: unit)
2. **Given** `DGS2` and `DFEDTARU`, **When** the Fed-path reading is computed, **Then** it is the PRD proxy (2Y minus the upper target), mapped to "hikes priced" using the config table. (check: unit)
3. **Given** SPY daily bars, **When** the SPY reading is computed, **Then** it reports the latest close, the last swing low, whether that low is higher than the previous one, and the position against the 50-week moving average. (check: unit)
4. **Given** daily bars for NVDA, MSFT, AVGO, SMH and SPY, **When** the AI-trade reading is computed, **Then** it reports the basket's 20-day return against SPY's and its distance from the basket's high. (check: unit)
5. **Given** `PAYEMS`, **When** the jobs reading is computed, **Then** it is the 3-month average of monthly payroll changes. (check: unit)

---

### User Story 4 - Events and holidays stay current (Priority: P2)

The Fed calendar, the CPI and jobs release dates, and the market holidays that drive Pending and staleness stay correct without manual edits during the experiment.

**Why this priority**: Pending tiles and the caution tape depend on correct event times.

**Independent Test**: Unit tests over recorded release-date responses and the static lists.

**Acceptance Scenarios**:

1. **Given** the FRED release-dates source, **When** events are built, **Then** the upcoming CPI and jobs release times are included with the static FOMC dates for the year, each with a Tier-1 flag. (check: unit)
2. **Given** the release-dates source fails, **When** events are built, **Then** the last known event list is used and the run is flagged but not blocked. (check: unit)

### Edge Cases

- **Weekend or holiday run.** A manual run on a weekend or market holiday writes nothing new for market signals. The existing values age naturally toward stale.
- **Partial series.** FRED returns "." for a missing observation. That observation is skipped, and the latest valid one is used with its own date.
- **Long history.** `history.json` grows without limit over a month (about 200 entries). Each entry is the compact board, so the file stays under 1 MB.
- **Deploy failure.** If the deploy trigger fails after the data commit, the job exits non-zero. The data is still committed, and the next run deploys again.
- **Secrets missing.** If `FRED_API_KEY` or the market key is absent, the job exits non-zero immediately with a clear message and writes nothing.
- **Clock drift.** The runner's clock decides the timestamps. A run never writes an `asOf` in the future.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The pipeline MUST run on a schedule every 2 hours from 9:30 to 16:00 US Eastern on weekdays that are not market holidays, plus once after the close. It MUST handle daylight-saving changes, and it MUST also support a manual trigger.
- **FR-002**: The pipeline MUST fetch these FRED series: `DGS2`, `DFEDTARU`, `CPIAUCSL`, `DGS10`, `T10YIE`, `DFII10`, `DCOILBRENTEU`, `BAMLH0A0HYM2` and `PAYEMS`, plus the CPI and jobs release dates. It MUST fetch daily bars for SPY, NVDA, MSFT, AVGO and SMH from the market feed. Fetches MUST use timeouts and a bounded retry.
- **FR-003**: The pipeline MUST compute each signal's reading from the raw data (value, display, note, as-of date, value 20 days earlier), following the PRD §5 definitions.
- **FR-004**: The pipeline MUST validate every reading. If a fetch fails or a value is invalid, it MUST keep that signal's last value, mark it stale, and continue with the others.
- **FR-005**: The pipeline MUST build the board with the scoring engine (001), validate it against the schema, write `latest.json`, and append the board to `history.json` with no duplicate entry for the same `asOf`.
- **FR-006**: The pipeline MUST render the share images (005) from the new board when that step is available.
- **FR-007**: The pipeline MUST commit the data files to the `data` branch only when they changed, then trigger a deploy of the static site that builds with that data.
- **FR-008**: The job MUST exit non-zero when any source failed, validation failed, a secret is missing, or the deploy failed. The previously deployed site MUST keep serving the last good data.
- **FR-009**: API keys MUST be read only from CI secrets. They MUST never be written to any file, log or client bundle.
- **FR-010**: A complete scheduled run MUST finish in under 2 minutes.

### Key Entities

- **Raw series**: The data as fetched for one source series or ticker: observations (date, value) and a fetch status.
- **Reading**: The value per signal derived from raw series (see 001).
- **Run record**: Start and end time, the status of each source, the signals marked stale, and whether a commit and a deploy happened. It is written to the job log.
- **Board / history**: `latest.json` and `history.json` (PRD §7).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Over a test week, at least 95% of the scheduled runs complete. Every failed run is visible as a failed job.
- **SC-002**: With one source forced to fail, exactly that tile goes stale and every other tile updates (an automated test, plus one live drill before launch).
- **SC-003**: A scheduled run takes under 2 minutes from start to the deploy trigger.
- **SC-004**: No secret value appears in any committed file, log or built asset (a scan in CI).
- **SC-005**: The live values spot-checked against the FRED website match for every FRED-backed signal during the dry run.

## Assumptions

- **Market feed.** `[NEEDS CLARIFICATION: Which market feed: Stooq CSV (no key, terms for public display unclear), Finnhub free tier (key, attribution required) or Twelve Data free tier (key, 800 calls/day)? Principle 7 requires that the terms allow public display before launch.]`
- **How data reaches the site.** The deploy builds the site with the `data` branch files copied into `data/` before the static build. Hosting is Cloudflare Pages, triggered by a deploy hook or a direct upload from the job.
- **Events and holidays.** FOMC dates for 2026–2027 and the US market holidays are static lists in config, owned by 001.
- **History source.** The 20-day-earlier values come from the fetched series themselves, not from `history.json`, so the first run is already complete.
- **Licensing.** The ICE BofA HY series is stored only as the values the receipt and sparkline need, not as a full series.

## Out of Scope

- Scoring rules (001).
- How data is displayed (002, 003).
- Card designs (005).
- Alerts on zone crossings (Later).
- A status dashboard for runs (the GitHub Actions UI is enough).
