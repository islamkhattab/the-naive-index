import { describe, expect, it } from "vitest";
import raw from "@/data/latest.json";
import { signals as configs } from "@/config/signals.config";
import { scoring } from "@/config/scoring";
import { site } from "@/config/site";
import { Latest, type BoardSignal, type SignalConfig } from "@/lib/schema";
import { checklistModel } from "@/components/checklist-model";

const board = Latest.parse(raw);
const ctx = { copy: site.ledger, evidenceCopy: site.evidence, staleTradingDays: scoring.staleTradingDays };
const IDS = ["fedPath", "cpi", "spy", "yield10", "breakeven10", "realYield", "brent", "aiTrade", "hySpread", "jobs"];

function withSignal(id: string, patch: Partial<BoardSignal>): typeof board {
  return { ...board, signals: board.signals.map((s) => (s.id === id ? ({ ...s, ...patch } as BoardSignal) : s)) };
}
function withConfig(id: string, patch: Record<string, unknown>): SignalConfig[] {
  return configs.map((c) => (c.id === id ? ({ ...c, ...patch } as SignalConfig) : c));
}

describe("checklistModel rows (US2-1)", () => {
  const m = checklistModel(board, configs, ctx);
  it("has 10 rows in weight order, no event tiles", () => {
    expect(m.rows.map((r) => r.id)).toEqual(IDS);
  });
  it("carries label, summary, weight, value, as-of, source and status", () => {
    const r = m.rows.find((x) => x.id === "yield10")!;
    expect(r.label).toBe("10Y yield");
    expect(r.summary).toBe(configs.find((c) => c.id === "yield10")!.summary);
    expect(r.weightLabel).toBe("10%");
    expect(r.valueLabel).toBe("5.03%");
    expect(r.asOfLabel).toBe("as of Dec 7");
    expect(r.sourceUrl).toBe("https://fred.stlouisfed.org/series/DGS10");
    expect(r.sourceName).toBe(board.signals.find((s) => s.id === "yield10")!.source.name);
    expect(r.status).toBe("bearish");
    expect(r.unread).toBe(false);
    expect(r.stale).toBe(false);
  });
  it("shows weights 15% to 5% and context only for jobs", () => {
    expect(m.rows.map((r) => r.weightLabel)).toEqual([
      "15%", "15%", "15%", "10%", "10%", "10%", "10%", "10%", "5%", site.ledger.contextOnly,
    ]);
  });
});

describe("checklistModel total (US2-2)", () => {
  it("is 100% and shows no never-read note on the Dec 8 board", () => {
    const m = checklistModel(board, configs, ctx);
    expect(m.totalLabel).toBe("100%");
    expect(m.showNeverReadNote).toBe(false);
  });
  it("throws naming the sum when a weight drifts", () => {
    expect(() => checklistModel(board, withConfig("cpi", { weightBp: 1400 }), ctx)).toThrow(/9900/);
  });
  it("throws naming the id when a config is missing from the board", () => {
    const short = { ...board, signals: board.signals.filter((s) => s.id !== "brent") };
    expect(() => checklistModel(short, configs, ctx)).toThrow(/brent/);
  });
});

describe("checklistModel stale and never-read (US2-3, edge)", () => {
  it("marks a stale row", () => {
    const r = checklistModel(withSignal("cpi", { stale: true }), configs, ctx).rows.find((x) => x.id === "cpi")!;
    expect(r.stale).toBe(true);
    expect(r.unread).toBe(false);
  });
  it("handles a never-read signal", () => {
    const src = board.signals.find((s) => s.id === "spy")!.source;
    const m = checklistModel(
      withSignal("spy", { asOf: null, status: "neutral", stale: true, source: { ...src, url: null, readAt: null, expiresAt: null } as BoardSignal["source"] }),
      configs,
      ctx,
    );
    const r = m.rows.find((x) => x.id === "spy")!;
    expect(r.unread).toBe(true);
    expect(r.stale).toBe(false);
    expect(r.valueLabel).toBe(site.evidence.notReadYet);
    expect(r.asOfLabel).toBeNull();
    expect(r.sourceUrl).toBeNull();
    expect(r.weightLabel).toBe("15%");
    expect(m.showNeverReadNote).toBe(true);
  });
});

describe("checklistModel math lines (US3-1)", () => {
  it("has four lines in config order with the stale window filled in", () => {
    const m = checklistModel(board, configs, ctx);
    expect(m.mathLines).toHaveLength(4);
    expect(m.mathLines.slice(0, 3)).toEqual(site.ledger.mathLines.slice(0, 3));
    expect(m.mathLines[3]).toContain(String(scoring.staleTradingDays));
    expect(m.mathLines[3]).not.toContain("{days}");
  });
  it("follows a changed window", () => {
    expect(checklistModel(board, configs, { ...ctx, staleTradingDays: 7 }).mathLines[3]).toContain("7");
  });
});

