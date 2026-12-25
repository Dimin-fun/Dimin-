import { checkBuildEnvironment } from "./release-env.mjs";
checkBuildEnvironment(process.env);
const excluded = [
  ".env*",
  "brief/**/*",
  "assets/**/*",
  "contracts/**/*",
  "docs/**/*",
  "tools/**/*",
  "tests/**/*",
  "test-results/**/*",
  "screenshots/**/*",
  "db/migrations/**/*",
  "coverage/**/*",
  "**/*.py",
  "**/*.log",
  "**/*.pem",
  "**/*.key",
];
/** @type {import('next').NextConfig} */
const config = {
  poweredByHeader: false,
  outputFileTracingExcludes: { "/**": excluded, "next-server": excluded },
  productionBrowserSourceMaps: false,
  experimental: { proxyClientMaxBodySize: 65536 },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=()",
          },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
    ];
  },
  images: { imageSizes: [32, 48, 64, 96, 128, 256, 320, 384, 512] },
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/brand/favicon.png" }];
  },
  devIndicators: false,
  reactStrictMode: true,
  turbopack: { root: process.cwd() },
};
export default config;
