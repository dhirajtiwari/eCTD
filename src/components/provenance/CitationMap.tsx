"use client";

import { ArrowRight, CheckCircle2, Highlighter, Map } from "lucide-react";
import type { CitationLink } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ConfidenceBadge } from "@/components/ui/StatusBadge";

export function CitationMap({
  citations,
  activeId,
  onSelect,
  className,
}: {
  citations: CitationLink[];
  activeId?: string | null;
  onSelect: (link: CitationLink) => void;
  className?: string;
}) {
  if (!citations.length) {
    return (
      <div className={cn("rounded-lg border border-dashed border-line p-3 text-[11px] text-slate", className)}>
        No citations yet. Generate a draft to build the provenance map.
      </div>
    );
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-ink">
        <Map className="h-3.5 w-3.5 text-accent" />
        Citation map · {citations.length}
      </div>
      {citations.map((c, i) => {
        const p = c.provenance;
        const active = activeId === c.id;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelect(c)}
            className={cn(
              "w-full rounded-lg border px-2.5 py-2 text-left transition-all hover:border-accent/40 hover:shadow-sm",
              active
                ? "border-accent bg-accent-soft/50 ring-1 ring-accent/20"
                : "border-line bg-surface"
            )}
          >
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[10px] text-slate">#{i + 1}</span>
              <span className="font-mono text-[10px] font-semibold text-accent">
                {p.sourceId}
              </span>
              {p.page != null && (
                <span className="rounded bg-surface-2 px-1 font-mono text-[10px] text-slate">
                  p.{p.page}
                </span>
              )}
              <ConfidenceBadge confidence={p.confidence} />
              {c.resolved ? (
                <CheckCircle2 className="ml-auto h-3 w-3 text-verified" />
              ) : (
                <span className="ml-auto text-[9px] text-pending">weak match</span>
              )}
            </div>
            <div className="mt-1.5 flex items-start gap-1 text-[10px] text-slate">
              <span className="line-clamp-2 flex-1 text-ink/80">
                {c.draftSnippet}
              </span>
              <ArrowRight className="mt-0.5 h-3 w-3 shrink-0 text-slate-soft" />
            </div>
            <div className="mt-1 flex items-start gap-1 rounded bg-verified-soft/40 px-1.5 py-1 text-[10px] text-verified">
              <Highlighter className="mt-0.5 h-3 w-3 shrink-0" />
              <span className="line-clamp-2 font-mono">
                {p.snippet?.slice(0, 140) || "Open to locate in source"}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
