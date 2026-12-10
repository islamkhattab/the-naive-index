/**
 * Pipeline tuning (spec 004, constitution principle 3): FRED series, plausible ranges, timeouts,
 * schedule slots, the freshness limit and the copy of every FRED-derived reading.
 * Owned by s4. The zod schema lives in scripts/readings/pipeline-config.ts.
 * Series and definitions follow PRD §5 and §7. Only these 8 FRED series are ever fetched.
 * Copy here is a proposed default; edit any string with no code change.
 */
import type { PipelineConfig } from "@/scripts/readings/pipeline-config";

export const pipeline = {
  fred: {
    baseUrl: "https://api.stlouisfed.org/fred",
    timeoutMs: 10_000,
    retries: 2,
    backoffMs: [1_000, 3_000],
    series: {
      DGS2: { lookbackDays: 60, range: [0, 20] },
      DFEDTARU: { lookbackDays: 60, range: [0, 20] },
      DGS10: { lookbackDays: 60, range: [0, 20] },
      T10YIE: { lookbackDays: 60, range: [-2, 10] },
      DFII10: { lookbackDays: 60, range: [-5, 10] },
      DCOILBRENTEU: { lookbackDays: 60, range: [5, 400] },
      CPIAUCSL: { lookbackDays: 760, range: [100, 1000] }, // seasonally adjusted, as PRD §5 says
      PAYEMS: { lookbackDays: 400, range: [100_000, 250_000] }, // thousands of persons
    },
    releases: { cpi: 10, jobs: 50, limit: 24, keepPastDays: 120, keepFutureDays: 400, staticWarnDays: 60 },
  },
  schedule: { slotsET: ["09:30", "11:30", "13:30", "15:30", "16:30"], windowMinutes: 45 },
  readings: {
    fedPath: {
      decimals: 1,
      // Edges match the fedPath bands in config/signals.config.ts (checked): 3.0 scores -1, so it is "far behind".
      labels: [
        { max: -2, label: "{value} hikes: cuts priced" },
        { max: 0.5, label: "{value} hikes: pause priced" },
        { max: 3, maxInclusive: false, label: "{value} hikes priced" },
        { label: "{value} hikes: Fed seen far behind" },
      ],
      note: "20 days ago: {display20d}",
    },
    cpi: { decimals: 1, display: "{value}%", note: "Next print {nextRelease}" },
    yield10: { decimals: 2, display: "{value}%", note: "20 days ago: {display20d}" },
    breakeven10: { decimals: 2, display: "{value}%", note: "20 days ago: {display20d}" },
    realYield: { decimals: 2, display: "{value}%", note: "20 days ago: {display20d}" },
    brent: { decimals: 2, display: "${value}", note: "20 days ago: {display20d}" },
    jobs: { decimals: 0, display: "{signed}k/mo · 3-mo avg", note: "Next report {nextRelease}" },
  },
  freshness: { maxTradingDays: 2 },
} satisfies PipelineConfig;
