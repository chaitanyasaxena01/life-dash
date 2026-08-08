import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@life-dash/db", "@life-dash/shared"],
  serverExternalPackages: ["@prisma/client", "prisma"],
};

export default nextConfig;
