import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build autosufficiente in .next/standalone: sulla VPS gira con `node server.js`
  output: "standalone",
  reactCompiler: true,
  images: {
    // Le foto arrivano da /uploads (servite da Nginx sulla VPS)
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      // Upload foto bottiglie dall'admin (limite del form: 8 MB)
      bodySizeLimit: "9mb",
    },
  },
};

export default nextConfig;
