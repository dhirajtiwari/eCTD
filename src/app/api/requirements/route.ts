import { NextResponse } from "next/server";
import {
  getSubmissionChecklist,
  listGuidelineChanges,
  listRequirements,
  notifyProgramOwners,
  runGuidelineCrawl,
} from "@/lib/services/requirements";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("changes") === "1") {
    return NextResponse.json({ changes: listGuidelineChanges() });
  }
  const checklist = searchParams.get("checklist");
  if (checklist) {
    const data = getSubmissionChecklist(checklist);
    if (!data) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  }
  return NextResponse.json({
    requirements: listRequirements({
      ctdSection: searchParams.get("section") ?? undefined,
      status: (searchParams.get("status") as "published" | "review_queue") ?? undefined,
    }),
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  if (body.action === "crawl") {
    return NextResponse.json(
      runGuidelineCrawl(body.actor ?? "Elena Voss")
    );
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
