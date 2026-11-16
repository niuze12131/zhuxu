import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server Action 上传体积上限（附件 5MB + multipart 开销）
  experimental: { serverActions: { bodySizeLimit: "16mb" } },
};

export default nextConfig;
