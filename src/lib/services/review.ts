import { store } from "@/lib/store/memory-store";
import type {
  ReviewComment,
  ReviewItem,
  ReviewTier,
  SectionStatus,
} from "@/lib/types";
import { recordAudit } from "./audit";
import { assigneeForTier } from "@/lib/users";

export const TIER_ORDER: ReviewTier[] = [
  "author",
  "qc",
  "scientific",
  "regulatory_lead",
  "qa",
  "signatory",
];

function nextTier(tier: ReviewTier): ReviewTier | null {
  const idx = TIER_ORDER.indexOf(tier);
  if (idx < 0 || idx >= TIER_ORDER.length - 1) return null;
  return TIER_ORDER[idx + 1];
}

function upsertReview(review: ReviewItem) {
  const i = store.reviewQueue.findIndex((r) => r.id === review.id);
  if (i >= 0) {
    store.reviewQueue[i] = review;
  } else {
    store.reviewQueue = [review, ...store.reviewQueue];
  }
}

/** Hard gate: cannot reach final without signatory e-sign (M2-25 / CC-07) */
export function canTransitionToFinal(sectionId: string): {
  allowed: boolean;
  reason: string;
  isFinal: boolean;
  signed: boolean;
} {
  const status = store.sectionStatus[sectionId];
  const signed = store.reviewQueue.some(
    (r) =>
      r.section === sectionId &&
      r.tier === "signatory" &&
      r.status === "approved" &&
      !!r.signedAt
  );
  if (status === "final") {
    return {
      allowed: false,
      isFinal: true,
      signed: true,
      reason: "Section is final — signatory e-signature recorded (M2-25)",
    };
  }
  if (!signed) {
    return {
      allowed: false,
      isFinal: false,
      signed: false,
      reason:
        "Mandatory human sign-off gate: signatory e-signature with meaning required before final (M2-25, not bypassable)",
    };
  }
  return {
    allowed: true,
    isFinal: false,
    signed: true,
    reason: "Signatory e-signed — eligible for final",
  };
}

export function listReviews(status?: ReviewItem["status"]): ReviewItem[] {
  if (!status) return store.reviewQueue;
  return store.reviewQueue.filter((r) => r.status === status);
}

export function listComments(reviewId?: string): ReviewComment[] {
  if (!reviewId) return store.reviewComments;
  return store.reviewComments.filter((c) => c.reviewId === reviewId);
}

export function addComment(
  reviewId: string,
  author: string,
  text: string
): ReviewComment | null {
  const review = store.reviewQueue.find((r) => r.id === reviewId);
  if (!review) return null;
  const comment: ReviewComment = {
    id: `rc-${Date.now()}`,
    reviewId,
    author,
    text,
    createdAt: new Date().toISOString(),
  };
  store.reviewComments = [comment, ...store.reviewComments];
  const existing = store.reviewQueue.find((r) => r.id === reviewId)!;
  upsertReview({
    ...existing,
    comments: [...(existing.comments ?? []), comment],
  });
  recordAudit({
    actor: author,
    actorType: "human",
    action: "EDIT",
    entity: "Section",
    entityId: review.section,
    detail: `Review comment on ${reviewId}: ${text.slice(0, 160)}`,
    programId: review.programId,
  });
  store.persist();
  return comment;
}

