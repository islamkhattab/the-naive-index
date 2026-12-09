import type { NextConfig } from "next";

// Static export for Cloudflare Pages (constitution principle 5).
// cacheComponents and partialPrefetching are not supported with output: "export":
// node_modules/next/dist/docs/app/guides/static-exports.md (Unsupported Features).
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  turbopack: {
    root: process.cwd(), // a package-lock.json above the repo must not be picked as the root
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
