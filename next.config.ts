import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Untuk image Docker (ACUAN bagian 10).
  output: "standalone",
  // Hanya untuk `next dev`: izinkan dibuka dari HP lewat IP LAN atau tunnel HTTPS.
  // Contoh di .env: DEV_ALLOWED_ORIGINS=192.168.1.10,*.trycloudflare.com,*.ngrok-free.app
  allowedDevOrigins: process.env.DEV_ALLOWED_ORIGINS?.split(",")
    .map((s) => s.trim())
    .filter(Boolean),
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
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
