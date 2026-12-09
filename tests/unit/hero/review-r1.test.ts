/** Review round 1 findings: SF3, TA1, TA2, TA4, TA5, TD1. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeroSection } from "@/components/HeroSection";
import { Mascot } from "@/components/Mascot";
import { poses } from "@/components/mascot/poses";
import { site } from "@/config/site";
import { zones } from "@/config/zones";
import { ZoneId } from "@/lib/schema";
import { dec8, withEvents, withIndex } from "./fixtures";

const hero = (board = dec8()) => renderToStaticMarkup(createElement(HeroSection, { board }));

describe("SF3: zone and index must agree", () => {
  it("throws when the zone does not match the index", () => {
    expect(() => hero({ ...dec8(), index: 90 })).toThrow(/zone/i);
  });
  it("accepts a consistent board", () => {
    expect(() => hero(withIndex(dec8(), 90))).not.toThrow();
  });
});

describe("TA5: no tape, clean playbook line", () => {
  it("with no events", () => {
    const out = hero(withEvents(dec8(), []));
    expect(out).not.toContain('role="note"');
    expect(out).not.toContain(site.caution.suffix);
    expect(/Small steady buys only\.([^<]*)</.exec(out)![1]).toBe("");
  });
  it("with a tier-2 event only", () => {
    const out = hero(withEvents(dec8(), [{ id: "jobs", name: "Jobs report", at: "2026-12-09T13:30:00Z", tier: 2 }]));
    expect(out).not.toContain('role="note"');
    expect(/Small steady buys only\.([^<]*)</.exec(out)![1]).toBe(" Jobs report Dec 9, 8:30am.");
  });
});

describe("TA2: window edges", () => {
  it("excludes an event at 48h + 1s and one already past", () => {
    const board = withEvents(dec8(), [
      { id: "cpi", name: "CPI", at: "2026-12-10T19:00:01Z", tier: 1 },
      { id: "fomc", name: "Fed decision", at: "2026-12-08T18:00:00Z", tier: 1 },
    ]);
    expect(hero(board)).not.toContain('role="note"');
  });
});

describe("TA4: gauge ends", () => {
  it("rotates 0 and 180 degrees at index 0 and 100", () => {
    expect(hero(withIndex(dec8(), 0))).toContain("rotate(0 150 150)");
    expect(hero(withIndex(dec8(), 100))).toContain("rotate(180 150 150)");
  });
  it("puts BEAR before BULL", () => {
    const out = hero();
    expect(out.indexOf(`>${site.gauge.bear}<`)).toBeLessThan(out.indexOf(`>${site.gauge.bull}<`));
  });
});

describe("TA1: poses", () => {
  const art = zones.map((z) => [z.id, renderToStaticMarkup(createElement(poses[z.id]))] as const);
  it("are pairwise distinct", () => {
    expect(new Set(art.map(([, m]) => m)).size).toBe(zones.length);
  });
  it.each(art)("Mascot renders the %s art", (id, inner) => {
    expect(renderToStaticMarkup(createElement(Mascot, { zone: id }))).toContain(inner);
  });
});

describe("TD1: zones cover the ZoneId set", () => {
  it("exactly, contiguous from 0 to 100", () => {
    expect(zones.map((z) => z.id).sort()).toEqual([...ZoneId.options].sort());
    let next = 0;
    for (const z of [...zones].sort((a, b) => a.min - b.min)) {
      expect(z.min).toBe(next);
      expect(z.max).toBeGreaterThanOrEqual(z.min);
      next = z.max + 1;
    }
    expect(next).toBe(101);
  });
});
