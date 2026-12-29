import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  const filePathParts = resolvedParams.path || [];
  if (!filePathParts.length || filePathParts.some(part =>
    !part || part === "." || part === ".." || /[\\/\0]/.test(part)
  )) {
    return NextResponse.json({ message: "Invalid path" }, { status: 400 });
  }
  const relativePath = filePathParts.map(encodeURIComponent).join("/");

  // 1. Direct local disk check across backend services public storage
  const repoRoot = fs.existsSync(path.join(process.cwd(), "backend"))
    ? process.cwd()
    : path.resolve(process.cwd(), "..");
  const candidateDirs = [
    path.join(repoRoot, "backend", "services", "order-jasa-service", "storage", "app", "public"),
    path.join(repoRoot, "backend", "services", "identity-service", "storage", "app", "public"),
    path.join(repoRoot, "backend", "services", "after-sales-service", "storage", "app", "public"),
    path.join(repoRoot, "backend", "services", "chat-service", "storage", "app", "public"),
  ];

  for (const dir of candidateDirs) {
    const localDiskPath = path.join(/*turbopackIgnore: true*/ dir, ...filePathParts);
    if (fs.existsSync(localDiskPath)) {
      const realRoot = fs.realpathSync(dir);
      const realFile = fs.realpathSync(localDiskPath);
      const relativeFile = path.relative(realRoot, realFile);
      if (relativeFile.startsWith("..") || path.isAbsolute(relativeFile) || !fs.statSync(realFile).isFile()) continue;
      const ext = path.extname(localDiskPath).toLowerCase();
      const mimeTypes: Record<string, string> = {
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
      const contentType = mimeTypes[ext] || "application/octet-stream";
      const buffer = fs.readFileSync(realFile);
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

  // 2. Fallback: Proxy to appropriate backend service
  const rootDir = filePathParts[0] || "";
  const candidateBackends =
    rootDir === "after_sales_media"
      ? [
          `http://127.0.0.1:8008/storage/${relativePath}`,
          `http://127.0.0.1:8007/storage/${relativePath}`,
          `http://127.0.0.1:8001/storage/${relativePath}`,
        ]
      : rootDir === "chat_media"
      ? [
          `http://127.0.0.1:8009/storage/${relativePath}`,
          `http://127.0.0.1:8008/storage/${relativePath}`,
          `http://127.0.0.1:8001/storage/${relativePath}`,
        ]
      : rootDir === "customer_media"
      ? [
          `http://127.0.0.1:8007/storage/${relativePath}`,
          `http://127.0.0.1:8008/storage/${relativePath}`,
          `http://127.0.0.1:8001/storage/${relativePath}`,
        ]
      : [
          `http://127.0.0.1:8001/storage/${relativePath}`,
          `http://127.0.0.1:8007/storage/${relativePath}`,
          `http://127.0.0.1:8008/storage/${relativePath}`,
          `http://127.0.0.1:8009/storage/${relativePath}`,
        ];

  for (const backendUrl of candidateBackends) {
    try {
      const res = await fetch(backendUrl);
      if (res.ok) {
        const arrayBuffer = await res.arrayBuffer();
        const contentType = res.headers.get("content-type") || "image/jpeg";
        return new NextResponse(Buffer.from(arrayBuffer), {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=86400",
          },
        });
      }
    } catch {
      // ignore
    }
  }

  return NextResponse.json({ message: "File not found" }, { status: 404 });
}
