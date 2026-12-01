import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      // Chế độ dữ liệu giả gửi ảnh dạng data URL qua Server Action, nên cần
      // nâng giới hạn 1MB mặc định. Chế độ thật chỉ gửi đường dẫn ảnh.
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
