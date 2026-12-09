# Feature Specification: Data Pipeline

**Feature Branch**: `s4-pipeline` (stream s4, wave 2, cut from `mvp` after wave 1 merges)

**Created**: 2026-12-09

**Status**: Approved by the operator (2026-12-09)

**Input**: User description: "Fetch real data on a schedule, score it with the engine, write latest.json and history.json to the data branch, refresh the share images, and redeploy the static site, failing loudly but always serving the last good data."

**Sources**: PRD §5 (sources per signal), §7 (job, pipeline, calendar, keys, market feed, licensing, failure handling, `latest.json`), §9 (hosting), §11 (guardrails), §12 (cron under 2 min, survives one source failing). Constitution principles 2, 5, 6 and 7.

**Screens**: none. The visible result is fresh data on the live page and in the `data` branch history.

## Clarifications

### Session 2026-12-09 (spec review: domain + UI/UX reviewers, hub decisions)

- Q: Is the site deployed when a source fails? Does one failed fetch grey a tile? → A: Yes, the partial board is committed and deployed, and then the job fails. A failed fetch keeps the previous reading and its original date, so the tile greys only when 001's 2-trading-day rule says so (constitution principle 2).
- Q: Deploy hook or direct upload? → A: Direct upload with `wrangler pages deploy` in the same workflow. Commits made with `GITHUB_TOKEN` trigger no workflows, and Pages' git integration builds only `main`. PNGs aren't committed: 3 cards × about 150 KB × 5 runs a day would add about 60 MB of repo bloat per month.
- Q: Cron, DST and late runs? → A: UTC crons every 30 minutes from 13:00 to 22:00 Mon–Fri at an off-peak minute, gated by `shouldRun` (tested across the 2026-03-08 and 2026-11-01 DST changes). Early-close days and a check that the holiday list hasn't expired (it ends in 2027) go in config. The bot's data commits keep the repo active, so scheduled workflows aren't paused after 60 days.
- Q: History republishing ICE BofA data? → A: History stores only compact scores and statuses, never `hySpread` values or spark. `latest.json` keeps the current value and a spark of at most 20 points. A test scans `history.json` for hySpread values.
- Q: FRED details. → A: Use `/fred/series/observations?series_id=…&file_type=json&observation_start=…`. CPI YoY needs at least 15 monthly observations. Release dates come from `/fred/release/dates` (CPI `release_id=10`, Employment Situation `50`) with future dates included. That endpoint returns dates only: the 08:30 ET release time comes from config, converted with DST. The series stays `CPIAUCSL` as the PRD says (seasonally adjusted, noted in config). Brent (`DCOILBRENTEU`) lags 3–7 days on FRED; this is expected and handled by staleness. Verify on FRED's series page whether ICE BofA history is limited to a rolling window.
- Q: FRED attribution. → A: The footer (002) and the cards (005) show "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis."
- Q: Which 9:30 data? → A: A 9:30 run reads the previous close for FRED series and for daily bars.

### Session 2026-12-09b (data licensing: human-read signals)

- Q: Market feed? → A: None. Twelve Data, Tiingo and Alpha Vantage free plans forbid public display. S&P and Nasdaq on FRED, and ICE BofA `BAMLH0A0HYM2`, need the owner's written permission. `spy`, `aiTrade` and `hySpread` become human-read. US3-AS3/AS4 now cover the manual input path; the SPY and AI-trade computations are removed. This supersedes the earlier ICE-history answer, since no ICE data is stored at all.
- Q: How does the owner enter readings? → A: `refresh.yml` takes `workflow_dispatch` inputs: `signal` (choice: spy/aiTrade/hySpread), `score` (choice: −2…+2), `trend` (choice: toward/flat/away), `note` (string) and `link` (string). Run it from the Actions tab or with `gh workflow run refresh.yml -f signal=spy -f score=1 -f trend=flat -f note="…" -f link="…"`. Inputs are read from `${{ inputs.* }}` through `env:`, never interpolated into `run:` scripts (script-injection guard). Scheduled runs keep the existing human readings.
- Q: Could an LLM agent fetch these values? → A: No (constitution principle 2). It would still reproduce licensed data, scraping breaks the source sites' terms, and a model can misread a number, which breaks the receipt.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The board updates itself (Priority: P1)

Every 2 hours during US market hours on weekdays, plus once after the close, the board refreshes from real data with no human involved, and the live site shows the new receipts.

**Why this priority**: Without it, the board is a static mock-up and not an experiment.

