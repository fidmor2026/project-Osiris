import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.56.1"],
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingRoot: process.cwd(),
  // Disable static generation to allow runtime environment variables
  staticPageGenerationTimeout: 0,
};

export default nextConfig;