describe("checklistModel guards", () => {
  it("throws when a summary is missing", () => {
    expect(() => checklistModel(board, withConfig("cpi", { summary: undefined }), ctx)).toThrow(/cpi/);
  });
  it("throws when a summary is 81 characters", () => {
    expect(() => checklistModel(board, withConfig("cpi", { summary: "x".repeat(81) }), ctx)).toThrow(/cpi/);
  });
  it("throws when there are not exactly 4 math lines", () => {
    const bad = { ...ctx, copy: { ...site.ledger, mathLines: site.ledger.mathLines.slice(0, 3) as unknown as typeof site.ledger.mathLines } };
    expect(() => checklistModel(board, configs, bad)).toThrow(/math/i);
  });
});

describe("checklistModel guards (review round 1)", () => {
  const src = () => board.signals.find((s) => s.id === "spy")!.source;
  it("SF1: throws when a signal was read but has no source url", () => {
    const b = withSignal("spy", { source: { ...src(), url: null } as BoardSignal["source"] });
    expect(() => checklistModel(b, configs, ctx)).toThrow(/spy.*source/i);
  });
  it("SF2: throws a distinct error when board kind and config kind disagree", () => {
    const cfg = withConfig("jobs", { scoring: configs.find((c) => c.id === "cpi")!.scoring });
    expect(() => checklistModel(board, cfg, ctx)).toThrow(/jobs.*kind/i);
  });
  it("TD2: uses the shared config check, so a context tile with weight is rejected", () => {
    expect(() => checklistModel(board, withConfig("jobs", { weightBp: 100 }), ctx)).toThrow(/jobs|weight/i);
  });
  it("SF4: a whitespace-only summary is rejected", () => {
    expect(() => checklistModel(board, withConfig("cpi", { summary: "   " }), ctx)).toThrow(/cpi/);
  });
  it("TD3: an unread row has no as-of label and is never stale", () => {
    const s = src();
    const b = withSignal("spy", { asOf: null, status: "neutral", stale: true, source: { ...s, url: null, readAt: null, expiresAt: null } as BoardSignal["source"] });
    const r = checklistModel(b, configs, ctx).rows.find((x) => x.id === "spy")!;
    expect(r.unread).toBe(true);
    expect(r.asOfLabel).toBeNull();
    expect(r.stale).toBe(false);
  });
});

describe("checklistModel score column and sum line (s8)", () => {
  const unreadVariant = () => {
    let b = board;
    for (const id of ["spy", "aiTrade"]) {
      const src = b.signals.find((s) => s.id === id)!.source;
      b = {
        ...b,
        signals: b.signals.map((s) =>
          s.id === id
            ? ({ ...s, asOf: null, score: null, status: "neutral", source: { ...src, url: null, readAt: null, expiresAt: null } } as BoardSignal)
            : s,
        ),
      };
    }
    return b;
  };
  it("shows each score signed with a real minus, and a dash for context", () => {
    const m = checklistModel(board, configs, ctx);
    const by = Object.fromEntries(m.rows.map((r) => [r.id, r]));
    expect(by.spy.scoreLabel).toBe("+1");
    expect(by.cpi.scoreLabel).toBe("\u22121");
    expect(by.brent.scoreLabel).toBe("0");
    expect(by.jobs.scoreLabel).toBe(site.ledger.scoreNone);
    expect(by.jobs.scoreSrLabel).toBe(site.ledger.scoreContextLabel);
  });
  it("shows a dash and an accessible label for a never-read row", () => {
    const r = checklistModel(unreadVariant(), configs, ctx).rows.find((x) => x.id === "spy")!;
    expect(r.scoreLabel).toBe(site.ledger.scoreNone);
    expect(r.scoreSrLabel).toBe(site.ledger.scoreUnreadLabel);
  });
  it("the Dec 8 sum line ends at board.index (45)", () => {
    const m = checklistModel(board, configs, ctx);
    expect(board.index).toBe(45);
    expect(m.sumLine).toBe("\u03a3 score \u00d7 weight \u00f7 \u03a3 weight = \u22120.20 \u2192 (\u22120.20 + 2) \u00f7 4 \u00d7 100 = 45");
    expect(m.sumLine.endsWith(` = ${board.index}`)).toBe(true);
  });
  it("with unread signals the denominator is the scored weights and the line still lands on the index", () => {
    const b = unreadVariant();
    const m = checklistModel(b, configs, ctx);
    // hand check: sum score*w = -25, scored weights = 75 -> -0.33 -> (1.6667/4)*100 = 41.67 -> 42
    expect(m.sumLine).toContain("\u22120.33");
    expect(m.sumLine.endsWith(" = 42")).toBe(true);
  });
  it("a positive average has no sign and a zero average never reads minus zero", () => {
    const up = checklistModel(withSignal("cpi", { score: 2 } as Partial<BoardSignal>), configs, ctx);
    expect(up.sumLine).toContain("= 0.25 \u2192 (0.25 + 2)");
    const flat = checklistModel(withSignal("brent", { score: 2 } as Partial<BoardSignal>), configs, ctx);
    expect(flat.sumLine).toContain("= 0.00 \u2192 (0.00 + 2)");
  });
});
