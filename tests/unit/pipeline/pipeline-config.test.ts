import { describe, expect, it } from "vitest";
import { pipeline } from "@/config/pipeline";
import { signals } from "@/config/signals.config";
import { PipelineConfig, checkPipelineConfig } from "@/scripts/readings/pipeline-config";

const clone = () => structuredClone(pipeline) as PipelineConfig;

describe("config/pipeline.ts", () => {
  it("parses and has no problems against the signals config", () => {
    expect(() => PipelineConfig.parse(pipeline)).not.toThrow();
    expect(checkPipelineConfig(pipeline, signals)).toEqual([]);
  });

  it("has a readings entry for every FRED signal", () => {
    const cfg = clone();
    delete (cfg.readings as Record<string, unknown>).brent;
    expect(checkPipelineConfig(cfg, signals).join("\n")).toMatch(/brent/);
  });

  it("allows only the 8 permitted series", () => {
    const cfg = clone();
    (cfg.fred.series as Record<string, unknown>).SP500 = { lookbackDays: 10, range: [1, 2] };
    expect(checkPipelineConfig(cfg, signals).join("\n")).toMatch(/SP500/);
  });

  it("rejects an unordered range", () => {
    const cfg = clone();
    cfg.fred.series.DGS10.range = [5, 5];
    expect(checkPipelineConfig(cfg, signals).join("\n")).toMatch(/DGS10.*range/);
  });

  it("rejects unsorted slots", () => {
    const cfg = clone();
    cfg.schedule.slotsET = ["11:30", "09:30"];
    expect(checkPipelineConfig(cfg, signals).join("\n")).toMatch(/slotsET/);
  });

  it("rejects label maxima that do not ascend", () => {
    const cfg = clone();
    cfg.readings.fedPath.labels = [{ max: 3, label: "a" }, { max: 1, label: "b" }, { label: "c" }];
    expect(checkPipelineConfig(cfg, signals).join("\n")).toMatch(/labels/);
  });

  it("rejects a label edge that is not a fedPath band edge with the same inclusivity", () => {
    const cfg = clone();
    cfg.readings.fedPath.labels = [{ max: -2, label: "a" }, { max: 0.5, label: "b" }, { max: 3, label: "c" }, { label: "d" }];
    expect(checkPipelineConfig(cfg, signals).join("\n")).toMatch(/labels\[2\].*band/);
    cfg.readings.fedPath.labels = [{ max: -1, label: "a" }, { label: "d" }];
    expect(checkPipelineConfig(cfg, signals).join("\n")).toMatch(/labels\[0\].*band/);
  });

  it("rejects a template token that is not allowed", () => {
    const cfg = clone();
    cfg.readings.cpi.note = "Print {secret}";
    expect(checkPipelineConfig(cfg, signals).join("\n")).toMatch(/\{secret\}/);
  });

  it("rejects a malformed config", () => {
    expect(() => PipelineConfig.parse({ ...pipeline, freshness: { maxTradingDays: 0 } })).toThrow();
  });
});
