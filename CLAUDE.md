# The Naive Index

A one-page meme dashboard. Parody "the market will rip when…" posts are pinned to a corkboard next to their real-data receipts, each signal gets a stamp, and everything rolls up into one 0–100 needle, the **Patience-o-Meter™**. Personal side project. Not financial advice.

- Requirements (the spec of record): `docs/prd/spec.md`.
- Principles (binding): `.specify/memory/constitution.md`.
- Designs: `docs/designs/The Naive Index-project/`. To view them, serve that folder with `python3 -I -m http.server` and open a `*.dc.html` file. Designs are guidance only. When a design disagrees with the PRD, the PRD wins.
- Deferred work: `DEFERRED.md`.
- How work is built (software factory: hub, stations, gates, model routing): `docs/factory/README.md`. Ledger: `factory/board.md`.

## Layout
- `app/`: the page shell (hub-owned slots), `board.ts` (loads and validates `data/latest.json`), share meta.
- `components/`: hero (HeroSection, PatienceMeter, Gauge, Verdict, CautionTape, RefreshChip, `mascot/` poses), evidence (Evidence, SignalCard front and back, Stamp, StampLegend, Sparkline), HowItMoves, Zones, Outro, ShareTrigger and ShareSheet.
- `lib/`: score.ts, status.ts, verdict.ts, calendar.ts, history.ts, board.ts (the engine), hero.ts (view helpers), schema.ts (zod contract, hub-owned). All pure: no I/O, no clock.
- `config/`: signals.config.ts, scoring.ts, zones.ts, site.ts (all copy), tokens.ts, events.*.json, holidays.json, overrides.json.
- `scripts/`: build-data.ts (`npm run data`), factory.mjs and factory-merge.sh (the factory), serve-out.mjs. fetch.ts and render-cards come with 004 and 005.
- `data/`: latest.json and history.json, kept on the `data` branch.
- `.github/workflows/refresh.yml`: the cron job.

## Commands
- `bash .claude/setup.sh`: run once per clone. It installs the Claude Code plugins listed in `.claude/settings.json`.
- `npm run dev`: start the dev server.
- `npm start`: serve the static build in `out/` (after `npm run build`).
- `npm run check`: lint, typecheck and unit tests (about a minute, offline). Every station verifies against this.
- `npm test`: unit tests only.
- `npm run e2e`: Playwright, desktop and 390px.
- `npm run screenshot`: PNGs at 1280 and 390 into `factory/evidence/`.
- `npm run typecheck`
- `npm run lint`
- `npm run build`: static export to `out/`.
- `npm run data`: fetch, score and write the JSON.
- `npm run cards`: render the OG and share PNGs.

## Rules for every change
1. **Skills first.** Use the matching skill before you start:
   - New features: `superpowers:brainstorming`.
   - `lib/` math: `superpowers:test-driven-development`.
   - UI work: `frontend-design:frontend-design`.
   - Bugs: `superpowers:systematic-debugging`.
   - Before claiming something is done: `superpowers:verification-before-completion`.
   - Before a PR: `pr-review-toolkit:review-pr`.
2. **Docs, not memory.**
   - Next.js: the next-devtools MCP, or `node_modules/next/dist/docs/`.
   - Libraries (Tailwind, Satori, Vitest, zod): context7.
   - Cloudflare Pages: the cloudflare-docs MCP.
   - Cite the URL for any decision that isn't obvious.
3. **Never hand-roll scaffolding.** Use `create-next-app`. Pins are exact (`.npmrc` sets `save-exact`). Never use `--legacy-peer-deps`.
4. **Tuning lives in `config/`.** Thresholds, band tables, weights, copy, parody posts, zones, events and links never go in components or `lib/`.
5. **The math is pure and tested.**
   - `lib/` has no I/O and never calls `Date.now()`. Pass the clock in.
   - The Dec 8 fixture must always pass under both weight sets: v1 weights (frozen in `config/scoring.v1.ts`) give index 45 and counts 2/3/2/3; the current weights give index 46 and counts 2/3/2/2 plus 1 neutral. Both give "Leaning bull-moderate, not confirmed".
6. **Receipts.**
   - Every value shows a source link and an `asOf`.
   - Data older than 2 US trading days is marked stale.
   - A failed fetch keeps the last value, and the job exits non-zero.
7. **Parody guardrails.**
   - No real @handles, names or photos. Every post is labelled "Overheard on X/Facebook · parody".
   - The disclaimer appears on every view and every card.
   - No monetization. No personal holdings.
8. **Design tokens.**
   - Colors come only from the PRD §2 table, through the Tailwind theme. No ad-hoc hex values.
   - Color never carries meaning on its own.
   - Red is for pins and yarn only.
   - Respect `prefers-reduced-motion`.
9. **Secrets.** `FRED_API_KEY` and the Cloudflare deploy token live only in GitHub Actions secrets. They never reach the client bundle.
10. **Git.** Agents may commit on stream branches and on the `mvp` integration branch. Merging to `main`, pushing, deploying, secrets and DNS need the human's explicit OK. Changes to the `escalate` paths in `factory/config.json` always go to the human.
11. **Verify before claiming done.**
    - `npm run check`, `npm run e2e` and `npm run build` all pass.
    - A read-only evaluator agent, not the builder, has returned PASS with its own evidence.
    - Check UI changes in a browser at 1280px and at 390px, with no horizontal scroll.
    - Run Lighthouse through chrome-devtools: Performance ≥ 90, Accessibility ≥ 95.
