/**
 * Schema and checks for config/pipeline.ts (spec 004 contracts/pipeline-config.md).
 * Local to s4: it is not a hub contract.
 */
import { z } from "zod";
import type { SignalConfig } from "@/lib/schema";

/** The only FRED series the pipeline may fetch (constitution: Technology & Constraints). */
export const PERMITTED_SERIES = [
  "DGS2",
  "DFEDTARU",
  "DGS10",
  "T10YIE",
  "DFII10",
  "DCOILBRENTEU",
  "CPIAUCSL",
  "PAYEMS",
] as const;

export const TEMPLATE_TOKENS = ["display20d", "nextRelease", "value", "signed"] as const;

const Series = z.object({ lookbackDays: z.number().int().positive(), range: z.tuple([z.number(), z.number()]) }).strict();
const Template = z.object({ decimals: z.number().int().min(0).max(4), display: z.string(), note: z.string() }).strict();

export const PipelineConfig = z
  .object({
    fred: z
      .object({
        baseUrl: z.url({ protocol: /^https$/ }),
        timeoutMs: z.number().int().positive(),
        retries: z.number().int().min(0).max(5),
        backoffMs: z.array(z.number().int().min(0)),
        series: z.record(z.string(), Series),
        releases: z
          .object({
            cpi: z.number().int(),
            jobs: z.number().int(),
            limit: z.number().int().positive(),
            keepPastDays: z.number().int().min(0),
            keepFutureDays: z.number().int().min(0),
            staticWarnDays: z.number().int().min(0),
          })
          .strict(),
      })
      .strict(),
    schedule: z
      .object({ slotsET: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).min(1), windowMinutes: z.number().int().positive() })
      .strict(),
    readings: z
      .object({
        fedPath: z
          .object({
            decimals: z.number().int().min(0).max(4),
            labels: z.array(z.object({ max: z.number().optional(), maxInclusive: z.boolean().optional(), label: z.string() }).strict()).min(1),
            note: z.string(),
          })
          .strict(),
        cpi: Template,
        yield10: Template,
        breakeven10: Template,
        realYield: Template,
        brent: Template,
        jobs: Template,
      })
      .strict(),
    freshness: z.object({ maxTradingDays: z.number().int().positive() }).strict(),
  })
  .strict();
export type PipelineConfig = z.infer<typeof PipelineConfig>;

const FRED_SCORING_KINDS = new Set(["bands", "rules", "context"]);

function templates(cfg: PipelineConfig): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [id, r] of Object.entries(cfg.readings)) {
    if ("display" in r) out.push([`readings.${id}.display`, r.display]);
    out.push([`readings.${id}.note`, r.note]);
    if ("labels" in r) r.labels.forEach((l, i) => out.push([`readings.${id}.labels[${i}]`, l.label]));
  }
  return out;
}

/** Each fedPath label edge must be an upper edge of a fedPath band, with the same inclusivity (labels default inclusive). */
function labelEdgeProblems(cfg: PipelineConfig, signals: readonly SignalConfig[]): string[] {
  const fed = signals.find((s) => s.id === "fedPath");
  if (!fed || fed.scoring.kind !== "bands") return [];
  const edges = fed.scoring.bands.filter((b) => b.max !== undefined).map((b) => ({ max: b.max, inclusive: b.maxInclusive ?? false }));
  return cfg.readings.fedPath.labels.flatMap((l, i) => {
    if (l.max === undefined) return [];
    const inclusive = l.maxInclusive ?? true;
    return edges.some((e) => e.max === l.max && e.inclusive === inclusive)
      ? []
      : [`readings.fedPath.labels[${i}] edge ${inclusive ? "<=" : "<"} ${l.max} is not a fedPath band edge`];
  });
}

/** Human-readable problems with the config; empty when it is sound. Pure. */
export function checkPipelineConfig(cfg: PipelineConfig, signals: readonly SignalConfig[]): string[] {
  const problems: string[] = [];
  const readings = cfg.readings as Record<string, unknown>;
  for (const s of signals) {
    if (FRED_SCORING_KINDS.has(s.scoring.kind) && s.source.name.startsWith("FRED") && !(s.id in readings)) {
      problems.push(`readings.${s.id} is missing: every FRED signal needs display and note copy`);
    }
  }
  for (const [id, series] of Object.entries(cfg.fred.series)) {
    if (!(PERMITTED_SERIES as readonly string[]).includes(id)) problems.push(`fred.series.${id} is not a permitted series`);
    if (series.range[0] >= series.range[1]) problems.push(`fred.series.${id}.range must be ascending`);
  }
  for (const id of PERMITTED_SERIES) if (!(id in cfg.fred.series)) problems.push(`fred.series.${id} is missing`);
  const slots = cfg.schedule.slotsET;
  if (slots.some((s, i) => i > 0 && s <= slots[i - 1])) problems.push("schedule.slotsET must be sorted ascending");
  const maxima = cfg.readings.fedPath.labels.map((l) => l.max);
  const last = maxima.length - 1;
  const ascending = maxima.every((m, i) => (i === last ? m === undefined : m !== undefined && (i === 0 || m > (maxima[i - 1] as number))));
  if (!ascending) problems.push("readings.fedPath.labels maxima must ascend, and only the last label has no max");
  problems.push(...labelEdgeProblems(cfg, signals));
  const allowed = new Set<string>(TEMPLATE_TOKENS);
  for (const [where, text] of templates(cfg)) {
    for (const [, token] of text.matchAll(/\{([^}]*)\}/g)) {
      if (!allowed.has(token)) problems.push(`${where} uses the unknown token {${token}}`);
    }
  }
  return problems;
}
