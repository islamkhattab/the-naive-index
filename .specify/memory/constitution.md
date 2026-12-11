# The Naive Index Constitution

## Core Principles

### 1. One-Weekend Scope

- The MVP list in `docs/prd/spec.md` §10 is the scope. v1.1 and "Later" items MUST go to
  `DEFERRED.md` unless the PRD is amended first.
- Every spec MUST be a vertical slice whose result shows on the page or in the pipeline output
  (`latest.json`, share PNGs).
- A spec MUST have at most 10 functional requirements. More needs a Complexity Tracking row.
- "Foundation" or "platform" specs that ship nothing visible are forbidden.

Rationale: this is a one-month public experiment built in a weekend. Shipping beats polish.

### 2. Receipts, Not Vibes

- Every displayed number MUST carry its source link and an `asOf` timestamp. A human-read signal
  carries a link to the public chart it was read from, its read date, and a "READ BY A HUMAN" label.
- Data older than 2 US trading days MUST render greyed out with a "stale" note. "Trading days" is
  computed from the market-holiday list.
- FRED attribution MUST appear wherever FRED data is shown.
- Only data the site may publicly display MUST be fetched: public-domain or citation-only FRED
  series. Licensed data (ICE BofA, S&P, Nasdaq, market-data vendors on free plans) MUST NOT be
  fetched, stored or shown. Those signals (`spy`, `aiTrade`, `hySpread`) are human-read: entered
  by the owner as a score, trend, descriptive note (no copied figures) and chart link. They expire
  after the configured period (7 days) and then render stale.
- Human readings MUST NOT be produced by scraping or by an LLM reading third-party pages.

Rationale: the tone is meme-y, but the honesty underneath is the product. A number without a
receipt is just another hot take.

### 3. Configuration, Not Code

- The following MUST live in `config/`:
  - Thresholds, the −2…+2 band tables and weights.
  - Signal copy, parody posts, zones and playbook lines.
  - Events, social links and author copy.
  - Overrides.
- The files are `signals.config.ts`, `zones.ts`, `site.ts`, `events.*.json` and `overrides.json`.
- Scored-signal weights MUST sum to 1. A config test MUST enforce this.
- Tuning a signal, a zone or any copy MUST NOT require a change to `lib/`, `components/` or
  `scripts/`.
- An override MUST carry an expiry date and MUST render a "set by human, <date>" badge while active.
  Expired overrides MUST be ignored.

Rationale: the thresholds will be argued about. Changing a line of config is cheap and reviewable;
changing code is not.

### 4. Pure, Test-First Math

- `lib/score.ts`, `lib/status.ts`, `lib/verdict.ts` and `lib/calendar.ts` MUST be pure:
  - no I/O, network or filesystem access;
  - no `Date.now()` or `new Date()` without arguments; the clock is passed in as a parameter.
- Tests for `lib/` MUST be written before the implementation and seen to fail first.
- The Dec 8 fixture is a permanent golden test and MUST always pass, under two weight sets:
  - v1 weights (frozen test-only snapshot, `config/scoring.v1.ts`): index 45, counts 2 bullish /
    3 improving / 2 pending / 3 bearish;
  - current weights (v2, 2026-12-11): index 46, counts 2 bullish / 3 improving / 2 pending /
    2 bearish plus 1 neutral (the 10-yr is context only, so it is neutral instead of bearish);
  - both give the verdict "Leaning bull-moderate, not confirmed".
- The status and verdict rules MUST follow PRD §6 exactly, including its order: the first match
  wins.
- The index formula MUST stay `round((Σ score_i × weight_i + 2) / 4 × 100)`.

Rationale: the needle is the whole product. Its math must be provably correct and impossible to
drift silently.

### 5. Static and Zero-Cost

- The site MUST be a Next.js static export (`output: "export"`) served by Cloudflare Pages.
- There MUST be no server runtime, API routes, database, auth or paid service.
- Data MUST be JSON (`data/latest.json`, `data/history.json`) committed to the `data` branch by a
  GitHub Actions cron.
- `FRED_API_KEY` and the deploy token MUST stay in GitHub Actions secrets. No key, and no request
  that needs one, may reach the client bundle.
