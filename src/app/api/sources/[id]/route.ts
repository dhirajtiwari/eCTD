import { NextResponse } from "next/server";
import {
  buildOverlayHighlight,
  getSourceById,
} from "@/lib/services/provenance";
import type { ProvenanceRef } from "@/lib/types";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const source = getSourceById(decodeURIComponent(id));
  if (!source) {
    return NextResponse.json({ error: "Source not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const page = searchParams.get("page");
  const snippet = searchParams.get("snippet");
  const charStart = searchParams.get("charStart");
  const charEnd = searchParams.get("charEnd");

  let highlight = null;
  if (snippet || charStart) {
    const prov: ProvenanceRef = {
      id: "api-hl",
      ctdSection: searchParams.get("ctdSection") ?? "",
      sourceDoc: source.title,
      sourceId: source.id,
      page: page ? Number(page) : undefined,
      snippet: snippet ?? undefined,
      charStart: charStart ? Number(charStart) : undefined,
      charEnd: charEnd ? Number(charEnd) : undefined,
      confidence: "high",
    };
    highlight = buildOverlayHighlight(prov);
  }

  return NextResponse.json({ source, highlight });
}
