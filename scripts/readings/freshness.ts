/**
 * Stale-board guard (spec 004 edge case "Old board shipped as live", research R10).
 * `refresh.yml` runs this before a production deploy. `npm run build` never does, so the committed Dec 8
 * fixture keeps building for development and e2e. Limit: `pipeline.freshness.maxTradingDays`.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import holidays from "@/config/holidays.json";
import { pipeline } from "@/config/pipeline";
import { nyDate, tradingDaysBetween } from "@/lib/calendar";
import { Latest } from "@/lib/schema";

/** Trading days from the board's New York date to now's. A weekend or holiday adds none. */
export function ageInTradingDays(boardAsOf: string, now: string, closed: readonly string[]): number {
  return tradingDaysBetween(nyDate(boardAsOf), nyDate(now), closed);
}

export function checkFresh(opts: { dataDir: string; now: string }): { ok: boolean; ageTradingDays: number } {
  const path = join(opts.dataDir, "latest.json");
  if (!existsSync(path)) throw new Error(`${path} does not exist; nothing to prove fresh`);
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`latest.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  const board = Latest.parse(json);
  const ageTradingDays = ageInTradingDays(board.asOf, opts.now, holidays.closed);
  return { ok: ageTradingDays <= pipeline.freshness.maxTradingDays, ageTradingDays };
}
