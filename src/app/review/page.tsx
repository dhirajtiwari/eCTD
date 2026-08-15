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
import { SIGNATURE_MEANINGS } from "@/lib/users";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";
import { NextStepBanner } from "@/components/layout/NextStepBanner";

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
  const { user } = useCurrentUser();
  const { programId } = useActiveProgram();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [commentFor, setCommentFor] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [esignFor, setEsignFor] = useState<string | null>(null);
  const [meaning, setMeaning] = useState<string>(SIGNATURE_MEANINGS[1]);
  const [mfaConfirmed, setMfaConfirmed] = useState(false);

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
        setToast(`E-signed by ${user.name} · MFA verified · section final (M2-25)`);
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

  return (
    <AppShell
      title="Review & sign"
      subtitle="Step 5 — approve each tier. Only the signatory e-sign can mark a section final."
    >
      {toast && (
        <div className="border-b border-accent/20 bg-accent-soft/50 px-4 py-2 text-center text-xs text-accent">
          {toast}
        </div>
      )}
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        <NextStepBanner
          step={5}
          title="After sign-off, package the sequence"
          href={`/validation/${programId}`}
          cta="Next: validate & ZIP"
        >
          Approve through the tiers. The last step is a signatory e-sign with
          meaning — that is what makes a section final.
        </NextStepBanner>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              l: "Pending",
              n: reviews.filter((r) => r.status === "pending").length,
            },
            {
              l: "In progress",
              n: reviews.filter((r) => r.status === "in_progress").length,
            },
            {
              l: "Escalated",
              n: escalated.length,
            },
            {
              l: "AI-origin",
              n: reviews.filter((r) => r.aiGenerated).length,
            },
          ].map((x) => (
            <Card key={x.l} padding="sm">
              <p className="text-[11px] uppercase tracking-wider text-slate">
                {x.l}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold">{x.n}</p>
            </Card>
          ))}
        </div>

        <Card padding="none">
          <div className="border-b border-line px-4 py-3">
            <CardHeader
              title="Assigned reviews"
              subtitle="Approve moves to the next person. Only e-sign at signatory makes it final."
              className="mb-0"
            />
          </div>
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-slate">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-2/80 text-[11px] uppercase tracking-wider text-slate">
                    <th className="px-4 py-2.5 font-medium">Section</th>
                    <th className="px-4 py-2.5 font-medium">Tier</th>
                    <th className="px-4 py-2.5 font-medium">Assignee</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Confidence</th>
                    <th className="px-4 py-2.5 font-medium">Due</th>
                    <th className="px-4 py-2.5 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((r) => {
                    const open =
                      r.status === "pending" || r.status === "in_progress";
                    return (
                      <tr
                        key={r.id}
                        className="border-b border-line/80 last:border-0 hover:bg-surface-2/50"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-accent">
                              {r.programCode}
                            </span>
                            <Link
                              href={`/drafting/${encodeURIComponent(r.section)}?programId=${r.programId}`}
                              className="font-medium hover:text-accent"
                            >
                              <span className="font-mono text-xs">
                                {r.section}
                              </span>{" "}
                              {r.title}
                            </Link>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate">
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
                          {esignFor === r.id && (
                            <div className="mt-2 max-w-md space-y-2 rounded-lg border border-verified/30 bg-verified-soft/40 p-2">
                              <p className="text-[11px] font-semibold text-verified">
                                Signatory e-signature (meaning required)
                              </p>
                              <select
                                value={meaning}
                                onChange={(e) => setMeaning(e.target.value)}
                                className="w-full rounded border border-line bg-surface px-2 py-1 text-xs"
                              >
                                {SIGNATURE_MEANINGS.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                              <label className="flex items-center gap-2 text-[11px] text-ink">
                                <input
                                  type="checkbox"
                                  checked={mfaConfirmed}
                                  onChange={(e) =>
                                    setMfaConfirmed(e.target.checked)
                                  }
                                />
                                MFA challenge completed (demo gate · GAP-06)
                              </label>
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant="verified"
                                  disabled={!mfaConfirmed}
                                  onClick={() =>
                                    void act(r.id, "esign", {
                                      signatureMeaning: meaning,
                                    })
                                  }
                                >
                                  <PenLine className="h-3.5 w-3.5" />
                                  Apply e-sign
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setEsignFor(null);
                                    setMfaConfirmed(false);
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          )}
                          {commentFor === r.id && (
                            <div className="mt-2 max-w-md space-y-2">
                              <textarea
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                                rows={2}
                                className="w-full rounded border border-line bg-surface px-2 py-1 text-xs"
                                placeholder="Reviewer comment…"
                              />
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
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {tierLabel[r.tier]}
                        </td>
                        <td className="px-4 py-3 text-xs">{r.assignee}</td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize",
                              reviewStatusStyle[r.status]
                            )}
                          >
                            {r.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <ConfidenceBadge confidence={r.confidence} />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate">
                          {formatDate(r.dueDate)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            {open && r.tier !== "signatory" && (
                              <Button
                                size="sm"
                                variant="verified"
                                title="Approve & advance tier"
                                onClick={() => void act(r.id, "approve")}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {open && r.tier === "signatory" && (
                              <Button
                                size="sm"
                                variant="verified"
                                title="E-sign final"
                                onClick={() => setEsignFor(r.id)}
                              >
                                <PenLine className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Comment"
                              onClick={() => {
                                setCommentFor(r.id);
                                setCommentText("");
                              }}
                            >
                              <MessageSquareText className="h-3.5 w-3.5" />
                            </Button>
                            {open && (
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Reject"
                                onClick={() => void act(r.id, "reject")}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {open && (
                              <Button
                                size="sm"
                                variant="danger"
                                title="Escalate"
                                onClick={() => void act(r.id, "escalate")}
                              >
                                <ShieldAlert className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="grid gap-3 md:grid-cols-2">
          <Card>
            <CardHeader
              title="Redline / comments"
              subtitle="Section-level comments with resolution (M2-24)"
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
              subtitle="Ambiguous content never auto-resolved (M2-26)"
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
    </AppShell>
  );
}
