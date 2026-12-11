/** Server-render checks for the s2 sections. Copy must come from config (SC-005). */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CautionTape } from "@/components/CautionTape";
import { Footer } from "@/components/Footer";
import { HeroSection } from "@/components/HeroSection";
import { OutroSection } from "@/components/OutroSection";
import { Outro } from "@/components/Outro";
import { Zones } from "@/components/Zones";
import { site } from "@/config/site";
import { zones } from "@/config/zones";
import { dec8, withEvents, withIndex, withVerdict } from "./fixtures";

const hero = (board = dec8()) => renderToStaticMarkup(createElement(HeroSection, { board }));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const text = (html: string) => html.replace(/<[^>]+>/g, "\u0001").replace(/\u0001+/g, "\u0001");

describe("HeroSection, US1", () => {
  const html = hero();
  it("renders the Dec 8 values", () => {
    expect(html).toContain('aria-label="Patience-o-Meter: 46 of 100, 47 Tabs Open"');
    expect(html).toContain(">46<");
    expect(html).toContain(">47 Tabs Open<");
    expect(html).toContain("Small steady buys only. Fed decision Dec 9.");
    expect(html).toContain("Q1 2027 VERDICT · DEC 8");
    expect(html).toContain("Leaning bull-moderate, not confirmed");
    expect(html).toContain(esc(site.verdictReason.replace("; {flips}.", "")));
    for (const word of ["BULLISH", "IMPROVING", "PENDING", "BEARISH"]) expect(html).toContain(`>${word}<`);
    expect(html).toContain(">NEUTRAL<"); // v2: the context-only 10-yr is the one neutral signal
    expect(html).toContain(site.mascotCaption);
    expect(html).toContain(site.meterName);
  });
  it("shows the counts 2/3/2/2 and one neutral", () => {
    const counts = [...html.matchAll(/data-stamp="(\w+)"[^>]*>[^<]*<\/span><span[^>]*>(\d+)</g)].map((m) => `${m[1]}:${m[2]}`);
    expect(counts).toEqual(["bullish:2", "improving:3", "pending:2", "bearish:2", "neutral:1"]);
  });
  it("shows the neutral count only when above zero", () => {
    const board = dec8();
    const none = hero({ ...board, verdict: { ...board.verdict, counts: { ...board.verdict.counts, neutral: 0 } } });
    expect(none).not.toContain(">NEUTRAL<");
    expect(hero(board)).toContain(">NEUTRAL<");
  });
  it.each([0, 19, 20, 39, 40, 59, 60, 79, 80, 100])("index %i selects its zone and pose", (i) => {
    const board = withIndex(dec8(), i);
    const zone = zones.find((z) => i >= z.min && i <= z.max)!;
    const out = hero(board);
    expect(out).toContain(`data-pose="${zone.id}"`);
    expect(out).toContain(`>${esc(zone.name)}<`);
    expect(out).toContain(`of 100, ${esc(zone.name)}"`);
  });
  it("renders exactly one pose svg and one gauge svg", () => {
    expect(html.match(/<svg/g)).toHaveLength(2);
    expect(html.match(/aria-hidden="true"[^>]*>(<rect|<g)/g)?.length).toBeGreaterThanOrEqual(1);
  });
  it("never truncates a long verdict label", () => {
    const label = "x".repeat(200);
    const out = hero(withVerdict(dec8(), { label }));
    expect(out).toContain(label);
    expect(out).not.toMatch(/truncate|line-clamp/);
  });
  it("takes every copy string from config", () => {
    for (const s of [site.gauge.bear, site.gauge.bull, site.mascotCaption, site.meterName]) {
      expect(text(html)).toContain(esc(s).slice(0, 15));
    }
  });
});

