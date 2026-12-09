import type { NextConfig } from "next";

// Every page here is per-user (it depends on the signed-in account and RLS),
// so Cache Components and partial prefetching are off: pages render on each
// request.
const nextConfig: NextConfig = {
  cacheComponents: false,
  poweredByHeader: false,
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
