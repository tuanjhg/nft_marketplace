import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Ignore TypeScript errors during build for demo
  typescript: {
    ignoreBuildErrors: true,
  },
  turbopack: {
    root: "d:\\VisualCode\\OpenSea\\frontend"
  }
};

export default nextConfig;
