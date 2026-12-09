import { describe, expect, it } from "vitest";
import events from "@/config/events.2026-2027.json";
import holidays from "@/config/holidays.json";
import overrides from "@/config/overrides.json";
import { scoring } from "@/config/scoring";
import readings from "@/data/fixtures/dec8/readings.json";
import human from "@/data/fixtures/dec8/human.json";
import history from "@/data/fixtures/dec8/history.json";
import fixtureOverrides from "@/data/fixtures/dec8/overrides.json";
import {
  BoardInput,
  EventsConfig,
  History,
  HolidaysConfig,
  HumanReadings,
  OverridesConfig,
  ScoringConfig,
} from "@/lib/schema";

describe("config files parse with their schemas", () => {
  it("events: FOMC dates are sorted and fall on weekdays", () => {
    const parsed = EventsConfig.parse(events);
    expect([...parsed.fomc].sort()).toEqual(parsed.fomc);
    for (const at of parsed.fomc) {
      const day = new Date(at).getUTCDay();
      expect(day, at).toBeGreaterThan(0);
      expect(day, at).toBeLessThan(6);
    }
    expect(parsed.fomc.some((d) => d.startsWith("2027-"))).toBe(true);
  });

  it("holidays: valid and not expiring before 2027-01-31", () => {
    const parsed = HolidaysConfig.parse(holidays);
    expect(parsed.expires >= "2027-01-31").toBe(true);
  });

  it("overrides and scoring parse", () => {
    OverridesConfig.parse(overrides);
    ScoringConfig.parse(scoring);
  });
});

describe("Dec 8 fixture files parse with their schemas", () => {
  it("readings + human form a BoardInput", () => {
    HumanReadings.parse(human);
    BoardInput.parse({ ...readings, human });
  });

  it("history and overrides parse", () => {
    History.parse(history);
    OverridesConfig.parse(fixtureOverrides);
  });
});
