import type { NextConfig } from "next";
const config: NextConfig = {
  experimental: {
    optimizePackageImports: ["wagmi", "wagmi/connectors", "lucide-react"],
  },
  serverExternalPackages: ["@ethereum-attestation-service/eas-sdk"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
export default config;
