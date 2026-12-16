import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Unggahan berkas maks 2 MiB per berkas (src/lib/berkas.ts);
    // batas body server action dinaikkan secukupnya untuk overhead form.
    serverActions: { bodySizeLimit: "3mb" },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
