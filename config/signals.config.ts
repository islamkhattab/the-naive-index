/**
 * Every signal's copy, parody post, weight, source and scoring (PRD §5, constitution principle 3).
 *
 * Ownership (docs/factory/collisions.md C4):
 * - 001 scoring owns `weightBp`, `affectedBy`, `scoring` and `improvingMinMove`.
 *   The tables below are the starting tables from specs/001-scoring-engine/spec.md (Clarifications).
 * - Copy fixes from 003/005 go through a hub request.
 *
 * Parody guardrails (principle 7): post names are invented types, never real accounts.
 * No @handles. Avatars use theme tokens only.
 */
import type { SignalConfig } from "@/lib/schema";

const FRED = (series: string) => ({
  name: `FRED ${series}`,
  url: `https://fred.stlouisfed.org/series/${series}`,
});

const HUMAN = { name: "Read by a human (public chart)" };
// The chart each human reading links to; shown while the signal has not been read yet.
const SPY_CHART = { ...HUMAN, url: "https://www.google.com/finance/quote/SPY:NYSEARCA" };
const AI_TRADE_CHART = { ...HUMAN, url: "https://www.google.com/finance/quote/SMH:NASDAQ" };
const HY_SPREAD_CHART = { ...HUMAN, url: "https://fred.stlouisfed.org/series/BAMLH0A0HYM2" };

