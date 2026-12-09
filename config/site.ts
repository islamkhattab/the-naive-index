/** Site-wide copy and links (PRD §1, §3, §7, §8). Hub-owned. */
export const site = {
  name: "The Naive Index",
  /** Public URL; the Cloudflare Pages URL until a domain is bought (operator gate). */
  url: "https://the-naive-index.pages.dev",
  domainLabel: "naiveindex.com",
  tagline: "I read every hot take on X so you don't have to. Hopefully they were right.",
  intro:
    "Everyone online has a \"the market will rip when…\" theory. I pinned the ones I kept seeing to this board, then checked each one against real data, every 2 hours. One needle tells you if stocks look bearish or bullish for the next quarter. Most days it barely moves. That's the point.",
  introShort:
    "Hot takes pinned to a board, checked against real data every 2 hours. One needle. Most days it barely moves. That's the point.",
  steps: ["Post", "Receipt", "Stamp", "Needle"],
  meterName: "Patience-o-Meter™",
  outro: {
    heading: "Who pinned all this?",
    photoCaption: "the culprit",
    photoAlt: "Islam, the culprit",
    body: [
      "I'm Islam, a software architect and a self-confessed naive investor. Finance posts kept giving me whiplash, so I turned the ones I kept seeing into a checklist and wired it to real data.",
      "Built in a weekend with Claude Code. The receipts and the math are open source.",
    ],
    signoff: "Not financial advice. Not even good advice. Just receipts.",
  },
  /** Sticker links (PRD §3.7). null until the operator provides the URLs. */
  links: {
    linkedin: null as string | null,
    x: null as string | null,
    github: null as string | null,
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
  /** Evidence board copy and tuning (spec 003). */
  evidence: {
    heading: "The evidence",
    legendSuffix: "= what it means for stocks",
    statusWord: { bullish: "BULLISH", improving: "IMPROVING", pending: "PENDING", bearish: "BEARISH", neutral: "NEUTRAL" },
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
    stale: "STALE · last updated {date}",
    allStale: "Data delayed: showing the last known receipts",
    showAll: "Show all {n} signals ↓",
    showFewer: "Show fewer",
    showingAll: "Showing all {n} signals",
    countdown: { days: "in {d} {dayWord}, {h} h", hours: "in {h} h", minutes: "in {m} min", now: "now", day: "day", dayPlural: "days" },
    /** Cards shown on phones before "Show all" (PRD §3 mobile). */
    mobileInitial: 4,
    /** Max card tilt in degrees (PRD §2 Motion). */
    tiltMaxDeg: 2.5,
  },
} as const;
