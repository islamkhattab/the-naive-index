/**
 * Pure view models and share helpers for the three cards and the share sheet (spec 005).
 * No I/O and no clock: every date comes from `board.asOf`. Copy comes from config/cards.ts and config/site.ts.
 */
import { cards } from "@/config/cards";
import { signals as defaultConfigs } from "@/config/signals.config";
import { site } from "@/config/site";
import type { ColorToken } from "@/config/tokens";
import { zones } from "@/config/zones";
import { pickFeaturedSignal } from "@/lib/featured";
import { fill, formatEt, zoneById } from "@/lib/hero";
import { nyDate } from "@/lib/calendar";
import type { BoardSignal, Counts, Latest, SignalConfig, Status, ZoneId } from "@/lib/schema";

// ---------- text and dates ----------

/** Cut to `max` code points, ending with an ellipsis (surrogate-safe). */
export function clip(text: string, max: number): string {
  const chars = [...text];
  if (chars.length <= max) return text;
  return `${chars.slice(0, max - 1).join("")}…`;
}

export function etDate(asOf: string): string {
  return nyDate(asOf);
}

/** "Dec 7" for an ISO instant or a plain date (read at noon UTC so the ET day is the same). */
function shortDate(isoOrDate: string): string {
  const iso = isoOrDate.length === 10 ? `${isoOrDate}T12:00:00Z` : isoOrDate;
  return formatEt(iso, "event-date");
}

function longDate(asOf: string): string {
  return `${formatEt(asOf, "short-date")} ${etDate(asOf).slice(0, 4)}`;
}

function timestamp(asOf: string): string {
  return fill(cards.copy.timestamp, { date: longDate(asOf), time: formatEt(asOf, "chip") });
}

// ---------- share helpers ----------

export function shareText(board: Latest): string {
  return fill(site.shareText, {
    index: board.index,
    zone: zoneById(board.zone, zones).name,
    bullish: board.verdict.counts.bullish,
    bearish: board.verdict.counts.bearish,
    domain: site.domainLabel,
  });
}

export function xIntentUrl(text: string): string {
  return cards.links.xIntent.replace("{text}", encodeURIComponent(text));
}

export function shareUrl(board: Latest): string {
  return `${site.url}/?d=${etDate(board.asOf)}`;
}

export function linkedInUrl(board: Latest): string {
  return cards.links.linkedIn.replace("{url}", encodeURIComponent(shareUrl(board)));
}

export type CardId = (typeof cards.specs)[number]["id"];

export type CardSpec = {
  id: CardId;
  name: string;
  width: number;
  height: number;
  file: string;
  alt: string;
  href: string;
  downloadName: string;
};

export function cardSpecs(board: Latest, configs: readonly SignalConfig[] = defaultConfigs): CardSpec[] {
  const date = etDate(board.asOf);
  const zone = zoneById(board.zone, zones).name;
  const featured = featuredWithConfig(board, configs);
  return cards.specs.map((s) => ({
    id: s.id,
    name: s.name,
    width: s.width,
    height: s.height,
    file: s.file,
    alt: fill(s.alt, {
      index: board.index,
      zone,
      bullish: board.verdict.counts.bullish,
      bearish: board.verdict.counts.bearish,
      name: featured.config.post.name,
      status: site.evidence.statusName[featured.signal.status],
    }),
    href: `/${cards.dir}/${s.file}?v=${date}`,
    downloadName: fill(cards.downloadName, { id: s.id, date }),
  }));
}

export type ShareModel = { text: string; xHref: string; linkedInHref: string; copyUrl: string; cards: CardSpec[] };

export function shareModel(board: Latest, configs: readonly SignalConfig[] = defaultConfigs): ShareModel {
  const text = shareText(board);
  return { text, xHref: xIntentUrl(text), linkedInHref: linkedInUrl(board), copyUrl: shareUrl(board), cards: cardSpecs(board, configs) };
}

