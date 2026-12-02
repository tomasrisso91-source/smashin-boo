import type { NextConfig } from "next";

// Fotos de productos subidas desde /admin (Supabase Storage, carpeta "productos").
const fotosSupabase = process.env.SUPABASE_URL
  ? [new URL(`${process.env.SUPABASE_URL}/storage/v1/object/public/productos/**`)]
  : [];

const nextConfig: NextConfig = {
  images: { remotePatterns: fotosSupabase },
  cacheComponents: true,
  partialPrefetching: true,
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
