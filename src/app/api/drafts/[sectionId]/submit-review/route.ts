import { NextResponse } from "next/server";
import { requestReview } from "@/lib/services/drafts";

export async function POST(
  request: Request,
  context: { params: Promise<{ sectionId: string }> }
) {
  const { sectionId } = await context.params;
  const decoded = decodeURIComponent(sectionId);
  const body = await request.json().catch(() => ({}));
  try {
    const review = requestReview(
      decoded,
      body.actor ?? "Priya Shah",
      body.programId
    );
    return NextResponse.json({ review });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Submit failed" },
      { status: 400 }
    );
  }
}
