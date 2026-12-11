/** Board fixtures for the share-card tests (spec 005 T004). Built from data/latest.json, never the clock. */
import raw from "@/data/latest.json";
import { signals as configs } from "@/config/signals.config";
import { Latest, type SignalConfig } from "@/lib/schema";

export const dec8: Latest = Latest.parse(raw);

function copy(board: Latest): Latest {
  return Latest.parse(JSON.parse(JSON.stringify(board)));
}

function patch(board: Latest, id: string, f: (s: Latest["signals"][number]) => void): Latest {
  const b = copy(board);
  const s = b.signals.find((x) => x.id === id);
  if (!s) throw new Error(`no signal ${id}`);
  f(s);
  return b;
}

export const noFlip: Latest = { ...copy(dec8), lastFlip: null };
export const humanFeatured: Latest = {
  ...copy(dec8),
  lastFlip: { signalId: "spy", from: "improving", to: "bullish", at: "2026-12-04" },
};
export const staleBoard: Latest = patch(dec8, "yield10", (s) => {
  s.stale = true;
});
export const allUnread: Latest = (() => {
  const b = copy(dec8);
  for (const s of b.signals) {
    if (s.kind !== "event") {
      s.score = null;
      s.asOf = null;
    }
  }
  return b;
})();
/** No flip; yield10 (context, weight 0) and cpi (weight 1500) tie at |score| 2. */
export const tieBoard: Latest = (() => {
  const b = copy(noFlip);
  for (const s of b.signals) if (s.kind === "scored") s.score = 0;
  b.signals.find((s) => s.id === "yield10")!.score = -2;
  b.signals.find((s) => s.id === "cpi")!.score = 2;
  return b;
})();

/** Config with label, post name and post text at 2x their max lengths. */
export function longConfigs(max: { postText: number; postName: number; label: number }): SignalConfig[] {
  return configs.map((c) => ({
    ...c,
    label: "L".repeat(max.label * 2),
    post: { ...c.post, name: "N".repeat(max.postName * 2), text: "T".repeat(max.postText * 2) },
  }));
}
export const longLabels: Latest = patch(dec8, "spy", (s) => {
  s.display = "D".repeat(120);
});
export { configs };
