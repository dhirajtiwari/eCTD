import { NextResponse } from "next/server";
import { getAgentActivity } from "@/lib/services/agents/orchestrator";

export async function GET() {
  return NextResponse.json({ activity: getAgentActivity() });
}
