import { NextResponse } from "next/server";
import { queryKnowledgeBase } from "@/lib/services/requirements";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json();
  const question = String(body.question ?? "").trim();
  if (!question) {
    return NextResponse.json({ error: "question required" }, { status: 400 });
  }
  const result = await queryKnowledgeBase(question);
  return NextResponse.json(result);
}
