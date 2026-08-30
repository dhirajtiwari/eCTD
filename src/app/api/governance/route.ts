import { NextResponse } from "next/server";
import {
  credibilityDossier,
  governanceSummary,
  listGenerationEvents,
} from "@/lib/services/governance";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("credibilityPack") === "1") {
    return NextResponse.json(
      credibilityDossier({
        couId: searchParams.get("couId") ?? undefined,
        programId: searchParams.get("programId") ?? undefined,
      })
    );
  }
  if (searchParams.get("events") === "1") {
    return NextResponse.json({
      events: listGenerationEvents({
        sectionId: searchParams.get("sectionId") ?? undefined,
        programId: searchParams.get("programId") ?? undefined,
        limit: Number(searchParams.get("limit") ?? 50),
      }),
    });
  }
  return NextResponse.json(governanceSummary());
}
