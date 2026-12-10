/**
 * sitemap.xml. The site is a single page, so this lists only its root URL; add an entry for any new route.
 * Uses site.url as is, the same string the canonical link renders (layout.tsx: canonical "/" on metadataBase).
 */
import type { MetadataRoute } from "next";
import { site } from "@/config/site";

// output: "export" prerenders a route handler only when it is marked force-static.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: site.url }];
}
