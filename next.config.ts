import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Untuk image Docker (ACUAN bagian 10).
  output: "standalone",
  // cacheComponents & partialPrefetching sengaja TIDAK diaktifkan:
  // hampir semua halaman berisi data per-user, jangan ada risiko ter-cache antar sesi.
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