// ---------- hashing (receipt number and barcode) ----------

function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function receiptNumber(asOf: string, index: number): string {
  return String(fnv1a(`${asOf}|${index}`) % 1_000_000).padStart(6, "0");
}

/** Bar widths (1 to 4 px units) from a xorshift stream seeded by the hash. */
export function receiptBarcode(asOf: string, index: number): number[] {
  let x = fnv1a(`bars|${asOf}|${index}`) || 1;
  const bars: number[] = [];
  for (let i = 0; i < 44; i++) {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    bars.push((x % 4) + 1);
  }
  return bars;
}

// ---------- featured ----------

function featuredWithConfig(board: Latest, configs: readonly SignalConfig[]): { signal: BoardSignal; config: SignalConfig } {
  const signal = pickFeaturedSignal(board, configs);
  if (!signal) throw new Error("No featured signal: every scored signal is unread");
  const config = configs.find((c) => c.id === signal.id);
  if (!config) throw new Error(`No config for signal "${signal.id}"`);
  return { signal, config };
}

function configOf(id: string, configs: readonly SignalConfig[]): SignalConfig {
  const c = configs.find((x) => x.id === id);
  if (!c) throw new Error(`No config for signal "${id}"`);
  return c;
}

// ---------- post ----------

export type PostModel = { name: string; initials: string; avatar: ColorToken; parodyLabel: string; text: string };

function postModel(config: SignalConfig): PostModel {
  return {
    name: clip(config.post.name, cards.maxLen.postName),
    initials: config.post.initials,
    avatar: config.post.avatar,
    parodyLabel: fill(site.parodyLabel, { where: config.post.where }),
    text: clip(config.post.text, cards.maxLen.postText),
  };
}

// ---------- OG ----------

export type OgModel = {
  index: number;
  zoneName: string;
  zoneColor: ColorToken;
  markerPct: number;
  meterTitle: string;
  post: PostModel;
  stamp: Status;
  stampWord: string;
  tagline: string;
  domain: string;
  disclaimer: string;
  fredNotice: string;
  pose: ZoneId;
  mascotCaption: string;
};

export function ogModel(board: Latest, configs: readonly SignalConfig[]): OgModel {
  const { signal, config } = featuredWithConfig(board, configs);
  const zone = zoneById(board.zone, zones);
  return {
    index: board.index,
    zoneName: clip(zone.name, cards.maxLen.zone),
    zoneColor: zone.color,
    markerPct: board.index,
    meterTitle: fill(cards.copy.ogMeterTitle, { meter: site.meterName.toUpperCase(), date: longDate(board.asOf).replace(/ (\d{4})$/, ", $1") }),
    post: postModel(config),
    stamp: signal.status,
    stampWord: site.evidence.statusWord[signal.status],
    tagline: site.tagline,
    domain: site.domainLabel,
    disclaimer: site.disclaimer,
    fredNotice: site.fredNoticeShort,
    pose: board.zone,
    mascotCaption: site.mascotCaption,
  };
}

// ---------- age well ----------

export type AgeWellReading =
  | { kind: "value"; display: string; spark: number[] | null; asOf: string; stale: boolean }
  | { kind: "human"; note: string; readLine: string };

export type AgeWellModel = {
  title: string;
  post: PostModel;
  receiptTitle: string;
  timestamp: string;
  label: string;
  reading: AgeWellReading;
  staleLine: string | null;
  asOfLine: string | null;
  needed: string;
  readsAs: string;
  source: string;
  stamp: Status;
  stampWord: string;
  domain: string;
  disclaimer: string;
  fredNotice: string;
};

