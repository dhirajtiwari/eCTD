import { NextResponse } from "next/server";
import type { Region } from "@/lib/types";
import {
  getSubmissionChecklist,
  listGuidelineChanges,
  listRequirements,
  notifyProgramOwners,
  runGuidelineCrawl,
} from "@/lib/services/requirements";
import {
  approvePin,
  listRegulatoryPins,
} from "@/lib/services/regulatory-pins";
import { gateApi } from "@/lib/rbac-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("changes") === "1") {
    return NextResponse.json({
      changes: listGuidelineChanges(),
      pins: listRegulatoryPins(),
    });
  }
  if (searchParams.get("pins") === "1") {
    return NextResponse.json({ pins: listRegulatoryPins() });
  }
  const checklist = searchParams.get("checklist");
  if (checklist) {
    const data = getSubmissionChecklist(checklist);
    if (!data) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  }
  const regionsParam = searchParams.get("regions");
  const regions = regionsParam
    ? (regionsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean) as Region[])
    : undefined;
  return NextResponse.json({
    requirements: listRequirements({
      ctdSection: searchParams.get("section") ?? undefined,
      status: (searchParams.get("status") as "published" | "review_queue") ?? undefined,
      regions,
      submissionType: searchParams.get("submissionType") ?? undefined,
    }),
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const denied = gateApi(request, "/api/requirements", "POST", body);
  if (denied) return denied;
  if (body.action === "crawl") {
    return NextResponse.json(
      await runGuidelineCrawl(body.actor ?? "Elena Voss")
    );
  }
  if (body.action === "approve-pin" && body.pinId) {
    const result = approvePin(
      body.pinId,
      body.actor ?? "Elena Voss",
      body.version
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  }
  if (body.action === "notify" && body.changeId) {
    const result = notifyProgramOwners(
      body.changeId,
      body.actor ?? "Elena Voss"
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
