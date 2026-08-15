import { NextResponse } from "next/server";
import { getDraft, saveHumanEdit } from "@/lib/services/drafts";

export async function GET(
  request: Request,
  context: { params: Promise<{ sectionId: string }> }
) {
  const { sectionId } = await context.params;
  const decoded = decodeURIComponent(sectionId);
  const programId =
    new URL(request.url).searchParams.get("programId") ?? undefined;
  return NextResponse.json(getDraft(decoded, programId));
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ sectionId: string }> }
) {
  const { sectionId } = await context.params;
  const decoded = decodeURIComponent(sectionId);
  const body = await request.json();
  const actor = body.actor ?? "Unknown User";
  try {
    const draft = saveHumanEdit(decoded, body.blocks, actor, body.programId);
    return NextResponse.json(draft);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Save failed" },
      { status: 400 }
    );
  }
}