- Analytics MUST be Cloudflare Web Analytics only, with no cookies and no third-party trackers.

Rationale: the experiment must cost nothing beyond about $10 a year for the domain, so it can be
kept or killed freely.

### 6. Idempotent Pipeline, Fail Loud, Serve Stale

- The refresh cron MUST run every 2h from 9:30 to 16:00 ET on weekdays, plus once after the close.
- Every run MUST be idempotent: re-running with the same inputs produces the same files.
- A run MUST finish in under 2 minutes.
- If one source fails:
  - that tile MUST keep its last value and be marked stale;
  - every other tile MUST still update;
  - the job MUST exit non-zero.
- The site MUST keep serving the previous JSON when a run fails.
- `latest.json` and `history.json` MUST match the PRD §7 shape and MUST be validated against a zod
  schema at build time. A build with invalid data MUST fail.

Rationale: free data sources flake. One failed fetch must never take the board down or quietly
publish garbage.

### 7. Parody and Honesty Guardrails

- Posts MUST be invented types ("Bond Guy", "Oil Dad"): no @handle, no real names, no real photos,
  cartoon-initial avatars only.
- Every post MUST be labelled "Overheard on X · parody" or "Overheard on Facebook · parody".
- Real accounts MUST NOT be quoted, named or impersonated.
- The disclaimer "Entertainment and personal journaling. Not financial advice. Data may be delayed."
  MUST appear on every view and every share or OG card.
- v1 MUST have no monetization (tips, donations, ads, affiliate links).
- The public site MUST NOT show personal holdings, balances or account data.
- Before launch, every fetched source's terms MUST be confirmed to allow public display (checked
  2026-12-09 for the FRED series in use).

Rationale: the joke only works if it can't be mistaken for advice or for a real person's words.

### 8. Accessible Corkboard

- Colors, fonts and other visual tokens MUST come only from the PRD §2 table, exposed through the
  Tailwind theme. Ad-hoc hex values in components are forbidden.
- Status color MUST NOT carry meaning alone:
  - every stamp carries its word;
  - statuses use blue and orange, never red and green;
  - red `#D7261E` is for pins and yarn only.
- Text contrast MUST be at least 4.5:1, and every touch target MUST be at least 44px.
- The gauge SVG MUST have `role="img"` and an `aria-label` that contains the value.
- Signal cards:
  - a card MUST flip with the keyboard and expose `aria-expanded`;
  - flipping a card MUST change only that card.
- Animations MUST respect `prefers-reduced-motion`.
- At 390px wide, nothing MUST scroll horizontally.
- Release gates: Lighthouse Performance ≥ 90 and Accessibility ≥ 95.

Rationale: a loud design still has to be readable by everyone, including on a phone.

### 9. PRD Over Pixels

- `docs/prd/spec.md` is the source of requirements. `docs/designs/The Naive Index-project/` is UI
  guidance only. A design detail never creates a requirement.
- Where they disagree, the PRD wins:
  - Signal ids follow PRD §5: `fedPath`, `cpi`, `yield10`, `breakeven10`, `realYield`, `brent`,
    `spy`, `aiTrade`, `hySpread`, `jobs`, `fomc`, `cpiDate`.
  - `hySpread` is included.
  - No @handle is ever rendered.
  - Playbook copy follows PRD §4.
- Stamps MUST be limited to Bullish, Improving, Pending, Bearish and Neutral, with Neutral grey.
  Off-list stamp words such as "BUSTED" are not used.
- States with no design (Neutral stamp, stale tile, override badge, share sheet) MUST be built from
  the existing card, stamp and sticker patterns. A missing design MUST NOT block work.

Rationale: the designs were sketched before the spec settled. One source of truth prevents
arguments mid-weekend.

### 10. Verification, Independent Inspection and Branch-Scoped Git

- A spec is done only when all of the following hold:
  - `npm run check` (lint, typecheck, unit tests), `npm run e2e` and `npm run build` all pass;
  - an independent, read-only evaluator agent has returned PASS for every acceptance criterion,
    each backed by evidence it collected itself (test output, screenshots at 1280px and 390px,
    Lighthouse); the agent that built a change MUST NOT grade it;
  - every PRD §12 acceptance check that applies is ticked.
