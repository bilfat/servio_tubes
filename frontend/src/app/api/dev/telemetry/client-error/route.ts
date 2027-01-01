import { NextRequest, NextResponse } from "next/server";
import { requireDevApiSession } from "@/lib/devMonitor/serverAuth";
import { queryUnifiedDevErrors, recordDevError } from "@/lib/devMonitor/errorStore";

export const dynamic = "force-dynamic";

// Public ingestion endpoint — called silently by frontend API wrappers & React ErrorBoundaries
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, ignored: true }, { status: 400 });
    }

    const kindRaw = String(body.kind || "API_ERROR").toUpperCase();
    const kind =
      kindRaw === "NETWORK_ERROR" ||
      kindRaw === "REACT_RUNTIME" ||
      kindRaw === "UNHANDLED_REJECTION"
        ? kindRaw
        : "API_ERROR";

    const pageRoute = typeof body.pageRoute === "string" ? body.pageRoute : "/";
    if (pageRoute.startsWith("/dev") && kind === "API_ERROR") {
      return NextResponse.json({ ok: true, skipped: true }, { status: 202 });
    }

    const httpStatus = typeof body.httpStatus === "number" ? body.httpStatus : null;
    const saved = await recordDevError({
      source: "FRONTEND",
      serviceId: "frontend",
      serviceName: "Frontend",
      kind,
      requestId: typeof body.requestId === "string" ? body.requestId : null,
      pageRoute,
      actorRole: typeof body.userRole === "string" ? body.userRole : "GUEST",
      actorId: typeof body.userId === "string" ? body.userId : null,
      method: typeof body.method === "string" ? body.method : null,
      endpoint: typeof body.endpoint === "string" ? body.endpoint : null,
      httpStatus,
      errorCode: typeof body.errorCode === "string" ? body.errorCode : null,
      message: typeof body.message === "string" ? body.message : "Client error recorded",
      stackTrace: typeof body.stack === "string" ? body.stack : null,
      durationMs: typeof body.durationMs === "number" ? body.durationMs : null,
    });

    return NextResponse.json({ ok: true, id: saved.id, storedInDb: saved.storedInDb }, { status: 202 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 202 });
  }
}

// Protected query endpoint — only accessible by authenticated developer portal session
export async function GET(request: NextRequest) {
  const auth = await requireDevApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const data = await queryUnifiedDevErrors({
    source: "FRONTEND",
    role: searchParams.get("role"),
    q: searchParams.get("q"),
    requestId: searchParams.get("requestId"),
    limit: Number(searchParams.get("limit") || 150),
  });

  const statusFilter = searchParams.get("status");
  const kindFilter = searchParams.get("kind");

  const byRole: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  for (const item of data.items) {
    const r = item.actorRole || "GUEST";
    byRole[r] = (byRole[r] || 0) + 1;
    const sk = item.httpStatus ? String(item.httpStatus) : item.kind;
    byStatus[sk] = (byStatus[sk] || 0) + 1;
  }

  let events = data.items.map((item) => ({
    id: item.eventUid,
    timestamp: item.createdAt,
    kind: item.kind as "API_ERROR" | "NETWORK_ERROR" | "REACT_RUNTIME" | "UNHANDLED_REJECTION",
    requestId: item.requestId,
    pageRoute: item.pageRoute || "/",
    userRole: item.actorRole || "GUEST",
    userId: item.actorId,
    method: item.method,
    endpoint: item.endpoint,
    httpStatus: item.httpStatus,
    errorCode: item.errorCode,
    message: item.message,
    stack: item.stackTrace,
    durationMs: item.durationMs,
  }));

  if (kindFilter && kindFilter !== "ALL") {
    events = events.filter((e) => e.kind === kindFilter);
  }
  if (statusFilter && statusFilter !== "ALL") {
    events = events.filter((e) => String(e.httpStatus || "") === statusFilter);
  }

  return NextResponse.json({
    events,
    totalCount: data.stats.frontendCount,
    byRole,
    byStatus,
    storageMode: data.stats.storageMode,
  });
}
