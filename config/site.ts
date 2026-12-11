/** Site-wide copy and links (PRD §1, §3, §7, §8). Hub-owned. */
export const site = {
  name: "The Naive Index",
  /** Public URL; the Cloudflare Pages URL until a domain is bought (operator gate). */
  url: "https://the-naive-index.pages.dev",
  domainLabel: "the-naive-index.pages.dev",
  /** Google Search Console ownership token (HTML-tag method). Public by design; not a secret. */
  googleSiteVerification: "Mgwi7yw8PsrNFXstVXo3acm8mnTDENSNw5Wob1zc32g",
  tagline: "I read every hot take on X so you don't have to. Hopefully they were right.",
  /** Page, Open Graph and Twitter description (LinkedIn wants at least 100 characters). The header keeps `tagline`. */
  metaDescription:
    "Parody market hot takes pinned next to real FRED data, stamped bull or bear, and rolled into one 0–100 Patience-o-Meter. Not financial advice.",
  taglineHighlight: "Hopefully they were right.",
  intro:
    "Everyone online has a \"the market will rip when…\" theory. I pinned the ones I kept seeing to this board, then checked each one against real data, every 2 hours. One needle tells you if stocks look bearish or bullish for the next quarter. Most days it barely moves. That's the point.",
  introShort:
    "Hot takes pinned to a board, checked against real data every 2 hours. One needle. Most days it barely moves. That's the point.",
  steps: ["Post", "Receipt", "Stamp", "Needle"],
  stepNotes: [
    "What the internet says.",
    "What the data says right now, and the line between bull and bear.",
    "Bullish, improving, pending or bearish for stocks.",
    "All stamps, weighted, on one 0–100 dial.",
  ],
  chip: { updated: "UPDATED {time} ET", next: "NEXT DROP {time}", soon: "NEXT DROP SOON", sep: " · " },
  gauge: { label: "Patience-o-Meter: {index} of 100, {zone}", bear: "BEAR", bull: "BULL", nextEvent: "{name} {when}." },
  mascotCaption: "me, today",
  verdict: { heading: "{quarter} VERDICT · {date}" },
  caution: { suffix: "Do not trade the headline", sep: " · " },
  eventTime: { fomc: "date", cpi: "datetime", jobs: "datetime" },
  howItMoves: {
    heading: "How the needle moves",
    lines: [
      "Each signal scores −2 (bear) to +2 (bull).",
      "Weighted, summed, mapped to 0–100.",
      "3–4 bullish = bull confirmed.",
      "Big event within 48h = Pending.",
      "Data refreshes every 2h.",
    ],
  },
  zonesCard: { heading: "The zones", current: "← you are here" },
  stickers: { linkedin: "LinkedIn ↗", x: "X ↗", github: "See the math on GitHub ↗" },
  share: {
    button: "Share today's vibe",
    pill: "SHARE",
    pillLabel: "Share today's vibe",
    copied: "Link copied",
    copyFailed: "Copy this link: {url}",
  },
  meterName: "Patience-o-Meter™",
  outro: {
    heading: "Who pinned all this?",
    photoCaption: "the culprit",
    photoAlt: "Islam, the culprit",
    /** The owner's photo (s2 HR-07), 400×400 JPEG; null renders the cartoon placeholder. */
    photo: "/culprit.jpg" as string | null,
    body: [
      "I'm Islam, a software architect and a self-confessed naive investor. Finance posts kept giving me whiplash, so I turned the ones I kept seeing into a checklist and wired it to real data.",
      "Built in a weekend with Claude Code. The receipts and the math are open source.",
    ],
    signoff: "Not financial advice. Not even good advice. Just receipts.",
  },
  /** Sticker links (PRD §3.7). null until the operator provides the URLs. */
  links: {
    linkedin: "https://www.linkedin.com/in/islamkhattab" as string | null,
    x: null as string | null,
    github: "https://github.com/islamkhattab/the-naive-index" as string | null,
  },
  disclaimer: "Entertainment and personal journaling. Not financial advice. Data may be delayed.",
  fredNotice:
    "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.",
  fredNoticeShort: "Data: FRED®, not endorsed by the St. Louis Fed",
  fredUrl: "https://fred.stlouisfed.org/",
  sources:
    "Data: FRED® (St. Louis Fed). SPY, AI trade and HY spread: read by a human from public charts.",
  humanReadLabel: "READ BY A HUMAN",
  shareText: "Today's market vibe: {index} — {zone}. {bullish} bullish, {bearish} bearish. {domain}",
  /** Verdict reason template (spec 001, principle 3). */
  verdictReason: "Confirms at 3–4 bullish; {flips}.",
  parodyLabel: "Overheard on {where} · parody",
  /** Evidence order toggle, "The whole checklist" and "The math at a glance" (spec 006). */
  ledger: {
    orderLabel: "Order the evidence",
    byWeight: "By weight",
    byTrend: "By trend",
    pressedGlyph: "✓",
    heading: "The whole checklist",
    columns: { signal: "Signal", weight: "Weight", score: "Score", reading: "Reading", stamp: "Stamp" },
    /** Shown in the Score column for context, event and never-read rows (left out of the sum). */
    scoreNone: "—",
    scoreContextLabel: "not scored, context only",
    scoreUnreadLabel: "not scored, not read yet",
    /** {avg} is Σ score × weight ÷ Σ weight to 2 decimals; {index} is the 0–100 index. Built from the board and config weights. */
    sumLine: "Σ score × weight ÷ Σ weight = {avg} → ({avg} + 2) ÷ 4 × 100 = {index}",
    weight: "{pct}%",
    contextOnly: "context only",
    stale: "STALE",
    totalLabel: "Total",
    total: "{pct}%",
    neverReadNote: "Never-read signals are left out of the index; the rest are rescaled.",
    mathHeading: "The math at a glance",
    /** Exactly four lines, in this order: scoring, index, verdict, staleness. {days} comes from config/scoring.ts. */
    mathLines: [
      "Each signal scores −2 to +2 from its own rules.",
      "The index is the weighted average mapped to 0–100. Never-read signals are left out and the rest are rescaled.",
      "The verdict is the first matching row of the rule table.",
      "Daily data older than {days} US trading days, or a monthly release that's overdue, goes grey and is marked stale.",
    ],
    readFullMath: "Read the full math ↓",
  },
  /** Evidence board copy and tuning (spec 003). */
  evidence: {
    heading: "The evidence",
    legendSuffix: "= what it means for stocks",
    statusWord: { bullish: "BULLISH", improving: "IMPROVING", pending: "PENDING", bearish: "BEARISH", neutral: "NEUTRAL" },
    /** Stamp for a never-read tile (score null, left out of the index and the counts). Replaces NEUTRAL there. */
    unreadStamp: "NOT READ YET",
    statusName: { bullish: "Bullish", improving: "Improving", pending: "Pending", bearish: "Bearish", neutral: "Neutral" },
    groupHeading: "{status} · {count}",
    bullIf: "▲ BULLISH IF",
    bearIf: "▼ BEARISH IF",
    flip: "Flip: why it matters",
    flipBack: "Flip back to receipt",
    flipGlyph: "↻",
    flipLabel: "Flip: why it matters, {label}",
    why: "Why it matters:",
    watchFor: "Watch for:",
    backSource: "SOURCE {source}",
    weight: "WEIGHT {pct}%",
    contextOnly: "CONTEXT ONLY",
    eventWeight: "EVENT",
    asOf: "as of {date}",
    sourceRow: "{source} ↗",
    humanReadRow: "{label} · {date}",
    backHeading: "{label} · {weight}",
    staleGlyph: "⚠",
    linkGlyph: "↗",
    chartLink: "chart",
    goodUntil: "Good until {date}",
    notReadYet: "Not read yet",
    stale: "STALE · last updated {date}",
    allStale: "Data delayed: showing the last known receipts",
    showAll: "Show all {n} signals ↓",
    showFewer: "Show fewer",
    showingAll: "Showing all {n} signals",
    countdown: { days: "in {d} {dayWord}, {h} h", hours: "in {h} h", minutes: "in {m} min", now: "now", past: "already happened", day: "day", dayPlural: "days" },
    /** Cards shown on phones before "Show all" (PRD §3 mobile). */
    mobileInitial: 4,
    /** Max card tilt in degrees (PRD §2 Motion). */
    tiltMaxDeg: 2.5,
  },
} as const;