**Independent Test**: Run the pipeline locally with recorded source responses, then run it once on GitHub Actions against live sources.

**Acceptance Scenarios**:

1. **Given** valid source data, **When** the pipeline runs, **Then** it fetches every FRED series, reads `data/human.json`, builds the board with the scoring engine, writes `latest.json`, appends one entry to `history.json`, renders the share images, commits to the `data` branch and triggers a site deploy. (check: unit)
2. **Given** the schedule, **When** it is evaluated in US Eastern time across a daylight-saving change, **Then** runs happen at about 9:30, 11:30, 13:30 and 15:30 ET plus one after 16:00 ET on weekdays that are not market holidays, and at no other times. (check: unit)
3. **Given** a full run against live sources on the CI runner, **When** it completes, **Then** the whole job takes less than 2 minutes. (check: manual)
4. **Given** the same inputs, **When** the pipeline runs twice in the same schedule slot, **Then** `latest.json` is byte-identical (`asOf` is the slot time, not the wall-clock time) and the second run produces no new commit. (check: unit)

---

### User Story 2 - One broken source never breaks the board (Priority: P1)

When one source fails or returns nonsense, that tile keeps its last value and goes stale, everything else still updates, the job fails loudly so the owner notices, and the site keeps serving the previous good data.

**Why this priority**: Free sources flake (principle 6). This is a PRD §12 acceptance check.

**Independent Test**: Use recorded responses with one source returning an error, a timeout or a malformed body.

**Acceptance Scenarios**:

1. **Given** one source returns an error or times out, **When** the pipeline runs, **Then** that signal keeps its previous value and original observation date (staleness is then decided by the calendar rule in 001), every other signal updates, the partial board is still committed and deployed, and only then does the job exit non-zero. (check: unit)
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
3. **Given** a manual run with inputs `signal=spy score=1 trend=flat note="Higher low held" link=https://…`, **When** it completes, **Then** `data/human.json` holds that reading with `readAt` set to the run time, the board is rebuilt and deployed, and the other human readings are unchanged. (check: unit)
4. **Given** a manual run with invalid input (non-https link, a note over 120 characters, a figure such as "3.1%" in a `hySpread` note), **When** it validates, **Then** nothing is written or deployed, and the run fails with the reason. (check: unit)
5. **Given** `PAYEMS`, **When** the jobs reading is computed, **Then** it is the 3-month average of monthly payroll changes. (check: unit)

---

### User Story 4 - Events and holidays stay current (Priority: P2)

The Fed calendar, the CPI and jobs release dates, and the market holidays that drive Pending and staleness stay correct without manual edits during the experiment.

**Why this priority**: Pending tiles and the caution tape depend on correct event times.

**Independent Test**: Unit tests over recorded release-date responses and the static lists.

**Acceptance Scenarios**:

1. **Given** the FRED release-dates source, **When** events are built, **Then** the board's event tiles are the upcoming CPI release and the static FOMC dates for the year, each with a Tier-1 flag; the upcoming jobs release dates are fetched and used for jobs staleness, but jobs has no event tile (001 lists only `fomc` and `cpiDate`; hub decision on s4 review TA2, 2026-12-09). (check: unit)
2. **Given** the release-dates source fails, **When** events are built, **Then** the last known event list is used and the run is flagged but not blocked. (check: unit)

### Edge Cases

- **Weekend or holiday run.** A manual run on a weekend or market holiday writes nothing new for market signals. The existing values age naturally toward stale.
- **Never read yet (hub note, 2026-12-09).** A signal with no reading and no previous value (for example, the three human-read signals before the owner enters them) is left out of the index by 001, and the rest are rescaled. The pipeline doesn't block on it, and the tile shows "not read yet". Overrides are hand-entered *values* that 001 scores like a reading.
- **Old board shipped as live (hub note, from s2 review SF10).** The production build MUST fail, or show a visible "data delayed" state, when `latest.json`'s `asOf` is older than a configured maximum, so the Dec 8 fixture can never go live by accident. The hero's freshness marker (DEFERRED.md) is a candidate to deliver this.
- **Partial series.** FRED returns "." for a missing observation. That observation is skipped, and the latest valid one is used with its own date.
- **Long history.** `history.json` grows without limit over a month (about 200 entries). Each entry is the compact board, so the file stays under 1 MB.
- **Deploy failure.** If the deploy trigger fails after the data commit, the job exits non-zero. The data is still committed, and the next run deploys again.
- **Secrets missing.** If `FRED_API_KEY`, `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_ACCOUNT_ID` is absent, the job exits non-zero immediately with a clear message and writes nothing.
- **Clock drift.** The runner's clock decides the timestamps. A run never writes an `asOf` in the future.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The pipeline MUST run at the slots 9:30, 11:30, 13:30, 15:30 and 16:30 US Eastern on weekdays that are not market holidays, and support a manual trigger.
  - Because CI cron is UTC-only, frequent UTC crons cover both DST offsets.
  - A pure `shouldRun(nowUtc, lastSlot)` gate picks the latest unserved slot with `slot ≤ now ≤ slot + 45 min` (so `asOf` is never in the future; amended per s4 HR-3); otherwise the run exits 0 without doing anything.
  - Runs never overlap (concurrency group).
