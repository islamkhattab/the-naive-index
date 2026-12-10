/** sitemap.xml for search engines: the site is one page. Prerendered at build (static export). */
import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: site.url }]; // same form as the canonical link in app/layout.tsx
}
