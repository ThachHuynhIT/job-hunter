import type { NextConfig } from "next";

// `PAGES_EXPORT=1 next build` → static export (edits kept in localStorage) in out/ for GitHub Pages.
// Static export does not support Cache Components / Partial Prefetching yet, so both are off there.
const pages = process.env.PAGES_EXPORT === "1";

const nextConfig: NextConfig = {
  cacheComponents: !pages,
  partialPrefetching: !pages,
  ...(pages && {
    output: "export",
    basePath: process.env.PAGES_BASE_PATH || "",
    trailingSlash: true,
    images: { unoptimized: true },
  }),
  env: { NEXT_PUBLIC_STATIC_SITE: pages ? "1" : "" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
