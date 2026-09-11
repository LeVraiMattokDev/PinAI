import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/install.ps1",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
        ],
      },
      {
        source: "/install.sh",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
        ],
      },
    ];
  },
  turbopack: {
    // Un package-lock.json traîne dans le dossier utilisateur ; sans cela
    // Turbopack remonte jusqu'à C:\Users\<vous> pour deviner la racine.
    root: path.resolve(import.meta.dirname),
  },
};

export default nextConfig;
