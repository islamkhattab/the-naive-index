# The Naive Index

[![Build](https://github.com/islamkhattab/the-naive-index/actions/workflows/ci.yml/badge.svg)](https://github.com/islamkhattab/the-naive-index/actions/workflows/ci.yml)
[![Refresh](https://github.com/islamkhattab/the-naive-index/actions/workflows/refresh.yml/badge.svg)](https://github.com/islamkhattab/the-naive-index/actions/workflows/refresh.yml)
[![Live](https://img.shields.io/badge/live-the--naive--index.pages.dev-orange)](https://the-naive-index.pages.dev)

**Live: [the-naive-index.pages.dev](https://the-naive-index.pages.dev)**, refreshed every 2 hours on US trading days.

[![The Naive Index: the corkboard with the Patience-o-Meter, the verdict sticky note and the mascot](docs/screenshot.png)](https://the-naive-index.pages.dev)

Everyone online has a "the market will rip when…" theory. This is a one-page corkboard that pins the ones I kept seeing next to what the data actually says, stamps each one, and rolls them into a single 0–100 needle: the **Patience-o-Meter™**.

> Entertainment and personal journaling. Not financial advice. Data may be delayed.

## How it works

1. **Post:** a parody of a take that keeps going around ("Overheard on X/Facebook · parody"). No real handles, names or photos.
2. **Receipt:** the current value from a public source, with its link and an as-of date. Data older than 2 US trading days is greyed out as stale.
3. **Stamp:** Bullish, Improving, Pending, Bearish or Neutral for stocks over the next quarter.
4. **Needle:** each signal scores −2…+2 from a band table. The weighted average maps to 0–100 and lands in one of five zones. A signal that has never been read is left out, and the rest are rescaled.

All thresholds, weights, copy and posts live in [`config/`](config/). The math in [`lib/`](lib/) is pure and tested, including a permanent Dec 8 golden fixture: index 45 under the frozen v1 weights and 46 under the current ones, both "Leaning bull-moderate, not confirmed".

## Architecture

Everything runs on free tiers: GitHub Actions does the work, the `data` branch is the database, and Cloudflare Pages serves static files. There is no server.

```mermaid
flowchart LR
  subgraph Sources["Sources"]
    FRED[("FRED API<br/>8 series + CPI/jobs release dates")]
    HUMAN["Human chart readings<br/>(manual run: spy, aiTrade, hySpread)"]
  end

  subgraph Repo["GitHub repo"]
    CONFIG["config/<br/>signals, bands, weights, zones,<br/>events, copy, release schedule"]
    DATA[("data branch<br/>latest · history · human<br/>readings · releases")]
  end

  subgraph Job["GitHub Actions: refresh (production env, main only)"]
    FETCH["scripts/fetch.ts<br/>timeouts, retry, key redacted"]
    ENGINE["lib/ engine (pure)<br/>score → status → index → verdict"]
    CARDS["render share cards<br/>(Satori → PNG)"]
    BUILD["next build<br/>static export"]
  end

  CF["Cloudflare Pages<br/>the-naive-index.pages.dev"]
  VISITORS(["Visitors<br/>X / LinkedIn previews"])

  FRED --> FETCH
  HUMAN --> DATA
  DATA -->|"last good values"| FETCH
  FETCH --> ENGINE
  CONFIG --> ENGINE
  ENGINE -->|"latest.json"| CARDS --> BUILD
  BUILD -->|"1. deploy"| CF
  ENGINE -.->|"2. commit, only after the deploy works"| DATA
  CF --> VISITORS
```

### One refresh run

The cron fires every 30 minutes on weekdays, but a run only does work in one of five ET slots (9:30, 11:30, 13:30, 15:30, and 16:30 after the close). A failed source never blanks the board: it keeps its last value, goes stale, and the run exits red.

```mermaid
flowchart TD
  T(["cron / manual run / push to main"]) --> G{"In a slot that<br/>hasn't run yet?"}
  G -->|no| SKIP(["skip: keep the current board"])
  G -->|yes| F["Fetch FRED"]
  F --> OK{"Every source OK?"}
  OK -->|yes| S["Score with lib/ + config/"]
  OK -->|"no"| KEEP["Keep that tile's last value,<br/>mark it stale"] --> S
  S --> FR{"Board fresh?<br/>(≤ 2 US trading days)"}
  FR -->|no| STOP(["stop: never deploy stale data"])
  FR -->|yes| B["Render cards → build → secret scan"]
  B --> D["Deploy to Cloudflare Pages"]
  D --> C["Commit data branch"]
  C --> E{"Did a source fail?"}
  E -->|yes| RED(["exit non-zero:<br/>site serves the rest"])
  E -->|no| GREEN(["done"])
```

### From readings to the needle

```mermaid
flowchart LR
  V["Each signal's value<br/>(+ as-of date)"] --> BAND["Band table<br/>score −2 … +2"]
  V --> CTX["Context only: 10-yr yield and jobs<br/>shown with receipts, not scored,<br/>weight 0"] --> ST
  BAND --> ST["Stamp, first match wins:<br/>Pending → Bullish → Bearish<br/>→ Improving → Neutral"]
  BAND --> AVG["Weighted average<br/>never-read signals left out,<br/>other weights rescaled"]
  AVG --> IDX["Index 0–100"] --> ZONE["Zone<br/>Phone Face-Down … Posting Rockets"]
  ST --> CNT["Stamp counts"] --> VER["Verdict<br/>first matching rule"]
```

## Stack

- Next.js static export (no server, no database), Tailwind, zod, hand-drawn SVG for the gauge and the mascot.
- Data: [FRED®](https://fred.stlouisfed.org/) series plus three chart readings entered by a human. A GitHub Actions cron refreshes the JSON, and Cloudflare Pages serves the site. *This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.*

## Run it locally

Requires Node 24.

```bash
npm ci
npm run dev            # dev server
npm run check          # lint, typecheck, unit tests
npm run e2e            # Playwright, desktop and 390px
npm run build && npm start   # the static site from out/
npm run data -- --fixture    # rebuild data/latest.json from the stored fixture
```

## Operating it

One-time setup on GitHub and Cloudflare (all free tiers):

1. **Secrets:** Settings → Environments → `production`, with deployment branches limited to `main`. Add `FRED_API_KEY`, `CLOUDFLARE_API_TOKEN` (Account → Cloudflare Pages → Edit, nothing else) and `CLOUDFLARE_ACCOUNT_ID`. They never go in the repo.
2. **Pages project:** `npx wrangler pages project create the-naive-index --production-branch=main` (direct upload; the workflow deploys `out/`).
3. **Protect the `data` branch:** Settings → Rules → Rulesets → New ruleset → New branch ruleset.
   - Name `data-branch`, enforcement **Active**.
   - Target branches → Add target → Include by pattern → `data`.
   - Turn on **Restrict deletions** and **Block force pushes**. The refresh job only adds commits, so these never get in its way.
   - Leave off anything that needs a pull request or status checks: the bot pushes directly.
   - Optional, stricter: **Restrict updates** with **GitHub Actions** in the bypass list, so only the workflow can write. Only add it if GitHub Actions is offered as a bypass actor; otherwise the refresh job's push is rejected.
4. **Human readings:** Actions → refresh → Run workflow on `main`, pick the signal, score (−2…+2), trend, a one-line note and the chart link. One run at a time. Readings go stale after 7 days.
5. **A push deploys without fetching.** The push run builds the new code against the last data board. So a change that moves a signal between scored and context fails to build until the next data run writes a matching board; a manual refresh (Run workflow, signal `none`) fixes it.
6. **Rescoring history after a scoring change** (used for v3, 2026-12-31). `scripts/rescore-history.ts` re-scores CPI and breakevens on saved boards from the inputs recorded in the `data` branch's commits. It reads `history.json` and those inputs from one commit, works offline, writes only `--out`, and never commits or pushes. Publishing the result is a manual step for the owner. Do these in order, in one shell, from the repo root:

   1. Merge the change, then wait for the push deploy to finish.
   2. Check that no refresh run is queued or in progress (Actions → refresh).
   3. Fetch and pin one commit:

      ```bash
      git fetch origin data
      base=$(git rev-parse origin/data)
      ```

   4. Generate from that commit, and read the old and new index of each board it prints. It stops if any input is missing.

      ```bash
      tmp=$(mktemp -d)
      npx tsx scripts/rescore-history.ts --ref "$base" --out "$tmp/history.json"
      ```

   5. Commit only that file on top of the same commit, and push it plainly:

      ```bash
      git worktree add --detach "$tmp/data" "$base"
      cp "$tmp/history.json" "$tmp/data/history.json"
      git -C "$tmp/data" add history.json
      git -C "$tmp/data" commit -m "data: rescore history under the current rules"
      git -C "$tmp/data" push origin HEAD:data
      ```

   6. If the push is rejected, remove the worktree (next step) and start again from the fetch. Never pull, rebase or force.
   7. Remove the temporary worktree:

      ```bash
      git worktree remove --force "$tmp/data"
      ```

   8. Run Actions → refresh → Run workflow with signal `none`. Neither a push deploy nor a commit to `data` rescores the current board, so without this the site shows the new copy beside the old stamps. Then check the index, the CPI stamp and the last flip.

   If a data run lands between the merge and the publish, start again from the fetch, and refresh once more. If you turned on step 3's optional **Restrict updates** rule, it rejects this manual push.

## How it's built

The requirements are in [`docs/prd/spec.md`](docs/prd/spec.md), and the binding rules are in [`.specify/memory/constitution.md`](.specify/memory/constitution.md). Each feature is a spec under [`specs/`](specs/). The specs were built by Claude Code agents in a small "software factory": a planner, a test-first builder, a read-only evaluator, parallel reviewers, and a merge queue that re-runs every check. See [`docs/factory/`](docs/factory/) and the ledger in [`factory/board.md`](factory/board.md).

Not financial advice. Not even good advice. Just receipts.
