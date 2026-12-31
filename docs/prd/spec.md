# The Naive Index — product spec

> A one-page meme dashboard. Every "the market will rip when…" take from X and Facebook gets pinned to a corkboard, checked against real data every 2 hours, and summed into one 0–100 needle.
> Status: v1.1 spec, Dec 9, 2026 (human-read signals, §5 and §7).
> Changelog: v2 scoring (2026-12-11): de-duplicated rates (10-yr → context), real yield 15%, HY spread 10%, Brent −1 from $95, breakevens +2 from 2.15%. Operator-approved after BA review.
> Changelog: v3 scoring, 2026-12-31: breakevens capped at +1; CPI above 3.5% is −1 unless it has fallen two prints in a row; past live boards since the v2 cutover rescored. Operator-approved; rules frozen until the end of Q1 2027.
> Previously v1.0, Dec 8, 2026. Personal side project. Not financial advice.
> Design reference (Claude Design canvas): https://claude.ai/artifact/6jTedspBnjFeNzocUx5Syv

---

## 1. Concept

- **Story:** I'm a naive investor drowning in hot takes. I boiled them down to one checklist. *"I read every hot take on X so you don't have to. Hopefully they were right."*
- **Core metaphor:** **Rumors → Receipts.**
  - **Post:** what the internet says. This is a parody post from a made-up type ("Bond Guy", "Oil Dad"). It shows **no @handle**, just a source label such as "Overheard on X · parody" or "Overheard on Facebook · parody", and a cartoon-initials avatar. Real accounts are never quoted or named.
  - **Receipt:** what the data says right now, plus the line between bullish and bearish for that signal.
  - **Stamp:** what the signal means for stocks: Bullish / Improving / Pending / Bearish.
  - **Needle:** all stamps, weighted, on one 0–100 dial called the **Patience-o-Meter™**.
- **Tone:** loud and meme-y on the surface, honest underneath. Every number shows its source and timestamp.
- **Goal:** a one-month public experiment, launched with a LinkedIn and X post. Keep it if it gets traction; otherwise kill it at zero cost.

**Intro copy** (shown under the title, required):
> Everyone online has a "the market will rip when…" theory. I pinned the ones I kept seeing to this board, then checked each one against real data, every 2 hours. One needle tells you if stocks look bearish or bullish for the next quarter. Most days it barely moves. That's the point.

---

## 2. Visual design: "conspiracy corkboard"

| Token | Value | Use |
|---|---|---|
| Cork | `#B07A45` + dot texture (two radial-gradient layers) | Page background |
| Paper | `#FBF8F0` | Sheets, receipts |
| Ink | `#111111` | Text, borders, footer |
| Highlighter | `#FFE94A` | Sticky notes, flipped cards, caution tape |
| Pin / yarn | `#D7261E` | Push pins, red string. Never used as a status color |
| Manila | `#E8C98A` | Zones card |
| Stamp: Bullish | bg `#1F3DFF`, text white | |
| Stamp: Improving | bg `#9FD3F0`, text ink | |
| Stamp: Pending | bg `#FFE94A`, text ink | |
| Stamp: Bearish | bg `#FF5A1F`, text ink | |
| Gauge zones | `#2B2F8F` → `#6C7BFF` → `#E2D9C3` → `#FFB020` → `#FF5A1F` | 0–19 … 80–100 |

- **Fonts** (Google Fonts):
  - **Anton:** headlines, stamps, the big number.
  - **Permanent Marker:** handwritten labels and the zone name.
  - **Space Mono:** receipts and data.
  - **Inter:** post body text.
- **Accessibility:**
  - Statuses use blue/orange rather than red/green, and every stamp always carries its word, so color never carries meaning alone.
  - Text contrast is ≥ 4.5:1.
  - Touch targets are ≥ 44px.
  - Gauge SVG has `role="img"` and an aria-label containing the value.
- **Motion:** small random rotations (±2.5°) on cards. Respect `prefers-reduced-motion` for any animation.
- **Mascot:** an original "naive investor" character on a couch with a phone, drawn as an SVG polaroid. One pose per zone (section 4). No borrowed characters or logos.

---

## 3. Page layout

