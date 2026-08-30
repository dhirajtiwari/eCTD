import { NextResponse } from "next/server";
import { getDraft, saveHumanEdit } from "@/lib/services/drafts";
import { checkContentConformance } from "@/lib/services/content-conformance";
import { getProgram } from "@/lib/services/programs";
import { gateApi } from "@/lib/rbac-api";

export async function GET(
  request: Request,
  context: { params: Promise<{ sectionId: string }> }
) {
  const { sectionId } = await context.params;
  const decoded = decodeURIComponent(sectionId);
  const programId =
    new URL(request.url).searchParams.get("programId") ?? undefined;
  const draft = getDraft(decoded, programId);
  const regions = draft.programId
    ? getProgram(draft.programId)?.regions
    : undefined;
  const conformance = checkContentConformance(
    decoded,
    draft.blocks,
    draft.title,
    regions,
    draft.programId
  );
  return NextResponse.json({ ...draft, conformance });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ sectionId: string }> }
) {
  const { sectionId } = await context.params;
  const decoded = decodeURIComponent(sectionId);
  const body = await request.json();
  const denied = gateApi(request, new URL(request.url).pathname, "PUT", body);
  if (denied) return denied;
  const actor = body.actor ?? "Unknown User";
  try {
    const draft = saveHumanEdit(decoded, body.blocks, actor, body.programId);
    const regions = draft.programId
      ? getProgram(draft.programId)?.regions
      : undefined;
    const conformance = checkContentConformance(
      decoded,
      draft.blocks,
      draft.title,
      regions,
      draft.programId
    );
    return NextResponse.json({ ...draft, conformance });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Save failed" },
      { status: 400 }
    );
  }
}
