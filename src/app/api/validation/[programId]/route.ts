import { NextResponse } from "next/server";
import {
  assemblePackage,
  getValidation,
  markGatewayExport,
  runValidationSuite,
} from "@/lib/services/validation";
import { runSchemaValidation } from "@/lib/services/schema-validation";
import { runPdfTechnicalChecks } from "@/lib/services/pdf-validation";
import {
  assignLeafKeyword,
  ensureKeywordsForToc,
  getHyperlinkReport,
  remediateValidationIssue,
  repairHyperlink,
  ICH_CV_PACKAGE,
} from "@/lib/services/publishing-extras";
import { cumulativePreview } from "@/lib/services/lifecycle";
import { gateApi } from "@/lib/rbac-api";

/** Synchronous rules + structural checks, then async schema + PDF validation merged in. */
async function runValidationWithSchema(programId: string) {
  runValidationSuite(programId);
  await runPdfTechnicalChecks(programId);
  return runSchemaValidation(programId);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ programId: string }> }
) {
  const { programId } = await context.params;
  const { searchParams } = new URL(request.url);
  if (searchParams.get("hyperlinks") === "1") {
    return NextResponse.json(getHyperlinkReport(programId));
  }
  if (searchParams.get("cumulative") === "1") {
    return NextResponse.json(cumulativePreview(programId));
  }
  return NextResponse.json({
    ...getValidation(programId),
    cvPackage: ICH_CV_PACKAGE,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ programId: string }> }
) {
  const { programId } = await context.params;
  const body = await request.json().catch(() => ({}));
  const denied = gateApi(request, new URL(request.url).pathname, "POST", body);
  if (denied) return denied;
  const action = body.action ?? "validate";
  const actor = body.actor ?? "Mei Okada";

  if (action === "assemble") {
    const pkg = assemblePackage(programId);
    if (!pkg) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }
    return NextResponse.json(pkg);
  }

  if (action === "download") {
    const pkg =
      (getValidation(programId).lastPackage as ReturnType<
        typeof assemblePackage
      >) ?? assemblePackage(programId);
    if (!pkg) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }
    return NextResponse.json({
      filename: `${pkg.application}-seq${pkg.sequence}-ectd-package.json`,
      package: pkg,
      /** Prefer binary ZIP with real PDF leaves */
      zipUrl: `/api/export/package/${programId}`,
      tocUrl: `/api/export/dossier-toc/${programId}`,
    });
  }

  if (action === "wire-hyperlinks") {
    const { wireHyperlinks } = await import("@/lib/services/package-builder");
    const result = wireHyperlinks(programId);
    return NextResponse.json({
      ok: true,
      ...result,
      validation: getValidation(programId),
    });
  }

  if (action === "build-zip") {
    // JSON ack — client should GET /api/export/package/:id for bytes
    return NextResponse.json({
      ok: true,
      zipUrl: `/api/export/package/${programId}`,
      tocUrl: `/api/export/dossier-toc/${programId}`,
    });
  }

  if (action === "gateway-export") {
    const result = markGatewayExport(programId, actor);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  }

  if (action === "remediate" && body.issueId) {
    const result = remediateValidationIssue(programId, body.issueId, actor);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({
      ...result,
      validation: getValidation(programId),
    });
  }

  if (action === "assign-keyword" && body.section && body.keyword) {
    const result = assignLeafKeyword(body.section, body.keyword, actor);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  }

  if (action === "assign-all-keywords") {
    const keywords = ensureKeywordsForToc(actor);
    return NextResponse.json({ ok: true, keywords });
  }

  if (action === "repair-hyperlink" && body.edgeId) {
    const result = repairHyperlink(programId, body.edgeId, actor);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  }

  return NextResponse.json(await runValidationWithSchema(programId));
}
