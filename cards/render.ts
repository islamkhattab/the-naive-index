/**
 * Pure render API for the three share cards (contracts/render-cards-cli.md).
 * satori turns the card JSX into SVG; resvg rasterises it. Fonts are the vendored TTFs only; a glyph with
 * no font fails the render instead of shipping a tofu box (research R3). No network, no clock.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { Resvg } from "@resvg/resvg-js";
import satori, { type Font as SatoriFont } from "satori";
import { AgeWellCard } from "@/cards/AgeWellCard";
import { OgCard } from "@/cards/OgCard";
import { ReceiptCard } from "@/cards/ReceiptCard";
import { ageWellModel, ogModel, receiptModel, type CardId } from "@/cards/model";
import { cards } from "@/config/cards";
import { signals } from "@/config/signals.config";
import type { Latest, SignalConfig } from "@/lib/schema";

export type { SatoriFont };

export type RenderedCard = { id: CardId; file: string; width: number; height: number; png: Buffer };

const FONT_FILES: { file: string; name: string; weight: 400 | 600 | 700 }[] = [
  { file: "Anton-Regular.ttf", name: "Anton", weight: 400 },
  { file: "PermanentMarker-Regular.ttf", name: "Permanent Marker", weight: 400 },
  { file: "SpaceMono-Regular.ttf", name: "Space Mono", weight: 400 },
  { file: "SpaceMono-Bold.ttf", name: "Space Mono", weight: 700 },
  { file: "Inter-Regular.ttf", name: "Inter", weight: 400 },
  { file: "Inter-SemiBold.ttf", name: "Inter", weight: 600 },
];

export function loadFonts(dir: string = path.join(process.cwd(), "assets", "fonts")): SatoriFont[] {
  return FONT_FILES.map((f) => ({
    name: f.name,
    data: readFileSync(path.join(dir, f.file)),
    weight: f.weight,
    style: "normal" as const,
  }));
}

async function toPng(element: React.ReactElement, width: number, height: number, fonts: SatoriFont[]): Promise<Buffer> {
  const svg = await satori(element, {
    width,
    height,
    fonts,
    loadAdditionalAsset: (_code: string, segment: string) => {
      throw new Error(`Missing glyph for "${segment}"`);
    },
  });
  const resvg = new Resvg(svg, { fitTo: { mode: "original" }, font: { loadSystemFonts: false } });
  return Buffer.from(resvg.render().asPng());
}

export async function renderCards(
  board: Latest,
  fonts: SatoriFont[],
  configs: readonly SignalConfig[] = signals,
): Promise<RenderedCard[]> {
  const elements: Record<CardId, React.ReactElement> = {
    og: createElement(OgCard, { m: ogModel(board, configs) }),
    "age-well": createElement(AgeWellCard, { m: ageWellModel(board, configs) }),
    receipt: createElement(ReceiptCard, { m: receiptModel(board, configs) }),
  };
  const out: RenderedCard[] = [];
  for (const spec of cards.specs) {
    const png = await toPng(elements[spec.id], spec.width, spec.height, fonts);
    out.push({ id: spec.id, file: spec.file, width: spec.width, height: spec.height, png });
  }
  return out;
}

/** Render any element with the same pipeline (used by the missing-glyph test). */
export const renderElement = toPng;
