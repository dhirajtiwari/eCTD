"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ConfidenceBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { apiGet, apiPost } from "@/lib/api-client";
import type { ReviewComment, ReviewItem } from "@/lib/types";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import {
  Check,
  Loader2,
  MessageSquareText,
  PenLine,
  ShieldAlert,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SIGNATURE_MEANINGS } from "@/lib/users";
import { SIGNATURE_MEANING_HELP, TIER_HELP } from "@/lib/draft-nav";
import { useCurrentUser } from "@/lib/user-context";
import { canActOnReviewTier, ROLES } from "@/lib/rbac";
import { useActiveProgram } from "@/lib/program-context";
import { NextStepBanner } from "@/components/layout/NextStepBanner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToastBar } from "@/components/ui/Toast";
import { DataTable, THead, Th, Tr, Td } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";

const tierLabel: Record<string, string> = {
  author: "Author",
  qc: "QC reviewer",
  scientific: "Scientific",
  regulatory_lead: "Regulatory lead",
  qa: "QA",
  signatory: "Signatory",
};

const reviewStatusStyle: Record<string, string> = {
  pending: "bg-pending-soft text-pending border-pending/20",
  in_progress: "bg-accent-soft text-accent border-accent/20",
  approved: "bg-verified-soft text-verified border-verified/20",
  rejected: "bg-flagged-soft text-flagged border-flagged/20",
  escalated: "bg-flagged-soft text-flagged border-flagged/30",
};

