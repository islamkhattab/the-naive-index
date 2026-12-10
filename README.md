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

All thresholds, weights, copy and posts live in [`config/`](config/). The math in [`lib/`](lib/) is pure and tested, including a permanent Dec 8 golden fixture: index 45, "Leaning bull-moderate, not confirmed".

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

## How it's built

The requirements are in [`docs/prd/spec.md`](docs/prd/spec.md), and the binding rules are in [`.specify/memory/constitution.md`](.specify/memory/constitution.md). Each feature is a spec under [`specs/`](specs/). The specs were built by Claude Code agents in a small "software factory": a planner, a test-first builder, a read-only evaluator, parallel reviewers, and a merge queue that re-runs every check. See [`docs/factory/`](docs/factory/) and the ledger in [`factory/board.md`](factory/board.md).

Not financial advice. Not even good advice. Just receipts.
