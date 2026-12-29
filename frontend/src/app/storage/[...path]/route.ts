import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

const BACKEND_GATEWAY_URL = (
  process.env.NEXT_PUBLIC_BACKEND_GATEWAY_URL || ""
)
  .trim()
  .replace(/\/+$/, "");

function serviceOrigin(serviceName: string, localPort: number): string {
  return BACKEND_GATEWAY_URL
    ? `${BACKEND_GATEWAY_URL}/${serviceName}`
    : `http://127.0.0.1:${localPort}`;
}

function buildCandidateBackendUrls(filePathParts: string[]): string[] {
  const relativePath = filePathParts.map(encodeURIComponent).join("/");
  const rootDir = (filePathParts[0] || "").toLowerCase();
  const fileName = encodeURIComponent(
    filePathParts[filePathParts.length - 1] || ""
  );

  const identityRoot = serviceOrigin("identity-service", 8001);
  const orderJasaRoot = serviceOrigin("order-jasa-service", 8007);
  const afterSalesRoot = serviceOrigin("after-sales-service", 8008);
  const chatRoot = serviceOrigin("chat-service", 8009);

  if (rootDir === "avatars" && fileName) {
    return [
      `${identityRoot}/api/v1/profiles/avatar-media/${fileName}`,
      `${identityRoot}/storage/${relativePath}`,
    ];
  }

  if (rootDir === "after_sales_media" && fileName) {
    return [
      `${afterSalesRoot}/api/v1/after-sales/media/${fileName}`,
      `${afterSalesRoot}/storage/${relativePath}`,
      `${orderJasaRoot}/storage/${relativePath}`,
    ];
  }

  if ((rootDir === "chat_media" || rootDir === "chat-media") && fileName) {
    return [
      `${chatRoot}/api/v1/chat/media/${fileName}`,
      `${chatRoot}/storage/${relativePath}`,
      `${afterSalesRoot}/storage/${relativePath}`,
    ];
  }

  if ((rootDir === "customer_media" || rootDir === "worker_media") && fileName) {
    return [
      `${orderJasaRoot}/api/v1/order-jasa/media/${encodeURIComponent(rootDir)}/${fileName}`,
      `${orderJasaRoot}/storage/${relativePath}`,
      `${afterSalesRoot}/storage/${relativePath}`,
    ];
  }

  return [
    `${identityRoot}/storage/${relativePath}`,
    `${orderJasaRoot}/storage/${relativePath}`,
    `${afterSalesRoot}/storage/${relativePath}`,
    `${chatRoot}/storage/${relativePath}`,
  ];
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  const filePathParts = resolvedParams.path || [];
  if (
    !filePathParts.length ||
    filePathParts.some(
      (part) => !part || part === "." || part === ".." || /[\\/\0]/.test(part)
    )
  ) {
    return NextResponse.json({ message: "Invalid path" }, { status: 400 });
  }

  // 1. Direct local disk check during local development (skip on Vercel serverless)
  if (process.env.VERCEL !== "1") {
    const repoRoot = fs.existsSync(/*turbopackIgnore: true*/ path.join(process.cwd(), "backend"))
      ? process.cwd()
      : path.resolve(process.cwd(), "..");
    const candidateDirs = [
      path.join(/*turbopackIgnore: true*/ repoRoot, "backend", "services", "identity-service", "storage", "app", "public"),
      path.join(/*turbopackIgnore: true*/ repoRoot, "backend", "services", "order-jasa-service", "storage", "app", "public"),
      path.join(/*turbopackIgnore: true*/ repoRoot, "backend", "services", "after-sales-service", "storage", "app", "public"),
      path.join(/*turbopackIgnore: true*/ repoRoot, "backend", "services", "chat-service", "storage", "app", "public"),
    ];

    for (const dir of candidateDirs) {
      const localDiskPath = path.join(/*turbopackIgnore: true*/ dir, ...filePathParts);
      if (fs.existsSync(/*turbopackIgnore: true*/ localDiskPath)) {
        const realRoot = fs.realpathSync(/*turbopackIgnore: true*/ dir);
        const realFile = fs.realpathSync(/*turbopackIgnore: true*/ localDiskPath);
        const relativeFile = path.relative(realRoot, realFile);
        if (
          relativeFile.startsWith("..") ||
          path.isAbsolute(relativeFile) ||
          !fs.statSync(/*turbopackIgnore: true*/ realFile).isFile()
        ) {
          continue;
        }
        const ext = path.extname(localDiskPath).toLowerCase();
        const contentType = MIME_TYPES[ext] || "application/octet-stream";
        const buffer = fs.readFileSync(/*turbopackIgnore: true*/ realFile);
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=86400",
            "Content-Security-Policy": "default-src 'none'; sandbox",
          },
        });
      }
    }
  }

  // 2. Proxy to EthioDeploy gateway (or local backend service)
  const candidateBackends = buildCandidateBackendUrls(filePathParts);
  const forwardHeaders = new Headers();
  const cookieHeader = req.headers.get("cookie");
  if (cookieHeader) forwardHeaders.set("Cookie", cookieHeader);
  const authHeader = req.headers.get("authorization");
  if (authHeader) forwardHeaders.set("Authorization", authHeader);

  for (const backendUrl of candidateBackends) {
    try {
      const res = await fetch(backendUrl, {
        headers: forwardHeaders,
        cache: "no-store",
      });
      if (res.ok) {
        const arrayBuffer = await res.arrayBuffer();
        const contentType = res.headers.get("content-type") || "application/octet-stream";
        return new NextResponse(Buffer.from(arrayBuffer), {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": res.headers.get("cache-control") || "public, max-age=86400",
            "Content-Security-Policy": "default-src 'none'; sandbox",
          },
        });
      }
    } catch {
      // try next backend candidate
    }
  }

  return NextResponse.json({ message: "File not found" }, { status: 404 });
}