export default function ReviewQueuePage() {
  const { user, can } = useCurrentUser();
  const { programId } = useActiveProgram();
  const router = useRouter();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [commentFor, setCommentFor] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [esignFor, setEsignFor] = useState<string | null>(null);
  const [meaning, setMeaning] = useState<string>(SIGNATURE_MEANINGS[1]);
  const [mfaConfirmed, setMfaConfirmed] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<{
        reviews: ReviewItem[];
        comments: ReviewComment[];
      }>("/api/review");
      setReviews(data.reviews);
      setComments(data.comments ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (
    reviewId: string,
    action: "approve" | "reject" | "escalate" | "esign",
    extra?: { comment?: string; signatureMeaning?: string }
  ) => {
    try {
      const res = await apiPost<{
        ok: boolean;
        error?: string;
        nextReview?: ReviewItem;
      }>("/api/review", {
        reviewId,
        action,
        actor: user.name,
        comment: extra?.comment,
        signatureMeaning: extra?.signatureMeaning,
      });
      if (action === "esign") {
        setToast(`E-signed by ${user.name}. This leaf is now final.`);
      } else if (res.nextReview) {
        setToast(
          `${action} recorded · advanced to ${tierLabel[res.nextReview.tier]}`
        );
      } else {
        setToast(`${action} recorded for ${reviewId}`);
      }
      setEsignFor(null);
      setMfaConfirmed(false);
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Action failed");
    }
  };

  const submitComment = async (reviewId: string) => {
    if (!commentText.trim()) return;
    try {
      await apiPost("/api/review", {
        action: "comment",
        reviewId,
        actor: user.name,
        text: commentText.trim(),
      });
      setCommentText("");
      setCommentFor(null);
      setToast("Comment recorded");
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Comment failed");
    }
  };

  const escalated = reviews.filter((r) => r.status === "escalated");
  const myTiers = ROLES[user.roleId].reviewTiers;
  const roleFiltered =
    user.roleId === "lead" || user.roleId === "qa"
      ? reviews
      : reviews.filter((r) => canActOnReviewTier(user.roleId, r.tier));
  const visibleReviews = statusFilter
    ? roleFiltered.filter((r) => r.status === statusFilter)
    : roleFiltered;

  return (
    <AppShell
      title="Review & sign"
      subtitle={`${ROLES[user.roleId].label} — you act on ${myTiers.length ? myTiers.map((t) => tierLabel[t]).join(", ") : "no"} tier(s).`}
    >
      {toast && (
        <ToastBar message={toast} tone="info" onDismiss={() => setToast(null)} />
      )}
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        <NextStepBanner
          step={user.roleId === "qa" ? 1 : 5}
          title={
            user.roleId === "qa"
              ? "After e-sign, reconstruct the evidence"
              : "After sign-off, package the sequence"
          }
          href={user.roleId === "qa" ? "/audit" : `/validation/${programId}`}
          cta={user.roleId === "qa" ? "Next: audit trail" : "Next: validate & ZIP"}
        >
          Approve through the tiers. The last step is a signatory e-sign with
          meaning — that is what makes a section final.
        </NextStepBanner>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              l: "Pending",
              n: visibleReviews.filter((r) => r.status === "pending").length,
            },
            {
              l: "In progress",
              n: visibleReviews.filter((r) => r.status === "in_progress").length,
            },
            {
              l: "Escalated",
              n: escalated.length,
              filter: "escalated",
            },
            {
              l: "AI-origin",
              n: reviews.filter((r) => r.aiGenerated).length,
            },
          ].map((x) => (
            <button
              key={x.l}
              type="button"
              onClick={() =>
                "filter" in x && x.filter
                  ? setStatusFilter((cur) =>
                      cur === x.filter ? null : x.filter
                    )
                  : undefined
              }
              className="text-left"
            >
              <Card padding="sm">
                <p className="text-xs uppercase tracking-wider text-slate">
                  {x.l}
                  {"filter" in x && statusFilter === x.filter ? " · filtered" : ""}
                </p>
                <p className="mt-1 font-display text-2xl font-semibold">{x.n}</p>
              </Card>
            </button>
          ))}
        </div>

        <Card padding="none">
          <div className="border-b border-line px-4 py-3">
            <CardHeader
              title="Your review queue"
              subtitle="Approve only at your tier. Signatory e-sign is QA-only and is what makes a section final."
              className="mb-0"
            />
          </div>
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-slate">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : (
            <DataTable>
                <THead>
                  <tr>
                    <Th>Section</Th>
                    <Th>Tier</Th>
                    <Th>Assignee</Th>
                    <Th>Status</Th>
                    <Th>Confidence</Th>
                    <Th>Due</Th>
                    <Th>Actions</Th>
                  </tr>
                </THead>
                <tbody>
                  {visibleReviews.length === 0 && (
                    <tr>
                      <Td colSpan={7} className="py-8">
                        <EmptyState title="Queue empty">
                          {statusFilter
                            ? "No reviews match this filter."
                            : "Nothing at your tier. Generate a draft and submit it for review."}
                        </EmptyState>
                      </Td>
                    </tr>
                  )}
                  {visibleReviews.map((r) => {
                    const open =
                      r.status === "pending" || r.status === "in_progress";
                    const mine = canActOnReviewTier(user.roleId, r.tier);
                    return (
                      <Tr
                        key={r.id}
                        onClick={() =>
                          router.push(
                            `/drafting/${encodeURIComponent(r.section)}?programId=${r.programId}`
                          )
                        }
                      >
                        <Td>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-meta font-semibold text-ink">
                              {r.programCode}
                            </span>
                            <Link
                              href={`/drafting/${encodeURIComponent(r.section)}?programId=${r.programId}`}
                              className="font-medium hover:text-ink"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="font-mono text-meta">
                                {r.section}
                              </span>{" "}
                              {r.title}
                            </Link>
                          </div>
                          <div className="mt-0.5 text-meta text-slate">
                            From {r.submittedBy} ·{" "}
                            {formatDateTime(r.submittedAt)}
                            {r.flags > 0 && (
                              <span className="ml-2 text-flagged">
                                {r.flags} flags
                              </span>
                            )}
                            {r.signedAt && (
                              <span className="ml-2 text-verified">
                                e-signed
                              </span>
                            )}
                          </div>
                          {commentFor === r.id && (
                            <div
                              className="mt-2 max-w-md space-y-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Field label="Reviewer comment">
                                <textarea
                                  value={commentText}
                                  onChange={(e) => setCommentText(e.target.value)}
                                  rows={2}
                                  className="w-full rounded border border-line bg-surface px-2 py-1 text-body"
                                  placeholder="Reviewer comment…"
                                />
                              </Field>
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => void submitComment(r.id)}
                                >
                                  Post comment
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setCommentFor(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          )}
                        </Td>
                        <Td title={TIER_HELP[r.tier]}>{tierLabel[r.tier]}</Td>
                        <Td>{r.assignee}</Td>
                        <Td>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-meta font-medium capitalize",
                              reviewStatusStyle[r.status]
                            )}
                          >
                            {r.status.replace("_", " ")}
                          </span>
                        </Td>
                        <Td>
                          <ConfidenceBadge confidence={r.confidence} />
                        </Td>
                        <Td className="font-mono text-meta text-slate">
                          {formatDate(r.dueDate)}
                        </Td>
                        <Td>
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {mine && open && r.tier !== "signatory" && (
                              <Button
                                size="sm"
                                variant="verified"
                                title="Approve & advance tier"
                                aria-label="Approve and advance tier"
                                onClick={() => void act(r.id, "approve")}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {mine &&
                              can("review.esign") &&
                              open &&
                              r.tier === "signatory" && (
                              <Button
                                size="sm"
                                variant="verified"
                                title="E-sign final"
                                aria-label="Open signatory e-sign prompt"
                                onClick={() => {
                                  setEsignFor(r.id);
                                  setMfaConfirmed(false);
                                }}
                              >
                                <PenLine className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Comment"
                              aria-label="Add reviewer comment"
                              onClick={() => {
                                setCommentFor(r.id);
                                setCommentText("");
                              }}
                            >
                              <MessageSquareText className="h-3.5 w-3.5" />
                            </Button>
                            {mine && open && (
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Reject"
                                aria-label="Reject this review"
                                onClick={() => void act(r.id, "reject")}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {mine && open && (
                              <Button
                                size="sm"
                                variant="danger"
                                title="Escalate"
                                aria-label="Escalate this review"
                                onClick={() => void act(r.id, "escalate")}
                              >
                                <ShieldAlert className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
            </DataTable>
          )}
        </Card>

        <div className="grid gap-3 md:grid-cols-2">
          <Card>
            <CardHeader
              title="Redline / comments"
              subtitle="Comments stay on the section so the next tier can see them."
            />
            <div className="space-y-2">
              {comments.length === 0 && (
                <p className="text-xs text-slate">No comments yet.</p>
              )}
              {comments.slice(0, 8).map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-line bg-surface-2/50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{c.author}</span>
                    <span className="font-mono text-slate">
                      {formatDateTime(c.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate">{c.text}</p>
                </div>
              ))}
            </div>
          </Card>
          <Card className="border-flagged/20">
            <CardHeader
              title="Exception / escalation queue"
              subtitle="Ambiguous content is never auto-resolved."
            />
            <div className="space-y-2">
              {escalated.length === 0 && (
                <p className="text-xs text-slate">No escalations open.</p>
              )}
              {escalated.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-flagged/25 bg-flagged-soft/40 p-3 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <StatusBadge status="flagged" />
                    <span className="font-mono">
                      {r.section} {r.title}
                    </span>
                  </div>
                  <p className="mt-2 text-ink">
                    Escalated at {tierLabel[r.tier]} · {r.flags} flags ·{" "}
                    {r.programCode}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={!!esignFor}
        title="Signatory e-signature"
        confirmLabel="Apply e-sign"
        confirmDisabled={!mfaConfirmed}
        onCancel={() => {
          setEsignFor(null);
          setMfaConfirmed(false);
        }}
        onConfirm={() => {
          if (!esignFor) return;
          void act(esignFor, "esign", { signatureMeaning: meaning });
        }}
      >
        <p className="mb-3">
          This is the human gate that makes a section <strong>final</strong>.
          MFA here is a demo checkbox — not a production identity provider.
        </p>
        <Field
          label="Signature meaning"
          hint="Required. Displayed on the audit event and inspection pack."
        >
          <select
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            className="w-full rounded border border-line bg-surface px-2 py-1 text-xs text-ink"
          >
            {SIGNATURE_MEANINGS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </Field>
        <p className="mt-2 text-xs leading-relaxed text-slate">
          {SIGNATURE_MEANING_HELP[meaning] ??
            "Pick the meaning that matches what you actually did. It is stored on the audit event."}
        </p>
        <label className="mt-3 flex items-center gap-2 text-xs text-ink">
          <input
            type="checkbox"
            checked={mfaConfirmed}
            onChange={(e) => setMfaConfirmed(e.target.checked)}
          />
          MFA challenge completed (demo only)
        </label>
      </ConfirmDialog>
    </AppShell>
  );
}
