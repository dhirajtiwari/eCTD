import { NextResponse } from "next/server";
import { exportSection, type ExportFormat } from "@/lib/services/export-document";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ sectionId: string }> }
) {
  const { sectionId } = await context.params;
  const decoded = decodeURIComponent(sectionId);
  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") || "pdf") as ExportFormat;
  const programId = searchParams.get("programId") ?? undefined;

  if (format !== "pdf" && format !== "docx") {
    return NextResponse.json(
      { error: "format must be pdf or docx" },
      { status: 400 }
    );
  }

  try {
    const result = await exportSection(decoded, format, programId);
    const contentType =
      format === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "X-Export-Leaf-Path": result.meta.leafPath,
        "X-Export-Status": result.meta.status,
        "X-Export-Draft": result.meta.draftBanner ? "1" : "0",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Export failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** Metadata only */
export async function POST(
  request: Request,
  context: { params: Promise<{ sectionId: string }> }
) {
  const { sectionId } = await context.params;
  const decoded = decodeURIComponent(sectionId);
  const body = await request.json().catch(() => ({}));
  const { buildExportMeta } = await import("@/lib/services/export-document");
  const meta = buildExportMeta(decoded, body.programId);
  return NextResponse.json({
    meta,
    download: {
      pdf: `/api/export/section/${encodeURIComponent(decoded)}?format=pdf&programId=${meta.program.id}`,
      docx: `/api/export/section/${encodeURIComponent(decoded)}?format=docx&programId=${meta.program.id}`,
    },
    guidance: meta.ectdNotes,
  });
}
