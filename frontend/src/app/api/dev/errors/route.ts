import { NextRequest, NextResponse } from "next/server";
import { requireDevApiSession } from "@/lib/devMonitor/serverAuth";
import { queryUnifiedDevErrors, setDevErrorResolved } from "@/lib/devMonitor/errorStore";
import { MICROSERVICE_REGISTRY } from "@/lib/devMonitor/registry";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireDevApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const data = await queryUnifiedDevErrors({
    source: searchParams.get("source"),
    serviceId: searchParams.get("serviceId"),
    level: searchParams.get("level"),
    role: searchParams.get("role"),
    resolved: searchParams.get("resolved"),
    requestId: searchParams.get("requestId"),
    q: searchParams.get("q"),
    limit: Number(searchParams.get("limit") || 200),
  });

  return NextResponse.json({
    ...data,
    services: MICROSERVICE_REGISTRY.map((s) => ({
      id: s.id,
      shortName: s.shortName,
      name: s.name,
    })),
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireDevApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const eventUid = typeof body?.eventUid === "string" ? body.eventUid.trim() : "";
  const resolved = Boolean(body?.resolved);

  if (!eventUid) {
    return NextResponse.json({ ok: false, message: "ID error wajib diisi." }, { status: 400 });
  }

  const ok = await setDevErrorResolved(eventUid, resolved);
  if (!ok) {
    return NextResponse.json(
      { ok: false, message: "Status belum dapat diperbarui saat ini." },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, eventUid, resolved });
}
