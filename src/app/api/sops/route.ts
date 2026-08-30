import { NextResponse } from "next/server";
import {
  acknowledgeFinding,
  fetchAndAlignSops,
  listSopFindings,
  listSops,
  reviseSop,
  runSopAlignmentCheck,
  setSopStatus,
  uploadSop,
} from "@/lib/services/sops";
import type { SopDocument } from "@/lib/types";
import { gateApi } from "@/lib/rbac-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("findings") === "1") {
    return NextResponse.json({ findings: listSopFindings() });
  }
  const section = searchParams.get("section");
  const sops = listSops();
  return NextResponse.json({
    sops: section
      ? sops.filter((s) =>
          s.ctdSections.some((c) => section === c || section.startsWith(c))
        )
      : sops,
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const denied = gateApi(request, "/api/sops", "POST", body);
  if (denied) return denied;
  const actor = body.actor ?? "Elena Voss";

  if (body.action === "align") {
    return NextResponse.json(runSopAlignmentCheck(actor));
  }

  if (body.action === "fetch") {
    return NextResponse.json(fetchAndAlignSops(actor));
  }

  if (body.action === "revise") {
    try {
      const sop = reviseSop({
        sopId: String(body.sopId ?? ""),
        version: body.version ? String(body.version) : undefined,
        body: body.body ? String(body.body) : undefined,
        actor,
        notes: body.notes ? String(body.notes) : undefined,
      });
      return NextResponse.json({ sop });
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Revise failed" },
        { status: 400 }
      );
    }
  }

  if (body.action === "status") {
    try {
      const sop = setSopStatus(
        String(body.sopId ?? ""),
        String(body.status) as SopDocument["status"],
        actor
      );
      return NextResponse.json({ sop });
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Status update failed" },
        { status: 400 }
      );
    }
  }

  if (body.action === "acknowledge" && body.findingId) {
    try {
      return NextResponse.json({
        finding: acknowledgeFinding(String(body.findingId), actor),
      });
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : "Acknowledge failed" },
        { status: 400 }
      );
    }
  }

  if (!body.title || !body.body) {
    return NextResponse.json(
      { error: "title and body required" },
      { status: 400 }
    );
  }

  const sop = uploadSop({
    code: String(body.code ?? ""),
    title: String(body.title),
    version: String(body.version ?? "1.0"),
    ownerFunction: String(body.ownerFunction ?? "Regulatory"),
    body: String(body.body),
    ctdSections: Array.isArray(body.ctdSections)
      ? body.ctdSections.map(String)
      : String(body.ctdSections ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
    actor,
    fileName: body.fileName ? String(body.fileName) : undefined,
  });
  return NextResponse.json({ sop });
}
