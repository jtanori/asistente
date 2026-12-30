import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ab/config"],
  async headers() {
    // M6: this app serves HTML + JSON to the same origin only.
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
    ];

    if (process.env.NODE_ENV === "production") {
      headers.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }

    const authHeaders = [
      { key: "Cache-Control", value: "no-store" },
      { key: "Referrer-Policy", value: "no-referrer" },
    ];
    return [
      { source: "/:path*", headers },
      { source: "/login", headers: authHeaders },
      { source: "/cambiar-password", headers: authHeaders },
    ];
  },
};

export default nextConfig;
