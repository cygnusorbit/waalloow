import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    // Run the PostCSS/webpack loaders in worker threads. Child processes need
    // loopback TCP, which some build sandboxes (Hostinger) block (ECONNREFUSED 127.0.0.1).
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  partialPrefetching: true,
  turbopack: {
    // Pin the project root so a stray lockfile in the home folder is ignored.
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
