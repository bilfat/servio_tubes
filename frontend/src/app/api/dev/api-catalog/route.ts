import { NextResponse } from "next/server";
import { requireDevApiSession } from "@/lib/devMonitor/serverAuth";
import apiCatalog from "@/lib/devMonitor/apiCatalog.json";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireDevApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  return NextResponse.json(apiCatalog);
}
