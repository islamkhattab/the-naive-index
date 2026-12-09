/**
 * Satori then resvg render Gauge and the five poses (contracts/svg-art.md, for share cards in 005).
 * EVIDENCE=1 also writes the PNGs to factory/evidence/s2/poses/ (SC-004).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import { describe, expect, it } from "vitest";
import { Gauge } from "@/components/Gauge";
import { poses } from "@/components/mascot/poses";
import { colors } from "@/config/tokens";
import { zones } from "@/config/zones";

const font = readFileSync("node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf");

async function png(node: React.ReactElement, width: number, height: number): Promise<Buffer> {
  const svg = await satori(
    createElement("div", { style: { display: "flex", width, height, background: colors.paper } }, node),
    { width, height, fonts: [{ name: "Geist", data: font, weight: 400, style: "normal" }] },
  );
  return Buffer.from(new Resvg(svg).render().asPng());
}

function save(rel: string, data: Buffer) {
  if (process.env.EVIDENCE !== "1") return;
  mkdirSync("factory/evidence/s2/poses", { recursive: true });
  writeFileSync(`factory/evidence/s2/poses/${rel}`, data);
}

describe("Satori render", () => {
  it("renders the Gauge at index 45", async () => {
    const data = await png(createElement(Gauge, { index: 45, label: "Patience-o-Meter: 45 of 100", width: 600, height: 320 }), 600, 320);
    expect(data.length).toBeGreaterThan(1024);
    save("gauge-45.png", data);
  });
  zones.forEach((z, i) => {
    it(`renders the ${z.id} pose`, async () => {
      const data = await png(createElement(poses[z.id]), 400, 400);
      expect(data.length).toBeGreaterThan(1024);
      save(`pose-${i * 20 + 10}.png`, data);
    });
  });
});