- Every acceptance scenario in a spec MUST name its check (unit, e2e, screenshot, lighthouse or
  manual).
- `/speckit-plan` and `/speckit-tasks` MUST run in a fresh session after the spec is committed.
- Agents MAY commit on stream branches and on the integration branch. Merging to `main`, pushing,
  deploying, setting secrets and DNS changes MUST have the human's explicit OK.
- Changes to the paths listed under `escalate` in `factory/config.json` MUST be reviewed by the
  human before they merge. The factory method is described in `docs/factory/README.md`.

Rationale: green tests are not proof the page works, a builder praises its own work, and the human
owns what ships.

## Technology & Constraints

- **Runtime and packages**
  - Node 24 LTS.
  - npm with exact pins (`save-exact`, `engine-strict`); never `--legacy-peer-deps`.
  - Scaffolding only through `create-next-app` and other official CLIs. Nothing hand-rolled.
- **Frontend**
  - Next.js (current stable, App Router, `output: "export"`), TypeScript `strict` and Tailwind.
  - Fonts: Anton, Permanent Marker, Space Mono and Inter, loaded through `next/font`.
- **Visuals**
  - The gauge, sparklines and mascot are hand-written SVG components. The mascot has one pose per
    zone, five in total.
  - No chart library in v1.
- **Share and OG cards**
  - Rendered to static PNGs at build time with Satori / `@vercel/og`, from `latest.json`.
- **Validation**
  - zod schemas cover `latest.json`, `history.json` and every config file.
- **Tests**
  - Vitest for `lib/` and `scripts/`.
  - Playwright for the 390px layout, card flips and accessibility checks.
- **Data**
  - FRED series `DGS2`, `DFEDTARU`, `CPIAUCSL`, `DGS10`, `T10YIE`, `DFII10`, `DCOILBRENTEU`,
    and `PAYEMS`, plus the FRED release-dates API.
  - No market feed. `spy`, `aiTrade` and `hySpread` are human-read through `workflow_dispatch`
    inputs stored in `data/human.json`.
  - FOMC dates come from a static yearly list; US market holidays come from a static list.
- **Hosting**
  - Cloudflare Pages, with the domain on Cloudflare Registrar.
  - GitHub Actions in a public repo for the cron.
- **Repo layout** (PRD §9): `app/`, `components/`, `lib/`, `config/`, `scripts/`,
  `.github/workflows/refresh.yml`.

## Left Out

Adding any of the following is a constitution amendment:

- Database, auth or user accounts, server or API routes, CMS.
- i18n or RTL, dark mode.
- A chart library in v1 (the v1.1 history chart reopens this through an amendment).
- Monetization of any kind.
- AI-written mood blurbs, zone-cross alerts, what-if sliders, a private overlay or authenticated
  route.

## Governance

- This constitution overrides every other practice in the repo.
- The I0 walking skeleton is built without a spec and has no Constitution Check, but what it creates
  MUST satisfy principles 2–8.
- Every plan MUST pass a Constitution Check twice: before research and again after design. The
  check covers principles 1–10, Technology & Constraints and Left Out.
- A deviation MUST be recorded in the plan's Complexity Tracking table, together with the simpler
  alternative that was rejected and why.
- Amendments update this file and its version, following semantic versioning:
  - MAJOR: a principle is removed or redefined.
  - MINOR: a principle is added or a rule is materially expanded.
  - PATCH: wording only.
- Reviews MUST check compliance on every PR.
- Runtime agent guidance lives in `CLAUDE.md`. It MUST NOT contradict this file.

**Version**: 1.3.0 | **Ratified**: 2026-12-09 | **Last Amended**: 2026-12-11 (1.3.0: principle 4
golden rule versioned for the v2 scoring weights: v1 weights = 45, current weights = 46, both "Leaning
bull-moderate, not confirmed". Operator-approved 2026-12-11. 1.2.0: principle 2
expanded with human-read signals and the licensed-data ban; market feed removed. 1.1.0: principle
10 expanded for the software factory; I0 exemption; share cards moved into the MVP via PRD §10)