export const signals = [
  {
    id: "fedPath",
    label: "Fed path",
    post: { name: "Rate Uncle", initials: "RU", where: "X", text: "Fed’s almost done hiking. A pause is basically a pump.", avatar: "zone-4" },
    bullIf: "pause or cuts priced",
    bearIf: "3+ hikes priced",
    why: "What the bond market expects the Fed to do over the next 12 months. Fewer hikes = cheaper money.",
    watchFor: "The Dec 9 dot plot. Fewer 2027 hikes than feared = bullish.",
    weightBp: 1500,
    source: { name: "FRED DGS2 − DFEDTARU", url: "https://fred.stlouisfed.org/series/DGS2" },
    affectedBy: ["fomc"],
    // input: hikes priced = (DGS2 − DFEDTARU) / 0.25
    scoring: {
      kind: "bands",
      input: "hikes",
      bands: [
        { score: 2, max: -2, maxInclusive: true },
        { score: 1, min: -2, minInclusive: false, max: 0.5, maxInclusive: true },
        { score: 0, min: 0.5, minInclusive: false, max: 3, maxInclusive: false },
        { score: -1, min: 3, minInclusive: true, max: 4, maxInclusive: false },
        { score: -2, min: 4, minInclusive: true },
      ],
    },
    improvingMinMove: 0.5,
  },
  {
    id: "cpi",
    label: "CPI",
    post: { name: "Gas Station Economist", initials: "GE", where: "Facebook", text: "Two cooler CPI prints in a row and we are SO back.", avatar: "improving" },
    bullIf: "under 3% and falling",
    bearIf: "over 4% and rising",
    why: "Inflation decides whether the Fed can stop hiking.",
    watchFor: "The Dec 10 print. Below 3.5% and falling = this flips toward bullish.",
    weightBp: 1500,
    source: FRED("CPIAUCSL"),
    affectedBy: ["cpi"],
    scoring: {
      kind: "rules",
      inputs: ["yoy", "yoyPrev", "yoyPrev2"],
      rules: [
        { score: 2, all: [{ input: "yoy", op: "<", value: 2.5 }, { input: "yoy", op: "falling", prints: 2 }] },
        { score: 1, all: [{ input: "yoy", op: "<", value: 3.0 }, { input: "yoy", op: "falling", prints: 2 }] },
        { score: -2, all: [{ input: "yoy", op: ">", value: 5.0 }, { input: "yoy", op: "rising", prints: 1 }] },
        { score: -1, all: [{ input: "yoy", op: ">", value: 4.0 }, { input: "yoy", op: "rising", prints: 1 }] },
        { score: 0, all: [] },
      ],
    },
    improvingMinMove: 0.1,
  },
  {
    id: "yield10",
    label: "10Y yield",
    post: { name: "Bond Guy", initials: "BG", where: "X", text: "10Y back under 4.5% by Christmas. Stocks rip.", avatar: "highlighter" },
    bullIf: "under 4.5%",
    bearIf: "over 5.0%",
    why: "Higher yields make stocks look expensive next to safe bonds.",
    watchFor: "A clean break back under 4.75%. Holding over 5% keeps pressure on.",
    weightBp: 1000,
    source: FRED("DGS10"),
    affectedBy: [],
    scoring: {
      kind: "bands",
      input: "value",
      bands: [
        { score: 2, max: 4.0, maxInclusive: false },
        { score: 1, min: 4.0, minInclusive: true, max: 4.5, maxInclusive: false },
        { score: 0, min: 4.5, minInclusive: true, max: 5.0, maxInclusive: true },
        { score: -1, min: 5.0, minInclusive: false, max: 5.5, maxInclusive: true },
        { score: -2, min: 5.5, minInclusive: false },
      ],
    },
    improvingMinMove: 0.05,
  },
  {
    id: "breakeven10",
    label: "10Y inflation expectations",
    post: { name: "Breakeven Brenda", initials: "BB", where: "X", text: "Breakevens under 2.3% = Fed has room. Bullish.", avatar: "improving" },
    bullIf: "2.0–2.3%",
    bearIf: "above 2.6% (or below 2.0% = recession scare)",
    why: "What bond traders expect inflation to average over 10 years. Cool expectations give the Fed room to stop hiking.",
    watchFor: "A slide below 2.0% flips this bad: that means a recession scare, not calm.",
    weightBp: 1000,
    source: FRED("T10YIE"),
    affectedBy: [],
    scoring: {
      kind: "bands",
      input: "value",
      bands: [
        { score: -2, max: 1.75, maxInclusive: false },
        { score: -1, min: 1.75, minInclusive: true, max: 2.0, maxInclusive: false },
        { score: 1, min: 2.0, minInclusive: true, max: 2.1, maxInclusive: false },
        { score: 2, min: 2.1, minInclusive: true, max: 2.25, maxInclusive: true },
        { score: 1, min: 2.25, minInclusive: false, max: 2.3, maxInclusive: true },
        { score: 0, min: 2.3, minInclusive: false, max: 2.6, maxInclusive: true },
        { score: -1, min: 2.6, minInclusive: false, max: 2.8, maxInclusive: true },
        { score: -2, min: 2.8, minInclusive: false },
      ],
    },
    improvingMinMove: 0.05,
  },
  {
    id: "realYield",
    label: "Real yield",
    post: { name: "Real Rates Raj", initials: "RR", where: "Facebook", text: "Real yields above 2.5 and nothing works. Below 2 we party.", avatar: "zone-4" },
    bullIf: "under 2.0%",
    bearIf: "over 2.5%",
    why: "The true cost of money after inflation. High real yields squeeze everything.",
    watchFor: "Falling back under 2.5% would ease the squeeze.",
    weightBp: 1000,
    source: FRED("DFII10"),
    affectedBy: [],
    scoring: {
      kind: "bands",
      input: "value",
      bands: [
        { score: 2, max: 1.5, maxInclusive: false },
        { score: 1, min: 1.5, minInclusive: true, max: 2.0, maxInclusive: false },
        { score: 0, min: 2.0, minInclusive: true, max: 2.5, maxInclusive: true },
        { score: -1, min: 2.5, minInclusive: false, max: 3.0, maxInclusive: true },
        { score: -2, min: 3.0, minInclusive: false },
      ],
    },
    improvingMinMove: 0.05,
  },
  {
    id: "brent",
    label: "Brent oil",
    post: { name: "Oil Dad", initials: "OD", where: "X", text: "Oil back in the $80s is a gift to the consumer.", avatar: "zone-3" },
    bullIf: "under $90",
    bearIf: "over $105",
    why: "Oil feeds straight into inflation and into consumer wallets.",
    watchFor: "Breaking under $90 helps. A spike over $105 revives inflation fears.",
    weightBp: 1000,
    source: FRED("DCOILBRENTEU"),
    affectedBy: [],
    scoring: {
      kind: "bands",
      input: "value",
      bands: [
        { score: 2, max: 75, maxInclusive: false },
        { score: 1, min: 75, minInclusive: true, max: 90, maxInclusive: false },
        { score: 0, min: 90, minInclusive: true, max: 105, maxInclusive: true },
        { score: -1, min: 105, minInclusive: false, max: 120, maxInclusive: true },
        { score: -2, min: 120, minInclusive: false },
      ],
    },
    improvingMinMove: 1,
  },
  {
    id: "spy",
    label: "SPY higher lows",
    post: { name: "Chart Crayon", initials: "CR", where: "Facebook", text: "Higher lows. That is the whole post.", avatar: "improving" },
    bullIf: "holding higher lows, above the 50-week average",
    bearIf: "a lower low under the last swing low",
    why: "Price is the final vote. Higher lows mean buyers keep stepping in on dips.",
    watchFor: "A close under the last swing low breaks the pattern and turns this bearish.",
    weightBp: 1500,
    source: SPY_CHART,
    affectedBy: [],
    scoring: { kind: "human" },
    improvingMinMove: null,
  },
  {
    id: "aiTrade",
    label: "AI trade",
    post: { name: "GPU Maxi", initials: "GM", where: "X", text: "AI trade still has legs. Buy every dip.", avatar: "highlighter" },
    bullIf: "leaders beating SPY over 20 days, near highs",
    bearIf: "leaders lagging SPY, more than 15% off highs",
    why: "The AI trade carries the index. If it cracks, everything feels it.",
    watchFor: "Relative strength of NVDA, MSFT, AVGO and SMH against SPY.",
    weightBp: 1000,
    source: AI_TRADE_CHART,
    affectedBy: [],
    scoring: { kind: "human" },
    improvingMinMove: null,
  },
  {
    id: "hySpread",
    label: "HY credit spreads",
    post: { name: "Credit Card Carl", initials: "CC", where: "X", text: "Junk bonds are calm, so I’m calm. Credit always cracks first.", avatar: "manila" },
    bullIf: "tight and calm (under 4%)",
    bearIf: "blowing out (over 5%)",
    why: "When lenders get nervous about risky companies, stocks usually feel it next.",
    watchFor: "A fast widening from tight levels is the warning sign.",
    weightBp: 500,
    source: HY_SPREAD_CHART,
    affectedBy: [],
    scoring: { kind: "human" },
    improvingMinMove: null,
  },
  {
    id: "jobs",
    label: "Jobs",
    post: { name: "Labor Larry", initials: "LL", where: "Facebook", text: "Bad jobs number = good for stocks. Fed has to stop.", avatar: "zone-4" },
    bullIf: "soft but not collapsing",
    bearIf: "strong (Fed keeps hiking) or collapsing (recession)",
    why: "Two-sided: weak jobs push the Fed to pause, but too weak means a recession.",
    watchFor: "The 3-month average. Gentle cooling is the sweet spot.",
    weightBp: 0,
    source: FRED("PAYEMS"),
    affectedBy: [],
    // 3-month average payroll change, thousands per month
    scoring: { kind: "context", target: [100, 250] },
    improvingMinMove: 15,
  },
  {
    id: "fomc",
    label: "Fed decision",
    post: { name: "Dot Plot Diva", initials: "DD", where: "X", text: "Just watch the dots. The dots never lie.", avatar: "highlighter" },
    bullIf: "hold + fewer 2027 hikes",
    bearIf: "hike + hawkish dots",
    why: "The Fed’s own forecast for next year resets every other signal.",
    watchFor: "The 2027 dot plot and the press conference tone.",
    weightBp: 0,
    source: { name: "Fed calendar", url: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm" },
    affectedBy: [],
    scoring: { kind: "event", event: "fomc" },
    improvingMinMove: null,
  },
  {
    id: "cpiDate",
    label: "CPI release",
    post: { name: "Calendar Bro", initials: "CB", where: "Facebook", text: "CPI morning. Coffee at 8:29. Do not trade the first five minutes.", avatar: "paper" },
    bullIf: "a cooler print than expected",
    bearIf: "a hotter print than expected",
    why: "One number at 8:30am can flip the rates signals in seconds.",
    watchFor: "Headline and core, month over month.",
    weightBp: 0,
    source: { name: "FRED release dates", url: "https://fred.stlouisfed.org/releases/calendar" },
    affectedBy: [],
    scoring: { kind: "event", event: "cpi" },
    improvingMinMove: null,
  },
] satisfies SignalConfig[];

/** Days a human reading stays fresh before it renders stale (PRD §5). */
export const HUMAN_READING_TTL_DAYS = 7;
