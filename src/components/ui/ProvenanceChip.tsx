"use client";

import { cn } from "@/lib/utils";
import type { Confidence, ProvenanceRef } from "@/lib/types";
import { FileText, Quote } from "lucide-react";

const edge: Record<Confidence, string> = {
  high: "border-l-verified bg-verified-soft/60 text-ink",
  medium: "border-l-pending bg-pending-soft/70 text-ink",
  low: "border-l-flagged bg-flagged-soft/70 text-ink",
  abstain: "border-l-flagged bg-flagged-soft text-flagged",
};

export function ProvenanceChip({
  provenance,
  onClick,
  compact,
  className,
}: {
  provenance: ProvenanceRef;
  onClick?: (p: ProvenanceRef) => void;
  compact?: boolean;
  className?: string;
}) {
  const conf = provenance.confidence;
  const page = provenance.page != null ? ` · p.${provenance.page}` : "";
  const ds = provenance.datasetId ? ` · ${provenance.datasetId}` : "";
  const tip = [
    provenance.sourceDoc,
    page ? `page ${provenance.page}` : null,
    provenance.paragraph,
    provenance.snippet ? `“${provenance.snippet.slice(0, 180)}”` : null,
    provenance.matchScore != null
      ? `match ${(provenance.matchScore * 100).toFixed(0)}%`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <button
      type="button"
      onClick={() => onClick?.(provenance)}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-md border border-line border-l-[3px] px-1.5 py-0.5 text-left transition-colors hover:border-line-strong hover:shadow-sm",
        edge[conf],
        className
      )}
      title={tip}
    >
      {provenance.snippet ? (
        <Quote className="h-3 w-3 shrink-0 opacity-60" />
      ) : (
        <FileText className="h-3 w-3 shrink-0 opacity-60" />
      )}
      <span className="font-mono text-[10.5px] leading-tight tracking-tight truncate">
        {compact ? (
          <>
            {provenance.sourceId}
            {page}
          </>
        ) : (
          <>
            {provenance.ctdSection} · {provenance.sourceId}
            {page}
            {ds}
          </>
        )}
      </span>
    </button>
  );
}