### Desktop (fluid, max-width 1200px)
1. **Header:** torn-paper title "THE NAIVE INDEX", tagline, an "UPDATED 2:00 PM ET · NEXT DROP 4:00 PM" chip, and a **Share today's vibe** button.
2. **Intro band** (black): the intro copy, then 4 steps: Post → Receipt → Stamp → Needle.
3. **Hero row:**
   - Patience-o-Meter sheet: a semicircle gauge in 5 zone arcs, needle, big number, zone name, and the zone's playbook line plus the next event.
   - Mascot polaroid captioned "me, today".
   - **Verdict sticky note:** quarter, label, counts per status, and the confirmation rule.
4. **How the needle moves** (lined-paper note) and **The zones** (manila card), right below the hero row (moved up by the operator, 2026-12-09).
5. **Event caution tape:** shown when a Tier-1 event is within 48h. Example: "Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline".
6. **The evidence:**
   - A stamp legend comes first ("= what it means for stocks").
   - Then a grid of signal cards: `repeat(auto-fill, minmax(270px, 1fr))`.
   - A **By weight | By trend** toggle orders the cards. By weight (heaviest first) is the default; By trend groups them by stamp (spec 006, operator 2026-12-09).
7. **The whole checklist:** one receipt strip listing every signal with a one-line summary, its weight, its value and as-of date, and its stamp, with a 100% total. Its footer is **The math at a glance** (four lines). "How the needle moves" links to it (spec 006).
8. **Outro, "Who pinned all this?":**
   - A polaroid photo slot captioned "the culprit", next to a taped note.
   - Copy (fixed text):
     > I'm Islam, a software architect and a self-confessed naive investor. Finance posts kept giving me whiplash, so I turned the ones I kept seeing into a checklist and wired it to real data.
     > Built in a weekend with Claude Code. The receipts and the math are open source.
     > *Not financial advice. Not even good advice. Just receipts.*
   - Three sticker links: **LinkedIn ↗**, **X ↗**, **See the math on GitHub ↗**. The URLs live in `config/site.ts`.
   - No tip, donation or "buy me a coffee" link in v1.
9. **Footer:** disclaimer and sources.

### Signal card anatomy
- **Post (white, pinned):** avatar initials, parody name and @handle, rumor text.
- **Receipt (front):**
  - Label and **stamp** (top right).
  - Big value and a context note.
  - **▲ BULLISH IF …** and **▼ BEARISH IF …** thresholds.
  - **↻ Flip: why it matters** button.
  - Stale data (>2 trading days old) greys out the receipt and shows a "stale" note.
- **Back (yellow, replaces the receipt in place):**
  - Label · weight.
  - **Why it matters**, **Watch for**, source.
  - **↻ Flip back to receipt**.
  - The flip happens inside the card the user tapped. There is no explainer elsewhere on the page.

### Mobile (390px)
- Sticky black top bar: logo and a **SHARE** pill.
- Order: intro (short form) → gauge card → verdict card with mascot avatar → how the needle moves → zones → caution tape → "The evidence" with status counts → single-column cards (same flip behaviour, heaviest first) → **Show all signals** after the first 4 → the whole checklist → outro (80px photo, short copy, 3 links) → footer.
- Nothing scrolls horizontally. The caution tape may bleed past the edges but is clipped.

---

## 4. Zones (needle → mood)

| Index | Zone | Mascot pose | Playbook line |
|---|---|---|---|
| 0–19 | **Phone Face-Down** | Asleep, phone face-down, Zzz | Ladder armed. Sleep. |
| 20–39 | **Doomscrolling** | Wide eyes, coffee, phone glowing | Hold. Cash is a position. |
| 40–59 | **47 Tabs Open** | Confused, question marks, tabs stacked | Small steady buys only. |
| 60–79 | **Typing a Limit Order** | Focused, hard hat, "BUY LMT" on phone | Restart buys. Trim anything >18%. |
| 80–100 | **Posting Rockets** | Sunglasses, grin, rockets | If you're posting rockets, take profits. |

---

## 5. Signals

Each signal scores **−2 … +2**. All thresholds, weights, copy and parody posts live in `signals.config.ts`, so tuning never requires a code change.

