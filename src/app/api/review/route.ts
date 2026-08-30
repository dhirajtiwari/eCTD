import { NextResponse } from "next/server";
import {
  actOnReview,
  addComment,
  listComments,
  listReviews,
} from "@/lib/services/review";
import { gateApi, userFromRequest } from "@/lib/rbac-api";
import { canActOnReviewTier } from "@/lib/rbac";
import { store } from "@/lib/store/memory-store";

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
  const denied = gateApi(request, "/api/review", "POST", body);
  if (denied) return denied;

  const user = userFromRequest(request, body);
  if (user && body.reviewId && body.action !== "comment") {
    const item = store.reviewQueue.find((r) => r.id === body.reviewId);
    if (item && !canActOnReviewTier(user.roleId, item.tier)) {
      return NextResponse.json(
        { error: `Not your review tier (${item.tier}).` },
        { status: 403 }
      );
    }
  }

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
