import { NextResponse } from "next/server";
import { catalogSummary, haForRegion } from "@/lib/data/ha-standards-catalog";
import { listRegulatoryPins } from "@/lib/services/regulatory-pins";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const region = searchParams.get("region");
  if (region) {
    const entry = haForRegion(region.toUpperCase());
    if (!entry) {
      return NextResponse.json({ error: "Unknown region" }, { status: 404 });
    }
    return NextResponse.json(entry);
  }
  return NextResponse.json({
    ...catalogSummary(),
    pins: listRegulatoryPins(),
  });
}
