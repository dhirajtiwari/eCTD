import { NextResponse } from "next/server";
import { listPrograms, portfolioSummary } from "@/lib/services/programs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("summary") === "1") {
    return NextResponse.json(portfolioSummary());
  }
  return NextResponse.json({ programs: listPrograms() });
}
