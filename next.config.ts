import type { NextConfig } from "next";

const configuracion: NextConfig = {
  serverExternalPackages: ["postgres"],
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
};

export default configuracion;
