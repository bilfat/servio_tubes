import { NextRequest, NextResponse } from "next/server";
import { requireDevApiSession } from "@/lib/devMonitor/serverAuth";
import { MICROSERVICE_REGISTRY } from "@/lib/devMonitor/registry";
import { queryUnifiedDevErrors } from "@/lib/devMonitor/errorStore";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireDevApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const serviceId = searchParams.get("serviceId");
  const level = searchParams.get("level");
  const q = searchParams.get("q");
  const requestId = searchParams.get("requestId");
  const limitParam = Number(searchParams.get("limit") || 150);

  const data = await queryUnifiedDevErrors({
    source: "BACKEND",
    serviceId,
    level,
    q,
    requestId,
    limit: Number.isFinite(limitParam) ? limitParam : 150,
  });

  const errorCount = data.items.filter((e) => e.level === "CRITICAL" || e.level === "ERROR").length;
  const warningCount = data.items.filter((e) => e.level === "WARNING").length;

  return NextResponse.json({
    entries: data.items.map((item) => ({
      id: item.eventUid,
      serviceId: item.serviceId,
      serviceName: item.serviceName,
      port: 0,
      source: data.stats.storageMode === "DATABASE" ? "terpusat" : "arsip",
      timestamp: item.createdAt,
      env: item.environment,
      level: item.level,
      message: item.message,
      requestId: item.requestId,
      correlationId: item.correlationId,
      route: item.endpoint,
      actorId: item.actorId,
      actorRole: item.actorRole,
      fileLine: item.fileLocation,
      context: item.context,
      stackTrace: item.stackTrace || "",
    })),
    summary: {
      totalParsed: data.stats.backendCount,
      errorCount,
      warningCount,
      storageMode: data.stats.storageMode,
    },
    services: MICROSERVICE_REGISTRY.map((s) => ({
      id: s.id,
      shortName: s.shortName,
      name: s.name,
      domain: s.domain,
    })),
  });
}
