import { NextResponse } from "next/server";
import { buildInspectionPack, listAuditEvents } from "@/lib/services/audit";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const programId = searchParams.get("programId") ?? undefined;
  const entityId = searchParams.get("entityId") ?? undefined;
  const pack = searchParams.get("pack");

  if (pack && entityId) {
    return NextResponse.json(buildInspectionPack(entityId));
  }

  return NextResponse.json({
    events: listAuditEvents({ programId, entityId, limit: 200 }),
  });
}