export function actOnReview(
  reviewId: string,
  action: "approve" | "reject" | "escalate" | "esign",
  actor: string,
  comment?: string,
  signatureMeaning?: string
): {
  ok: boolean;
  review?: ReviewItem;
  nextReview?: ReviewItem;
  error?: string;
} {
  const existing = store.reviewQueue.find((r) => r.id === reviewId);
  if (!existing) return { ok: false, error: "Review not found" };

  const review: ReviewItem = { ...existing };
  if (review.status === "approved" || review.status === "rejected") {
    return { ok: false, error: `Review already ${review.status}` };
  }

  let nextReview: ReviewItem | undefined;

  if (action === "esign") {
    if (review.tier !== "signatory") {
      return {
        ok: false,
        error: "E-sign only allowed at signatory tier (M2-25)",
      };
    }
    if (!signatureMeaning?.trim()) {
      return { ok: false, error: "Signature meaning is required (Part 11)" };
    }
    review.status = "approved";
    review.signatureMeaning = signatureMeaning.trim();
    review.signedAt = new Date().toISOString();
    review.signedBy = actor;
    store.sectionStatus[review.section] = "final";
    store.syncLeafStatus(review.section, "final");
    recordAudit({
      actor,
      actorType: "human",
      action: "ESIGN",
      entity: "Section",
      entityId: review.section,
      detail: `Electronic signature: ${signatureMeaning.trim()}${
        comment ? ` · ${comment}` : ""
      } · MFA verified (demo)`,
      programId: review.programId,
    });
  } else if (action === "approve") {
    if (review.tier === "signatory") {
      return {
        ok: false,
        error: "Use esign action with signature meaning for signatory tier",
      };
    }
    review.status = "approved";
    const nxt = nextTier(review.tier);
    if (nxt) {
      nextReview = {
        id: `rv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        programId: review.programId,
        programCode: review.programCode,
        section: review.section,
        title: review.title,
        tier: nxt,
        assignee: assigneeForTier(nxt),
        status: "pending",
        dueDate: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10),
        flags: review.flags,
        aiGenerated: review.aiGenerated,
        confidence: review.confidence,
        submittedBy: actor,
        submittedAt: new Date().toISOString(),
      };
      store.sectionStatus[review.section] = "in_review";
      store.syncLeafStatus(review.section, "in_review");
    } else {
      store.sectionStatus[review.section] = "approved";
      store.syncLeafStatus(review.section, "approved");
    }
    recordAudit({
      actor,
      actorType: "human",
      action: "EDIT",
      entity: "Section",
      entityId: review.section,
      detail: `Approved at tier ${review.tier}${comment ? `: ${comment}` : ""}${
        nextReview ? ` · advanced to ${nextReview.tier}` : ""
      }`,
      programId: review.programId,
    });
  } else if (action === "reject") {
    review.status = "rejected";
    store.sectionStatus[review.section] = "drafting";
    store.syncLeafStatus(review.section, "drafting");
    recordAudit({
      actor,
      actorType: "human",
      action: "EDIT",
      entity: "Section",
      entityId: review.section,
      detail: `Rejected at tier ${review.tier}${comment ? `: ${comment}` : ""}`,
      programId: review.programId,
    });
  } else {
    review.status = "escalated";
    store.sectionStatus[review.section] = "flagged";
    store.syncLeafStatus(review.section, "flagged");
    recordAudit({
      actor,
      actorType: "human",
      action: "FLAG",
      entity: "Section",
      entityId: review.section,
      detail: `Escalated from ${review.tier}${comment ? `: ${comment}` : ""}`,
      programId: review.programId,
    });
  }

  upsertReview(review);
  if (nextReview) {
    store.reviewQueue = [nextReview, ...store.reviewQueue];
  }
  store.persist();
  return { ok: true, review, nextReview };
}

export function submitForReview(input: {
  programId: string;
  programCode: string;
  section: string;
  title: string;
  assignee?: string;
  submittedBy: string;
  confidence: ReviewItem["confidence"];
  flags: number;
  startTier?: ReviewTier;
}): ReviewItem {
  const tier = input.startTier ?? "qc";
  const item: ReviewItem = {
    id: `rv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    programId: input.programId,
    programCode: input.programCode,
    section: input.section,
    title: input.title,
    tier,
    assignee: input.assignee ?? assigneeForTier(tier),
    status: "pending",
    dueDate: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10),
    flags: input.flags,
    aiGenerated: true,
    confidence: input.confidence,
    submittedBy: input.submittedBy,
    submittedAt: new Date().toISOString(),
  };
  store.reviewQueue = [item, ...store.reviewQueue];
  store.sectionStatus[input.section] = "in_review";
  store.syncLeafStatus(input.section, "in_review");
  recordAudit({
    actor: input.submittedBy,
    actorType: "human",
    action: "EDIT",
    entity: "Section",
    entityId: input.section,
    detail: `Submitted for multi-tier review (tier: ${tier} → … → signatory)`,
    programId: input.programId,
  });
  store.persist();
  return item;
}

export type { SectionStatus };
