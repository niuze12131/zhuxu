import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Server Action 上传体积上限（附件 5MB + multipart 开销）
    serverActions: { bodySizeLimit: "16mb" },
    // 低配/受限环境（CI runner 或 pids 受限容器）加 BUILD_SINGLE_THREAD=1 降低构建并行度
    ...(process.env.BUILD_SINGLE_THREAD === "1" ? { cpus: 1 } : {}),
  },
};

export default nextConfig;
