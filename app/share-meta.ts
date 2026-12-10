/** Slot owned by 005 (share cards): OG and Twitter tags are merged into the layout metadata (research R4). */
import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { board } from "@/app/board";
import { cardSpecs } from "@/cards/model";
import { cards } from "@/config/cards";
import { site } from "@/config/site";
import type { Latest } from "@/lib/schema";

export function shareMetadataFor(b: Latest): Metadata {
  const og = cardSpecs(b)[0];
  // Absolute URL on purpose: metadataBase is ignored for it, so the ?v= cache-buster stays verbatim.
  const url = `${site.url}${og.href}`;
  const title = site.name;
  const description = site.metaDescription;
  return {
    openGraph: {
      type: "website",
      url: site.url,
      siteName: site.name,
      title,
      description,
      images: [{ url, width: og.width, height: og.height, alt: og.alt, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url, alt: og.alt }],
    },
  };
}

/** Build-time only: the static export must not ship an og:image that 404s. Reads the filesystem, so never call it at request time. */
export function assertCardsBuilt(dir: string = path.join(process.cwd(), "public", cards.dir)): void {
  const missing = cards.specs.map((s) => s.file).filter((f) => !existsSync(path.join(dir, f)));
  if (missing.length > 0) {
    throw new Error(`share cards missing from ${dir}: ${missing.join(", ")}. Run \`npm run cards\` before \`npm run build\`.`);
  }
}

if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) assertCardsBuilt();

export const shareMetadata: Metadata = shareMetadataFor(board);