| id | Tile | Source (auto) | Bullish if | Bearish if | Weight |
|---|---|---|---|---|---|
| `fedPath` | Fed path (hikes priced, ~2 yrs) | FRED `DGS2` − `DFEDTARU` proxy; manual override allowed | Pause or cuts priced | ≥3 hikes priced | 15% |
| `cpi` | CPI YoY + 3-mo trend | FRED `CPIAUCSL` | <3% and falling 2 prints | >3.5%, unless falling 2 prints (−2 above 5% and rising) | 15% |
| `yield10` | 10Y Treasury | FRED `DGS10` | Context only (shown, not scored; it moves with the real yield) | — | 0% |
| `breakeven10` | 10Y inflation expectations | FRED `T10YIE` | 2.0–2.3% (+1, the cap) | >2.6%, or <2.0% (recession scare) | 10% |
| `realYield` | Real yield (10Y TIPS) | FRED `DFII10` | <2.0% | >2.5% | 15% |
| `brent` | Brent oil | FRED `DCOILBRENTEU` | <$90 | >$95 (−1 from $95, −2 above $120) | 10% |
| `spy` | SPY higher lows | **Human-read** (see below) | Higher lows, above 50-wk MA | Lower low (below the last swing low) | 15% |
| `aiTrade` | AI trade (NVDA, MSFT, AVGO, SMH) | **Human-read** | Basket beats SPY over 20d, near highs | Basket lags SPY, >15% off highs | 10% |
| `hySpread` | HY credit spreads | **Human-read** (ICE BofA HY OAS, read on a public chart) | <4% | >5% | 10% |
| `jobs` | Jobs (payrolls, 3-mo avg) | FRED `PAYEMS` | Context only (two-sided) | — | 0% |
| `fomc` / `cpiDate` | Event tiles | Fed calendar (static yearly list), FRED release dates | Always shown as Pending inside the 48h window | — | 0% |

The full −2…+2 band table per signal goes in config. The middle bands sit between the Bullish and Bearish lines above.

**Human-read signals (`spy`, `aiTrade`, `hySpread`).** No free data source allows public display of these, as checked on 2026-12-09:
- Twelve Data, Tiingo and Alpha Vantage free plans are internal or personal use only.
- S&P 500 and NASDAQ-100 on FRED need the index owner's written permission.
- ICE BofA's `BAMLH0A0HYM2` says "Reproduction of this data in any form is prohibited" without ICE's permission.

So the owner reads them by eye on a public chart and enters each one through the refresh workflow's manual inputs:
- `score` (−2…+2) and `trend` (toward bull / flat / away);
- a short note that describes, never copies, figures (e.g. "Higher low held, above the 50-wk MA");
- a link to the public chart as the receipt.

The pipeline never fetches or stores their data. A human reading expires after 7 days (config) and then shows as stale. The card says "READ BY A HUMAN · <date>" instead of a data source.

**Copy per signal** (config fields):
```ts
{
  id: "yield10",
  label: "10Y yield",
  post: { name: "Bond Guy", initials: "BG", where: "X", text: "10Y back under 4.5% by Christmas. Stocks rip." },  // renders "Overheard on X · parody"
  bullIf: "context only: under 4.5% eases the pressure",
  bearIf: "— (context only, not scored)",
  why: "Higher yields make stocks look expensive next to safe bonds.",
  watchFor: "Shown next to the real yield, not scored. Under 4.5% would ease the pressure.",
  weightBp: 0,
  source: { name: "FRED DGS10", url: "https://fred.stlouisfed.org/series/DGS10" },
  affectedBy: []   // Tier-1 events behind the Pending status; a context row has none
}
```

---

## 6. Math

**Index**
```
raw   = Σ(score_i × weight_i) / Σ weight_i   // −2 … +2; a signal never read is left out and the rest rescale
index = round((raw + 2) / 4 × 100)     // 0 … 100
```

**Status per signal**, first match wins:
1. **Pending:** a Tier-1 event in `affectedBy` falls within 48h.
2. **Bullish:** score ≥ +1.
3. **Bearish:** score ≤ −1.
4. **Improving:** score = 0 and score_now > score_20d_ago, or the raw value has moved toward the bullish line over 20 days.
5. Otherwise **Neutral**, shown with a grey stamp.

