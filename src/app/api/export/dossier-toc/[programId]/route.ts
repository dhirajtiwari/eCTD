import { NextResponse } from "next/server";
import { exportDossierTocPdf } from "@/lib/services/package-builder";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ programId: string }> }
) {
  const { programId } = await context.params;
  try {
    const result = await exportDossierTocPdf(programId);
    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "TOC export failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
