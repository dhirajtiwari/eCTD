import { NextResponse } from "next/server";
import {
  listDossierDocuments,
  uploadDossierDocument,
} from "@/lib/services/dossier";
import { getProgram } from "@/lib/services/programs";
import { gateApi } from "@/lib/rbac-api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const program = getProgram(id);
  if (!program) {
    return NextResponse.json({ error: "Program not found" }, { status: 404 });
  }
  return NextResponse.json({
    documents: listDossierDocuments(program.id),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const program = getProgram(id);
  if (!program) {
    return NextResponse.json({ error: "Program not found" }, { status: 404 });
  }
  const body = await request.json().catch(() => ({}));
  const denied = gateApi(
    request,
    new URL(request.url).pathname,
    "POST",
    body
  );
  if (denied) return denied;
  if (!body.title || !body.excerpt) {
    return NextResponse.json(
      { error: "title and excerpt (or pasted source text) required" },
      { status: 400 }
    );
  }
  const doc = uploadDossierDocument({
    programId: program.id,
    title: String(body.title),
    type: String(body.type ?? "Source"),
    version: body.version ? String(body.version) : undefined,
    excerpt: String(body.excerpt),
    ctdSections: Array.isArray(body.ctdSections)
      ? body.ctdSections.map(String)
      : String(body.ctdSections ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
    actor: String(body.actor ?? "Daniel Okonkwo"),
    fileName: body.fileName ? String(body.fileName) : undefined,
  });
  return NextResponse.json({ document: doc });
}
