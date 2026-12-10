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