**Verdict** (next quarter), first match wins:

| Condition | Label |
|---|---|
| index ≥ 80 | Euphoria: take profits |
| bullish ≥ 4 and 20d index trend > 0 | Bull confirmed |
| bullish ≥ 3 | Leaning bull, almost confirmed |
| bullish + improving ≥ bearish + 1 | Leaning bull-moderate, not confirmed |
| bearish ≥ 5 or index < 20 | Bear in charge: ladder armed |
| otherwise | Mixed: hold, small buys |

- The verdict sub-line always shows its reasoning: counts per status, the confirmation rule, and which upcoming events can flip which tiles.
- `overrides.json` can pin a hand-entered value for any signal (in place of its source reading, then scored as usual) or the verdict, with an expiry date. The UI then shows a "set by human, <date>" badge.

---

## 7. Data and automation

- **Job:** a GitHub Actions cron.
  - Every 2h, 9:30am–4pm ET, weekdays, plus one run after the close.
  - Every run is idempotent.
- **Pipeline:**
  1. Fetch the data (FRED only; human-read signals come from `data/human.json`).
  2. Score the signals and build the verdict.
  3. Write `latest.json` and append to `history.json`.
  4. Render the share PNGs (section 8).
  5. Commit to the `data` branch.
  6. Trigger a Cloudflare Pages deploy.
- **Calendar:** FOMC dates are a static list for the year. CPI and jobs dates come from the FRED release-dates API. A US market-holiday list drives the staleness check.
- **Keys:** `FRED_API_KEY` (and the Cloudflare deploy token) are stored as GitHub Actions secrets. They never reach the client.
- **Market feed:** none. See the human-read signals in §5. A manual `workflow_dispatch` run takes one signal's `score`, `trend`, `note` and `link`, validates them, writes `data/human.json` on the `data` branch and rebuilds.
- **Licensing:** FRED requires attribution ("This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis."). Only public-domain or citation-only FRED series are fetched. ICE, S&P and Nasdaq data are never fetched, stored or shown.
- **Failure handling:**
  - If a fetch fails, keep the last value and mark the tile stale.
  - The job fails loudly (non-zero exit), but the site keeps serving the previous JSON.

**`latest.json`**
```json
{
  "asOf": "2026-12-08T19:00:00Z",
  "nextRefresh": "2026-12-08T21:00:00Z",
  "index": 46, "delta1d": null, "trend20d": 7,
  "zone": "tabs-open",
  "verdict": { "quarter": "2027Q1", "label": "Leaning bull-moderate, not confirmed",
               "counts": { "bullish": 2, "improving": 3, "pending": 2, "bearish": 2, "neutral": 1 },
               "reason": "Confirms at 3–4 bullish; Dec 9 and 10 can flip two.", "override": null },
  "events": [{ "id": "fomc", "name": "Fed decision", "at": "2026-12-09T19:00:00Z", "tier": 1 },
             { "id": "cpi", "name": "CPI", "at": "2026-12-10T13:30:00Z", "tier": 1 }],
  "signals": [{ "id": "yield10", "value": 5.03, "display": "5.03%", "note": "Target: below 4.75%",
                "kind": "context", "score": 0, "status": "neutral", "stale": false, "asOf": "2026-12-07",
                "spark": [4.8, 4.86, 4.91, 4.97, 5.03] }],
  "lastFlip": { "signalId": "brent", "from": "neutral", "to": "bearish", "at": "2026-12-05" }  // scored signals only; context and event rows never flip
}
```

---

## 8. Share and OG cards

All three are rendered at build time with Satori/`@vercel/og` from `latest.json` and served as static PNGs. Every card includes "Not financial advice" and the domain.

| Card | Size | Content | Used for |
|---|---|---|---|
| **OG link preview** | 1200×630 | Corkboard, Patience-o-Meter sheet (number, zone, strip with marker), one pinned post + stamp, mascot polaroid, tagline sticky, caution-tape domain | `og:image` / `twitter:image` |
| **"Did this post age well?"** | 1200×675 | Black background, the parody post next to its receipt (value, needed, reads-as, sparkline), big stamp. The signal is `lastFlip` (scored signals only, never context or event rows; with no flip, the largest \|score\|) | X / LinkedIn share |
| **Daily receipt** | 1080×1080 | Yellow background, "Today's market, itemized": every signal as a line item (▲ BULL / ↗ IMPROVING / … PENDING / ▼ BEAR), counts, **TOTAL VIBE = index**, zone, "No refunds. Not financial advice." Cashier: "Some Guy on X" | Instagram / LinkedIn square |

