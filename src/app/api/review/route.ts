import { NextResponse } from "next/server";
import {
  actOnReview,
  addComment,
  listComments,
  listReviews,
} from "@/lib/services/review";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as
    | "pending"
    | "in_progress"
    | "approved"
    | "rejected"
    | "escalated"
    | null;
  return NextResponse.json({
    reviews: listReviews(status ?? undefined),
    comments: listComments(),
  });
}

export async function POST(request: Request) {
  const body = await request.json();

  if (body.action === "comment") {
    const comment = addComment(
      body.reviewId,
      body.actor ?? "Reviewer",
      String(body.text ?? "")
    );
    if (!comment) {
      return NextResponse.json({ error: "Review not found" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, comment });
  }

  const result = actOnReview(
    body.reviewId,
    body.action,
    body.actor ?? "Reviewer",
    body.comment,
    body.signatureMeaning
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}
