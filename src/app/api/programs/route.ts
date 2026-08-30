import { NextResponse } from "next/server";
import { listPrograms, portfolioSummary } from "@/lib/services/programs";
import { createDossier, SUBMISSION_TYPES } from "@/lib/services/dossier";
import type { Region } from "@/lib/types";
import { gateApi } from "@/lib/rbac-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("summary") === "1") {
    return NextResponse.json(portfolioSummary());
  }
  if (searchParams.get("wizard") === "1") {
    return NextResponse.json({
      submissionTypes: SUBMISSION_TYPES,
      regions: ["FDA", "EMA", "HC", "PMDA", "MHRA", "TGA", "Swissmedic"],
      ectdVersions: ["3.2.2", "4.0"],
    });
  }
  return NextResponse.json({ programs: listPrograms() });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const denied = gateApi(request, "/api/programs", "POST", body);
  if (denied) return denied;
  if (!body.code || !body.name || !body.dueDate) {
    return NextResponse.json(
      { error: "code, name, and dueDate are required" },
      { status: 400 }
    );
  }
  const program = createDossier({
    code: String(body.code),
    name: String(body.name),
    molecule: String(body.molecule ?? ""),
    indication: String(body.indication ?? ""),
    submissionType: String(body.submissionType ?? "Original NDA"),
    regions: (Array.isArray(body.regions) ? body.regions : ["FDA"]) as Region[],
    studyId: body.studyId ? String(body.studyId) : undefined,
    dueDate: String(body.dueDate),
    plannedSubmitDate: body.plannedSubmitDate
      ? String(body.plannedSubmitDate)
      : undefined,
    ectdVersion: body.ectdVersion === "3.2.2" ? "3.2.2" : "4.0",
    focusModule: body.focusModule ? Number(body.focusModule) as 1 | 2 | 3 | 4 | 5 : undefined,
    owner: String(body.owner ?? body.actor ?? "Program owner"),
    actor: String(body.actor ?? "Sarah Chen"),
  });
  return NextResponse.json({ program });
}
