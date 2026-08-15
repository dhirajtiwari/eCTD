import { NextResponse } from "next/server";
import { buildEctdZip, wireHyperlinks } from "@/lib/services/package-builder";

export const maxDuration = 180;
export const dynamic = "force-dynamic";

/** GET → binary ZIP with PDF leaves + backbone + TOC + hyperlinks */
export async function GET(
  request: Request,
  context: { params: Promise<{ programId: string }> }
) {
  const { programId } = await context.params;
  const { searchParams } = new URL(request.url);
  if (searchParams.get("meta") === "1") {
    try {
      const { edges, repaired } = wireHyperlinks(programId);
      return NextResponse.json({
        programId,
        hyperlinks: { total: edges.length, repaired, edges },
        downloadZip: `/api/export/package/${programId}`,
        downloadToc: `/api/export/dossier-toc/${programId}`,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Meta failed";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  try {
    const result = await buildEctdZip(programId);
    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "X-Leaf-Count": String(result.leafCount),
        "X-Pdf-Count": String(result.pdfCount),
        "X-Validation-Blocked": result.package.validationBlocked
          ? "1"
          : "0",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Package ZIP failed";
    console.error("[export/package]", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