describe("CautionTape, US2", () => {
  const tape = (board = dec8()) => renderToStaticMarkup(createElement(CautionTape, { events: board.events, asOf: board.asOf }));
  it("shows the exact text for Dec 8", () => {
    const out = tape();
    expect(out.match(/role="note"/g)).toHaveLength(1);
    expect(out).toContain("Fed decision Dec 9 · CPI Dec 10, 8:30am · Do not trade the headline");
    expect(out).toContain('aria-hidden="true"');
  });
  it("is absent when no event is inside 48h", () => {
    const board = dec8();
    const far = withEvents(board, [{ id: "fomc", name: "Fed decision", at: "2026-12-11T19:00:00Z", tier: 1 }]);
    expect(hero(far)).not.toContain('role="note"');
  });
  it("ignores tier-2 events", () => {
    const board = withEvents(dec8(), [{ id: "jobs", name: "Jobs report", at: "2026-12-09T13:30:00Z", tier: 2 }]);
    expect(tape(board)).toBe("");
  });
  it("includes an event exactly 48h away", () => {
    const board = withEvents(dec8(), [{ id: "cpi", name: "CPI", at: "2026-12-10T19:00:00Z", tier: 1 }]);
    expect(tape(board)).toContain("CPI Dec 10, 2:00pm");
  });
  it("does not move", () => {
    const out = tape();
    expect(out).not.toMatch(/marquee|animate-/);
  });
});

describe("Outro, Zones and Footer, US3", () => {
  const board = dec8();
  it("renders the intro, steps and notes", () => {
    const out = hero();
    expect(out).toContain(esc(site.intro));
    expect(out).toContain(esc(site.introShort));
    let at = 0;
    for (const step of site.steps) {
      const i = out.indexOf(`>${step}<`, at);
      expect(i).toBeGreaterThan(-1);
      at = i;
    }
    for (const note of site.stepNotes) expect(out).toContain(esc(note));
  });
  it("renders how the needle moves and the zones card", () => {
    const out = hero();
    expect(renderToStaticMarkup(createElement(OutroSection, { board }))).not.toContain(site.howItMoves.heading);
    expect(out.indexOf("zones-title")).toBeLessThan(out.indexOf('role="note"'));
    expect(out).toContain(site.howItMoves.heading);
    for (const l of site.howItMoves.lines) expect(out).toContain(esc(l));
    for (const z of zones) expect(out).toContain(esc(`${z.min}–${z.max} ${z.name} · ${z.playbook}`));
  });
  it("marks only the current zone", () => {
    const out = renderToStaticMarkup(createElement(Zones, { current: board.zone }));
    expect(out.match(/aria-current="true"/g)).toHaveLength(1);
    expect(out.match(new RegExp(site.zonesCard.current, "g"))).toHaveLength(1);
  });
  it("renders the owner's photo with alt text, or the decorative placeholder when there is none", () => {
    const out = renderToStaticMarkup(createElement(Outro));
    if (site.outro.photo) {
      expect(out).toContain("<img");
      expect(out).toContain(`alt="${esc(site.outro.photoAlt)}"`);
      expect(out).toContain(site.outro.photo);
    } else {
      expect(out).not.toContain("<img");
      expect(out).toContain('aria-hidden="true"');
    }
    expect(out).toContain(site.outro.photoCaption);
    expect(out).toContain(esc(site.outro.signoff));
  });
  it("renders a sticker only for a non-null link, safely", () => {
    const out = renderToStaticMarkup(createElement(Outro));
    const n = Object.values(site.links).filter(Boolean).length;
    expect(out.match(/target="_blank"/g)?.length ?? 0).toBe(n);
    if (n) expect(out).toContain('rel="noopener noreferrer"');
  });
  it("has no monetization copy", () => {
    const out = text(hero() + renderToStaticMarkup(createElement(OutroSection, { board })) + renderToStaticMarkup(createElement(Footer)));
    expect(out).not.toMatch(/\b(tip jar|donat|coffee|affiliate|sponsor)/i);
  });
  it("renders the footer disclaimer, sources and FRED notice link", () => {
    const out = renderToStaticMarkup(createElement(Footer));
    expect(out).toContain(site.disclaimer);
    expect(out).toContain(esc(site.sources));
    expect(out).toContain(`href="${site.fredUrl}"`);
    expect(out).toContain(site.fredNotice.replace("®", "®"));
  });
});
