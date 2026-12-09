/** Shared helpers for the s2 unit tests (not a test file). Variant boards built from the Dec 8 fixture. */
import raw from "@/data/latest.json";
import { zones } from "@/config/zones";
import { zoneForIndex } from "@/lib/hero";
import { Latest } from "@/lib/schema";
import type { BoardEvent } from "@/lib/schema";

export function dec8(): Latest {
  return Latest.parse(structuredClone(raw));
}

export function withIndex(board: Latest, index: number): Latest {
  return { ...board, index, zone: zoneForIndex(index, zones).id };
}

export function withEvents(board: Latest, events: BoardEvent[]): Latest {
  return { ...board, events };
}

export function withVerdict(board: Latest, patch: Partial<Latest["verdict"]>): Latest {
  return { ...board, verdict: { ...board.verdict, ...patch } };
}
