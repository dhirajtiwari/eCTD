import { NextResponse } from "next/server";
import {
  archiveSequence,
  cumulativePreview,
  listSequences,
  setLeafLifecycle,
} from "@/lib/services/lifecycle";

export async function GET(
  _request: Request,
  context: { params: Promise<{ programId: string }> }
) {
  const { programId } = await context.params;
  const preview = cumulativePreview(programId);
  if (!preview) {
    return NextResponse.json({ error: "Program not found" }, { status: 404 });
  }
  return NextResponse.json({
    sequences: listSequences(programId),
    cumulative: preview,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ programId: string }> }
) {
  const { programId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const actor = body.actor ?? "Mei Okada";

  if (body.action === "archive") {
    const rec = archiveSequence(programId, actor, body.note);
    if (!rec) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, sequence: rec });
  }

  if (body.action === "set-lifecycle" && body.section && body.lifecycle) {
    const leaf = setLeafLifecycle(body.section, body.lifecycle, actor);
    return NextResponse.json({
      ok: true,
      leaf,
      cumulative: cumulativePreview(programId),
    });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
