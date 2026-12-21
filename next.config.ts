import type { NextConfig } from "next";

const routes: Record<string, number> = {
  "order-barang": 8005, finance: 8006, "order-jasa": 8007,
  "after-sales": 8008, chat: 8009, notifications: 8010,
  "category-masters": 8002, categories: 8002, subcategories: 8002,
  "category-requests": 8002, "category-audit": 8002,
  products: 8003, merchants: 8003, "product-media": 8003,
  "product-audit": 8003,
  services: 8004, providers: 8004, capabilities: 8004,
  "service-definitions": 8004, "service-media": 8004, "service-audit": 8004,
  "merchant/products": 8003, "merchant/stocks": 8003, "governance/products": 8003,
  "provider/services": 8004, "provider/service-definitions": 8004,
  "provider/service-definition-requests": 8004, "provider/worker-capabilities": 8004,
  "admin/service-definitions": 8004, "admin/service-definition-requests": 8004,
  "admin/capabilities": 8004, "governance/service-offerings": 8004,
};
const config: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  images: { remotePatterns: [
    { protocol: "https", hostname: "images.unsplash.com" },
    { protocol: "http", hostname: "localhost" },
    { protocol: "http", hostname: "127.0.0.1" },
  ] },
  async rewrites() {
    return [
      { source: "/sanctum/:path*", destination: "http://127.0.0.1:8001/sanctum/:path*" },
      ...Object.entries(routes).flatMap(([route, port]) => [
        { source: `/api/v1/${route}`, destination: `http://127.0.0.1:${port}/api/v1/${route}` },
        { source: `/api/v1/${route}/:path*`, destination: `http://127.0.0.1:${port}/api/v1/${route}/:path*` },
      ]),
      { source: "/api/v1/:path*", destination: "http://127.0.0.1:8001/api/v1/:path*" },
    ];
  },
};
export default config;
