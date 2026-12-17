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
  // Pages used to open at /p/address. The page itself still lives at that internal path, so old links go to /address.
  async redirects() {
    return [{ source: "/p/:slug", destination: "/:slug", permanent: true }];
  },
  // Only for addresses no page owns: look for a redirect the Master set in SEO and redirects (see src/core/site/redirect-response.ts).
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/:path*", destination: "/api/site-redirect/:path*" }] };
  },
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