- The **Share today's vibe** button opens a sheet with all three cards: download, copy link, post to X (with prefilled text), and post to LinkedIn.
- Prefilled post text: `Today's market vibe: 45 — 47 Tabs Open. 2 bullish, 3 bearish. the-naive-index.pages.dev`

---

## 9. Tech and hosting

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router) + TypeScript + Tailwind, **static export** |
| Gauge, sparklines, mascot | Hand-written SVG components (no chart lib needed for v1) |
| History chart (v1.1) | Recharts or visx |
| Data | `data/latest.json`, `data/history.json` on the `data` branch |
| Scheduler | GitHub Actions cron (public repo, free) |
| Hosting | **Cloudflare Pages** (free); DNS already on Cloudflare |
| Domain | None. The site stays on the free Cloudflare Pages address `the-naive-index.pages.dev` (operator decision, 2026-12-10). |
| Analytics | Cloudflare Web Analytics (free, no cookies) |

Repo layout:
```
/app            page, share sheet
/components     Gauge, SignalCard (front/back), Verdict, CautionTape, Mascot, StampLegend
/lib            score.ts, verdict.ts, status.ts, calendar.ts
/config         signals.config.ts, zones.ts, site.ts (social links, author copy), events.2026-2027.json, overrides.json
/scripts        fetch.ts, build-data.ts, render-cards.ts
/.github/workflows/refresh.yml
```

---

## 10. Scope

**MVP (one weekend):**
- Desktop and mobile layout.
- Intro band.
- Gauge + zone + mascot (5 static SVG poses).
- Verdict sticky note.
- Caution tape.
- 8 scored tiles + the 10-yr and jobs as context + event tiles, with the flip.
- Stamp legend.
- Evidence order toggle (by weight, by trend) and "The whole checklist" receipt with the math at a glance (added 2026-12-09, spec 006).
- Outro with author note and LinkedIn / X / GitHub links.
- Cron pipeline.
- OG card.
- "Did this post age well?" and Daily receipt cards, plus the share sheet (moved from v1.1, 2026-12-09).
- Stale states (the cron failure handling in §7 and the acceptance checks in §12 depend on them).
- Footer.

**v1.1:**
- History chart with event markers.
- `overrides.json` badge.

**Later:**
- AI-written two-sentence "mood" blurb (labelled as AI).
- Zone-cross alerts.
- What-if sliders.
- Halal-screened ETF lens.
- Private overlay on a separate authenticated route.
- Animated mascot transitions.

---

## 11. Guardrails

- The disclaimer is on every view and every card: *"Entertainment and personal journaling. Not financial advice. Data may be delayed."*
- Posts are parody: invented type names, no @handles, no real photos, always labelled "parody". Never quote, name or impersonate real accounts.
- No monetization in v1 (no tips, ads or affiliate links).
- Every value links to its source and shows an "as of" time.
- Tiles with data older than 2 trading days are greyed out and marked stale.
- No personal holdings, balances or account data on the public site.

---

## 12. Acceptance checks

- [ ] `score.ts`, `status.ts` and `verdict.ts` are covered by unit tests, including the Dec 8 fixture. Expected result: index 45 under the frozen v1 weights and 46 under the current weights, both "Leaning bull-moderate, not confirmed", with counts 2/3/2/3 (v1) and 2/3/2/2 plus 1 neutral (current: the context-only 10-yr is neutral, not bearish).
- [ ] Flipping a card changes only that card. It works by keyboard and is announced to screen readers (`aria-expanded`).
- [ ] At 390px: no horizontal scroll, every touch target ≥ 44px.
- [ ] The cron run finishes in under 2 min and survives one source failing (that tile goes stale, the rest update).
- [ ] The OG image validates in the X and LinkedIn post inspectors.
- [ ] Lighthouse scores: Performance ≥ 90, Accessibility ≥ 95.