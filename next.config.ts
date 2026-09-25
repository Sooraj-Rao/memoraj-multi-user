import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.1.100'],
  experimental: {
    // Note attachments (Phase 6) upload through a Server Action; the
    // default 1MB body limit is too small for typical phone photos.
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
};

export default nextConfig;