- **FR-002**: The pipeline MUST fetch these FRED series: `DGS2`, `DFEDTARU`, `CPIAUCSL`, `DGS10`, `T10YIE`, `DFII10`, `DCOILBRENTEU` and `PAYEMS`, plus the CPI and jobs release dates. Fetches MUST use timeouts and a bounded retry. It MUST NOT fetch any licensed data (ICE BofA, S&P, Nasdaq, market-data vendors). Human-read signals MUST come only from `data/human.json`, written by a manual `workflow_dispatch` run with typed inputs (`signal` choice, `score` choice −2…+2, `trend` choice, `note`, `link`) that are validated before anything is written.
- **FR-003**: The pipeline MUST compute each signal's reading from the raw data (value, display, note, as-of date, value 20 days earlier), following the PRD §5 definitions.
- **FR-004**: The pipeline MUST validate every reading. If a fetch fails or a value is invalid, it MUST keep that signal's previous reading (with its original observation date, read from the `data` branch's `readings.json` cache, the last good engine reading per signal; amended per s4 HR-3) and continue with the others. `stale` is derived by 001's calendar rule, not set by the fetcher. The run record lists the failed sources.
- **FR-005**: The pipeline MUST build the board with the scoring engine (001), applying active overrides, then validate it against the schema and write `latest.json`. It MUST append one compact entry per slot to `history.json`. Entries contain `index`, `zone`, counts, and each signal's `score` and `status`, but never the `hySpread` value or spark (ICE licensing).
- **FR-006**: The pipeline MUST render the share images (005) from the new board when that step is available.
- **FR-007**: One workflow MUST:
  1. check out `main`, plus the `data` branch into `data/`;
  2. fetch, score and render the cards into the build output;
  3. build the static site and deploy it to Cloudflare Pages by direct upload;
  4. commit the changed `data/*.json` files to the `data` branch only after a successful deploy (hub decision on s4 review r1, 2026-12-09: a failed deploy leaves the slot unserved, so the next cron run in the window redoes it; supersedes the HR-3 order).
  PNGs are build artifacts and are never committed. Pushes to `main` run the same build and deploy.
- **FR-008**: On a source failure, the job MUST still commit and deploy the partial board, then fail with a non-zero exit. If schema validation fails or a secret is missing, nothing is committed or deployed, and the job fails. A deploy failure also fails the job. The previously deployed site MUST keep serving the last good data.
- **FR-009**: The secrets (`FRED_API_KEY`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) MUST be read only from CI secrets. They MUST never be written to any file, log, error message (fetch errors redact `api_key` from URLs) or client bundle.
- **FR-010**: A complete scheduled run MUST finish in under 2 minutes of workflow time. Budget: fetch, score and render ≤ 60 s; cached install ≤ 20 s; build and deploy ≤ 40 s.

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

- **Market feed.** None (resolved 2026-12-09). `spy`, `aiTrade` and `hySpread` are human-read, because no free source allows public display.
- **How data reaches the site.** The deploy builds the site with the `data` branch files copied into `data/` before the static build. Hosting is Cloudflare Pages, deployed by a direct upload from the job.
- **Events and holidays.** FOMC dates for 2026–2027 and the US market holidays are static lists in config, owned by 001.
- **History source.** Each reading's 20-trading-day-earlier value comes from the fetched series itself, so the first run is complete. `delta1d` and `trend20d` come from `history.json` and stay `null` until enough entries exist.
- **Licensing.** No licensed series is fetched or stored. Every fetched FRED series is public domain or citation-only (checked on 2026-12-09).

## Out of Scope

- Scoring rules (001).
- How data is displayed (002, 003).
- Card designs (005).
- Alerts on zone crossings (Later).
- A status dashboard for runs (the GitHub Actions UI is enough).