export function ageWellModel(board: Latest, configs: readonly SignalConfig[]): AgeWellModel {
  const { signal, config } = featuredWithConfig(board, configs);
  const human = signal.source.kind === "human";
  const date = signal.asOf ? shortDate(signal.asOf) : "";
  let reading: AgeWellReading;
  if (signal.source.kind === "human") {
    reading = {
      kind: "human",
      note: clip(signal.display, cards.maxLen.note),
      readLine: fill(cards.copy.humanRead, {
        label: site.humanReadLabel,
        date: shortDate(signal.source.readAt ?? board.asOf),
      }),
    };
  } else {
    reading = { kind: "value", display: signal.display, spark: signal.spark, asOf: signal.asOf ?? etDate(board.asOf), stale: signal.stale };
  }
  return {
    title: cards.copy.ageWellTitle,
    post: postModel(config),
    receiptTitle: cards.copy.receiptHeading,
    timestamp: timestamp(board.asOf),
    label: clip(config.label, cards.maxLen.label),
    reading,
    staleLine: !human && signal.stale ? fill(cards.copy.stale, { date }) : null,
    asOfLine: !human && signal.asOf ? fill(cards.copy.asOf, { date: date.toUpperCase() }) : null,
    needed: config.bullIf.toUpperCase(),
    readsAs: site.evidence.statusWord[signal.status],
    source: fill(cards.copy.source, { source: clip(signal.source.name, cards.maxLen.source) }),
    stamp: signal.status,
    stampWord: site.evidence.statusWord[signal.status],
    domain: site.domainLabel,
    disclaimer: site.disclaimer,
    fredNotice: site.fredNoticeShort,
  };
}

// ---------- receipt ----------

export type ReceiptLine = {
  label: string;
  status: Status;
  mark: Status;
  word: string;
  suffix: "" | "(human-read)" | "not read yet" | "(stale)";
};

export type ReceiptModel = {
  pose: ZoneId;
  heading: string;
  title: string;
  tagline: string;
  receiptNo: string;
  timestamp: string;
  cashier: string;
  lines: ReceiptLine[];
  counts: Counts;
  total: number;
  totalLabel: string;
  zoneName: string;
  barcode: number[];
  noRefunds: string;
  domain: string;
  disclaimer: string;
  fredNotice: string;
};

function receiptLine(signal: BoardSignal, config: SignalConfig): ReceiptLine {
  const unread = signal.kind !== "event" && signal.score === null && signal.asOf === null;
  const suffix: ReceiptLine["suffix"] = unread
    ? cards.copy.suffix.unread
    : signal.stale
      ? cards.copy.suffix.stale
      : signal.source.kind === "human"
        ? cards.copy.suffix.human
        : "";
  return {
    label: clip(config.label, cards.maxLen.label),
    status: signal.status,
    mark: signal.status,
    word: cards.copy.word[signal.status],
    suffix,
  };
}

export function receiptModel(board: Latest, configs: readonly SignalConfig[]): ReceiptModel {
  const all = board.signals.map((s) => receiptLine(s, configOf(s.id, configs)));
  const cap = cards.maxReceiptLines;
  let lines = all;
  if (all.length > cap) {
    lines = [
      ...all.slice(0, cap - 1),
      { label: fill(cards.copy.more, { n: all.length - (cap - 1) }), status: "neutral", mark: "neutral", word: "", suffix: "" },
    ];
  }
  return {
    pose: board.zone,
    heading: cards.copy.receiptHeading,
    title: cards.copy.receiptTitle,
    tagline: site.tagline,
    receiptNo: fill(cards.copy.receiptNo, { no: receiptNumber(board.asOf, board.index) }),
    timestamp: timestamp(board.asOf),
    cashier: cards.copy.cashier,
    lines,
    counts: board.verdict.counts,
    total: board.index,
    totalLabel: cards.copy.total,
    zoneName: clip(zoneById(board.zone, zones).name, cards.maxLen.zone),
    barcode: receiptBarcode(board.asOf, board.index),
    noRefunds: cards.copy.noRefunds,
    domain: site.domainLabel,
    disclaimer: site.disclaimer,
    fredNotice: site.fredNoticeShort,
  };
}
