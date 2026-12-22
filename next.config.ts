import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // libSQL ships native bindings; keep it out of the server bundle.
  serverExternalPackages: ["@libsql/client", "libsql"],
  // Migrations and bundled content are read from disk when the server starts, so
  // serverless hosts (Vercel) must ship them with every function.
  outputFileTracingIncludes: {
    "/**": ["./database/migrations/**/*", "./data/**/*"],
  },
};

export default nextConfig;
