import type { NextConfig } from "next";

const backendGatewayUrl = (
  process.env.NEXT_PUBLIC_BACKEND_GATEWAY_URL || "http://127.0.0.1:8080"
).replace(/\/+$/, "");

const gatewayRemotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [];
try {
  const parsed = new URL(backendGatewayUrl);
  gatewayRemotePatterns.push({
    protocol: parsed.protocol.replace(":", "") as "http" | "https",
    hostname: parsed.hostname,
    ...(parsed.port ? { port: parsed.port } : {}),
  });
} catch {
  // Abaikan jika format URL tidak valid saat build time
}

const routes: Record<string, string> = {
  "order-barang": "order-barang-service",
  finance: "finance-service",
  "order-jasa": "order-jasa-service",
  "after-sales": "after-sales-service",
  chat: "chat-service",
  notifications: "notification-service",
  "category-masters": "category-service",
  categories: "category-service",
  subcategories: "category-service",
  "category-requests": "category-service",
  "category-audit": "category-service",
  products: "product-service",
  merchants: "product-service",
  "product-media": "product-service",
  "product-audit": "product-service",
  "merchant/products": "product-service",
  "merchant/stocks": "product-service",
  "governance/products": "product-service",
  services: "service-service",
  providers: "service-service",
  capabilities: "service-service",
  "service-definitions": "service-service",
  "service-media": "service-service",
  "service-audit": "service-service",
  "provider/services": "service-service",
  "provider/service-definitions": "service-service",
  "provider/service-definition-requests": "service-service",
  "provider/worker-capabilities": "service-service",
  "admin/service-definitions": "service-service",
  "admin/service-definition-requests": "service-service",
  "admin/capabilities": "service-service",
  "governance/service-offerings": "service-service",
};

const config: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "127.0.0.1" },
      ...gatewayRemotePatterns,
    ],
  },
  async rewrites() {
    return [
      {
        source: "/sanctum/csrf-cookie",
        destination: `${backendGatewayUrl}/identity-service/sanctum/csrf-cookie`,
      },
      {
        source: "/sanctum/:path*",
        destination: `${backendGatewayUrl}/identity-service/sanctum/:path*`,
      },
      {
        source: "/api/v1/provider/workers/:workerId/capabilities",
        destination: `${backendGatewayUrl}/service-service/api/v1/provider/workers/:workerId/capabilities`,
      },
      ...Object.entries(routes).flatMap(([route, service]) => [
        {
          source: `/api/v1/${route}`,
          destination: `${backendGatewayUrl}/${service}/api/v1/${route}`,
        },
        {
          source: `/api/v1/${route}/:path*`,
          destination: `${backendGatewayUrl}/${service}/api/v1/${route}/:path*`,
        },
      ]),
      {
        source: "/api/v1/:path*",
        destination: `${backendGatewayUrl}/identity-service/api/v1/:path*`,
      },
    ];
  },
};

export default config;
