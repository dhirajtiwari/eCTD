import { cn } from "@/lib/utils";
import type { Confidence, SectionStatus } from "@/lib/types";
import { statusLabel, confidenceLabel } from "@/lib/utils";

const statusStyles: Record<SectionStatus, string> = {
  not_started: "bg-surface-2 text-slate border-line",
  drafting: "bg-accent-soft text-accent border-accent/20",
  flagged: "bg-flagged-soft text-flagged border-flagged/25",
  in_review: "bg-pending-soft text-pending border-pending/25",
  approved: "bg-verified-soft text-verified border-verified/25",
  final: "bg-verified-soft text-verified border-verified/40",
  published: "bg-ink text-white border-ink",
};

const confidenceStyles: Record<Confidence, string> = {
  high: "bg-verified-soft text-verified border-verified/25",
  medium: "bg-pending-soft text-pending border-pending/25",
  low: "bg-flagged-soft text-flagged border-flagged/25",
  abstain: "bg-flagged-soft text-flagged border-flagged/40",
};

export function StatusBadge({
  status,
  className,
}: {
  status: SectionStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide",
        statusStyles[status],
        className
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          status === "flagged" && "bg-flagged",
          status === "in_review" && "bg-pending",
          (status === "approved" || status === "final" || status === "published") &&
            "bg-verified",
          status === "drafting" && "bg-accent",
          status === "not_started" && "bg-slate-soft"
        )}
      />
      {statusLabel(status)}
    </span>
  );
}

export function ConfidenceBadge({
  confidence,
  className,
}: {
  confidence: Confidence;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium font-mono",
        confidenceStyles[confidence],
        className
      )}
    >
      {confidenceLabel(confidence)}
    </span>
  );
}

export function SeverityBadge({
  severity,
}: {
  severity: "error" | "warning" | "info";
}) {
  const styles = {
    error: "bg-flagged-soft text-flagged border-flagged/25",
    warning: "bg-pending-soft text-pending border-pending/25",
    info: "bg-accent-soft text-accent border-accent/20",
  };
  return (
    <span
      className={cn(
        "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider",
        styles[severity]
      )}
    >
      {severity}
    </span>
  );
}
