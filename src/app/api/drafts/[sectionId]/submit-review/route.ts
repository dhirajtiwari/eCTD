import { NextResponse } from "next/server";
import { requestReview } from "@/lib/services/drafts";
import { ContentConformanceError } from "@/lib/services/content-conformance";
import { gateApi } from "@/lib/rbac-api";

export async function POST(
  request: Request,
  context: { params: Promise<{ sectionId: string }> }
) {
  const { sectionId } = await context.params;
  const decoded = decodeURIComponent(sectionId);
  const body = await request.json().catch(() => ({}));
  const denied = gateApi(request, new URL(request.url).pathname, "POST", body);
  if (denied) return denied;
  try {
    const { review, conformance } = requestReview(
      decoded,
      body.actor ?? "Priya Shah",
      body.programId,
      body.acknowledgeConformance === true
    );
    return NextResponse.json({ review, conformance });
  } catch (e) {
    if (e instanceof ContentConformanceError) {
      return NextResponse.json(
        { error: e.message, conformance: e.conformance, blocked: true },
        { status: 422 }
      );
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Submit failed" },
      { status: 400 }
    );
  }
}
