import { site } from "@/config/site";

/**
 * Share card and share sheet copy and tuning (spec 005, research R9). s5-owned.
 * Reused copy (disclaimer, domain, tagline, share text) stays in config/site.ts.
 * No @handles anywhere (principle 7); no colors here (they come from config/tokens.ts).
 */
export const cards = {
  specs: [
    { id: "og", width: 1200, height: 630, file: "og.png", name: "Link preview", alt: "Patience-o-Meter {index}, {zone}, {bullish} bullish, {bearish} bearish" },
    { id: "age-well", width: 1200, height: 675, file: "age-well.png", name: "Did this post age well?", alt: "Did this post age well? {name}: {status}" },
    { id: "receipt", width: 1080, height: 1080, file: "receipt.png", name: "Daily receipt", alt: "Today's market, itemized: total vibe {index}, {zone}" },
  ],
  /** public/cards → /cards/*.png */
  dir: "cards",
  downloadName: "naive-index-{id}-{date}.png",
  maxBytes: 300_000,
  maxLen: { label: 28, postName: 22, postText: 110, note: 60, zone: 24, source: 32 },
  /** Receipt lines drawn before "+N more". */
  maxReceiptLines: 12,
  copy: {
    ogMeterTitle: "{meter} · {date}",
    ageWellTitle: "Did this post age well?",
    receiptHeading: "*** RECEIPT ***",
    receiptTitle: "Today's market, itemized",
    needed: "NEEDED",
    readsAs: "READS AS",
    source: "SRC: {source}",
    asOf: "AS OF {date}",
    stale: "STALE · {date}",
    humanRead: "{label} · {date}",
    timestamp: "{date} · {time} ET",
    cashier: "CASHIER: SOME GUY ON X",
    receiptNo: "RECEIPT NO. {no}",
    domainStrip: `${site.name.toUpperCase()} · {domain}`,
    countsLeft: "BULL {bullish} · IMPROVING {improving}",
    countsRight: "PENDING {pending} · BEAR {bearish}",
    total: "TOTAL VIBE",
    noRefunds: "NO REFUNDS. NOT FINANCIAL ADVICE.",
    more: "+{n} more",
    suffix: { human: "(human-read)", unread: "not read yet", stale: "(stale)" },
    word: { bullish: "BULL", improving: "IMPROVING", pending: "PENDING", bearish: "BEAR", neutral: "NEUTRAL" },
  },
  sheet: {
    title: "Share today's vibe",
    intro: "Three cards, same board. Pick one.",
    download: "Download",
    downloadLabel: "Download {name}",
    copyLink: "Copy link",
    copied: "Link copied",
    copyFallbackLabel: "Copy this link",
    postX: "Post to X",
    postLinkedIn: "Post to LinkedIn",
    close: "Close",
  },
  links: {
    xIntent: "https://x.com/intent/post?text={text}",
    linkedIn: "https://www.linkedin.com/sharing/share-offsite/?url={url}",
  },
} as const;
