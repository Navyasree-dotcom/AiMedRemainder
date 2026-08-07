import type { NextConfig } from "next";

// When building for Capacitor (Android), set CAPACITOR_BUILD=1 to produce a
// static export in the `out/` folder. Otherwise use standalone for web deploy.
const isCapacitorBuild = process.env.CAPACITOR_BUILD === "1";

const nextConfig: NextConfig = {
  // "standalone" for web/Vercel, "export" for Capacitor Android builds.
  output: isCapacitorBuild ? "export" : "standalone",
  // Static export requires trailing slashes for reliable routing in a WebView.
  trailingSlash: isCapacitorBuild,
  // Images must be unoptimized for static export (no server optimization).
  images: isCapacitorBuild ? { unoptimized: true } : undefined,
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
