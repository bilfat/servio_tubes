import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { requireDevApiSession } from "@/lib/devMonitor/serverAuth";
import { getServiceById } from "@/lib/devMonitor/registry";

export const dynamic = "force-dynamic";

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

function sanitizeErrorMessage(raw: string): string {
  return raw
    .replace(/https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?/gi, "gateway")
    .replace(/:\d{4,5}\b/g, "");
}

function isSafeRelativeApiPath(rawPath: string): boolean {
  if (!rawPath.startsWith("/")) return false;
  if (rawPath.startsWith("//")) return false;
  if (rawPath.includes("://")) return false;
  if (rawPath.includes("..")) return false;
  if (rawPath.includes("\r") || rawPath.includes("\n")) return false;
  return true;
}

export async function POST(request: NextRequest) {
  const auth = await requireDevApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return NextResponse.json(
      { ok: false, message: "Payload permintaan tidak valid." },
      { status: 400 }
    );
  }

  const serviceId = String(payload.serviceId || "").trim();
  const spec = getServiceById(serviceId);
  if (!spec) {
    return NextResponse.json(
      { ok: false, message: "Layanan tidak ditemukan." },
      { status: 400 }
    );
  }

  const method = String(payload.method || "GET").trim().toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return NextResponse.json(
      { ok: false, message: `Method ${method} tidak didukung.` },
      { status: 400 }
    );
  }

  const rawPath = String(payload.path || "").trim();
  if (!isSafeRelativeApiPath(rawPath)) {
    return NextResponse.json(
      { ok: false, message: "Path endpoint harus diawali '/' dan berupa path relatif yang valid." },
      { status: 400 }
    );
  }

  const queryRaw = payload.query && typeof payload.query === "object" ? payload.query : null;
  const searchParams = new URLSearchParams();
  if (queryRaw) {
    for (const [k, v] of Object.entries(queryRaw as Record<string, unknown>)) {
      const key = k.trim();
      if (!key) continue;
      searchParams.append(key, String(v ?? ""));
    }
  }

  const qs = searchParams.toString();
  const finalRelativePath = qs
    ? `${rawPath}${rawPath.includes("?") ? "&" : "?"}${qs}`
    : rawPath;
  const targetUrl = `${spec.baseUrl}${finalRelativePath}`;

  const requestId = `devtest-${crypto.randomUUID()}`;
  const outHeaders: Record<string, string> = {
    Accept: "application/json, text/plain, */*",
    "X-Request-ID": requestId,
    "X-Client-Role": "SYSTEM_DEVELOPER",
    "X-Client-Route": "/dev/api-tester",
  };

  // Custom safe headers from UI
  if (payload.headers && typeof payload.headers === "object") {
    for (const [k, v] of Object.entries(payload.headers as Record<string, unknown>)) {
      const key = k.trim();
      const lower = key.toLowerCase();
      if (!key || lower === "host" || lower === "content-length" || lower === "cookie") continue;
      outHeaders[key] = String(v ?? "");
    }
  }

  const authMode = String(payload.authMode || "none");
  if (authMode === "bearer" && typeof payload.bearerToken === "string" && payload.bearerToken.trim()) {
    const cleanToken = payload.bearerToken.trim().replace(/^Bearer\s+/i, "");
    outHeaders["Authorization"] = `Bearer ${cleanToken}`;
  } else if (authMode === "session") {
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      // Forward only Servio app session cookies, never forward the isolated dev portal cookie unnecessarily
      const filteredCookies = cookieHeader
        .split(";")
        .map((c) => c.trim())
        .filter((c) => !c.startsWith("servio_dev_session="))
        .join("; ");
      if (filteredCookies) {
        outHeaders["Cookie"] = filteredCookies;
      }
    }
  }

  let fetchBody: string | undefined;
  if (method !== "GET" && method !== "DELETE" && payload.body !== undefined && payload.body !== null) {
    if (typeof payload.body === "string") {
      if (payload.body.trim().length > 0) {
        fetchBody = payload.body;
        if (!outHeaders["Content-Type"]) outHeaders["Content-Type"] = "application/json";
      }
    } else {
      fetchBody = JSON.stringify(payload.body);
      if (!outHeaders["Content-Type"]) outHeaders["Content-Type"] = "application/json";
    }
  } else if (method === "DELETE" && typeof payload.body === "string" && payload.body.trim().length > 0) {
    fetchBody = payload.body;
    if (!outHeaders["Content-Type"]) outHeaders["Content-Type"] = "application/json";
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(targetUrl, {
      method,
      headers: outHeaders,
      body: fetchBody,
      cache: "no-store",
      signal: controller.signal,
    });
    const durationMs = Date.now() - startedAt;
    const rawText = await res.text();
    const contentType = res.headers.get("content-type") || "";
    let parsedBody: unknown = rawText;
    let isJson = false;

    if (contentType.includes("application/json") || rawText.trim().startsWith("{") || rawText.trim().startsWith("[")) {
      try {
        parsedBody = JSON.parse(rawText);
        isJson = true;
      } catch {
        parsedBody = rawText;
      }
    }

    const responseHeaders: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      if (key.toLowerCase() === "set-cookie") return;
      responseHeaders[key] = value;
    });

    return NextResponse.json({
      ok: res.ok,
      serviceId: spec.id,
      serviceName: spec.shortName,
      method,
      targetDisplay: `${spec.shortName} · ${method} ${finalRelativePath}`,
      status: res.status,
      statusText: res.statusText,
      durationMs,
      requestId: res.headers.get("x-request-id") || requestId,
      contentType,
      isJson,
      headers: responseHeaders,
      body: parsedBody,
      sizeBytes: Buffer.byteLength(rawText, "utf8"),
    });
  } catch (err: unknown) {
    const durationMs = Date.now() - startedAt;
    const isAbort = err instanceof Error && err.name === "AbortError";
    return NextResponse.json({
      ok: false,
      serviceId: spec.id,
      serviceName: spec.shortName,
      method,
      targetDisplay: `${spec.shortName} · ${method} ${finalRelativePath}`,
      status: 0,
      statusText: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
      durationMs,
      requestId,
      contentType: "text/plain",
      isJson: false,
      headers: {},
      body: isAbort
        ? "Permintaan melewati batas waktu 15 detik."
        : sanitizeErrorMessage(err instanceof Error ? err.message : "Gagal menghubungi layanan backend."),
      sizeBytes: 0,
    });
  } finally {
    clearTimeout(timer);
  }
}
