import { NextResponse } from "next/server";
import { generateDraft } from "@/lib/services/drafts";
import { gateApi } from "@/lib/rbac-api";

/** LangGraph + OpenAI can exceed default serverless timeouts */
export const maxDuration = 120;
export const dynamic = "force-dynamic";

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
    const result = await generateDraft({
      sectionId: decoded,
      programId: body.programId,
      instruction: body.instruction,
    });
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Generation failed";
    console.error("[generate]", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
