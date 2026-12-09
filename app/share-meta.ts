/** Slot owned by 005 (share cards): OG and Twitter tags are merged into the layout metadata (research R4). */
import type { Metadata } from "next";
import { board } from "@/app/board";
import { cardSpecs } from "@/cards/model";
import { site } from "@/config/site";
import type { Latest } from "@/lib/schema";

export function shareMetadataFor(b: Latest): Metadata {
  const og = cardSpecs(b)[0];
  // Absolute URL on purpose: metadataBase is ignored for it, so the ?v= cache-buster stays verbatim.
  const url = `${site.url}${og.href}`;
  const title = site.name;
  const description = site.tagline;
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

export const shareMetadata: Metadata = shareMetadataFor(board);
