import type { NextConfig } from "next";

// Static export, so the demo can run on any file host. BASE_PATH is set by the
// GitHub Pages workflow, where the site lives under /<repository>.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: process.env.BASE_PATH || undefined,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
