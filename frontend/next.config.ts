import type { NextConfig } from "next";

const backendGatewayUrl = (
  process.env.NEXT_PUBLIC_BACKEND_GATEWAY_URL || ""
).trim().replace(/\/+$/, "");

const servicePorts: Record<string, number> = {
  "identity-service": 8001,
  "category-service": 8002,
  "product-service": 8003,
  "service-service": 8004,
  "order-barang-service": 8005,
  "finance-service": 8006,
  "order-jasa-service": 8007,
  "after-sales-service": 8008,
  "chat-service": 8009,
  "notification-service": 8010,
};

const serviceBaseUrl = (service: string): string =>
  backendGatewayUrl
    ? `${backendGatewayUrl}/${service}`
    : `http://127.0.0.1:${servicePorts[service]}`;

const gatewayRemotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [];
if (backendGatewayUrl) {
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
    localPatterns: [{ pathname: "/**" }],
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
        destination: `${serviceBaseUrl("identity-service")}/sanctum/csrf-cookie`,
      },
      {
        source: "/sanctum/:path*",
        destination: `${serviceBaseUrl("identity-service")}/sanctum/:path*`,
      },
      {
        source: "/api/v1/provider/workers/:workerId/capabilities",
        destination: `${serviceBaseUrl("service-service")}/api/v1/provider/workers/:workerId/capabilities`,
      },
      ...Object.entries(routes).flatMap(([route, service]) => [
        {
          source: `/api/v1/${route}`,
          destination: `${serviceBaseUrl(service)}/api/v1/${route}`,
        },
        {
          source: `/api/v1/${route}/:path*`,
          destination: `${serviceBaseUrl(service)}/api/v1/${route}/:path*`,
        },
      ]),
      {
        source: "/api/v1/:path*",
        destination: `${serviceBaseUrl("identity-service")}/api/v1/:path*`,
      },
    ];
  },
};

export default config;
