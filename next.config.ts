import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingRoot: process.cwd(),
  // Disable static generation to allow runtime environment variables
  staticPageGenerationTimeout: 0,
};

export default nextConfig;
