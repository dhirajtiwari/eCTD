import { cn } from "@/lib/utils";
import type { Confidence, SectionStatus } from "@/lib/types";
import { statusLabel, confidenceLabel } from "@/lib/utils";
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Info,
  MinusCircle,
  Package,
  PenLine,
  ShieldCheck,
  XCircle,
} from "lucide-react";

const statusStyles: Record<SectionStatus, string> = {
  not_started: "bg-surface-2 text-slate border-line",
  drafting: "bg-accent-soft text-accent border-accent/20",
  flagged: "bg-flagged-soft text-flagged border-flagged/25",
  in_review: "bg-pending-soft text-pending border-pending/25",
  approved: "bg-verified-soft text-verified border-verified/25",
  final: "bg-verified-soft text-verified border-verified/40",
  published: "bg-chrome text-white border-chrome",
};

const statusIcon: Record<SectionStatus, typeof Circle> = {
  not_started: Circle,
  drafting: PenLine,
  flagged: AlertTriangle,
  in_review: Clock,
  approved: Check,
  final: ShieldCheck,
  published: Package,
};

const confidenceStyles: Record<Confidence, string> = {
  high: "bg-verified-soft text-verified border-verified/25",
  medium: "bg-pending-soft text-pending border-pending/25",
  low: "bg-flagged-soft text-flagged border-flagged/25",
  abstain: "bg-flagged-soft text-flagged border-flagged/40",
};

const confidenceIcon: Record<Confidence, typeof CheckCircle2> = {
  high: CheckCircle2,
  medium: MinusCircle,
  low: AlertTriangle,
  abstain: Ban,
};

export function StatusBadge({
  status,
  className,
}: {
  status: SectionStatus;
  className?: string;
}) {
  const Icon = statusIcon[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-meta font-medium tracking-wide",
        statusStyles[status],
        className
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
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
  const Icon = confidenceIcon[confidence];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-meta font-medium font-mono",
        confidenceStyles[confidence],
        className
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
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
  const Icon = severity === "error" ? XCircle : severity === "warning" ? AlertTriangle : Info;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-meta font-medium tracking-wide",
        styles[severity]
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {severity}
    </span>
  );
}
