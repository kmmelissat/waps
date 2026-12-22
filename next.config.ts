import type { NextConfig } from "next";

const configuracion: NextConfig = {
  serverExternalPackages: ["postgres"],
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  headers() {
    return Promise.resolve([
      {
        source: "/entregas/seguimiento/:token*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ]);
  },
};

export default configuracion;
