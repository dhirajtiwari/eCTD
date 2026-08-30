import { NextResponse } from "next/server";
import {
  getContentPlan,
  getProgram,
  listCommitments,
  listCorrespondence,
} from "@/lib/services/programs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const plan = getContentPlan(id);
  if (!plan) {
    const program = getProgram(id);
    if (!program) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }
    return NextResponse.json({
      program,
      leaves: [],
      commitments: listCommitments(program.id),
      correspondence: listCorrespondence(program.id),
    });
  }
  return NextResponse.json({
    ...plan,
    commitments: listCommitments(plan.program.id),
    correspondence: listCorrespondence(plan.program.id),
  });
}
