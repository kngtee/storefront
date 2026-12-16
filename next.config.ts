import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Product photos are uploaded through server actions.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  poweredByHeader: false,
  outputFileTracingIncludes: { "/[shop]/p/[product]/opengraph-image": ["./src/assets/og-fonts/**"] },
};

export default nextConfig;
