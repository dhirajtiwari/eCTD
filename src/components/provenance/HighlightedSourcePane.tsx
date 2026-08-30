"use client";

import { useEffect, useRef } from "react";
import type { ProvenanceRef, SourceDocument } from "@/lib/types";
import { enrichSource } from "@/lib/data/source-pages";
import {
  pageForOffset,
  splitHighlightForPage,
} from "@/lib/provenance-core";
import { cn } from "@/lib/utils";

/** Inline left-pane source viewer with live highlight */
export function HighlightedSourcePane({
  source,
  provenance,
  onOpenOverlay,
}: {
  source: SourceDocument;
  provenance: ProvenanceRef | null;
  onOpenOverlay?: () => void;
}) {
  const markRef = useRef<HTMLElement | null>(null);
  const enriched = enrichSource(source);
  const fullText = enriched.fullText ?? enriched.excerpt;
  const pages = enriched.pagesContent ?? [
    { page: 1, text: fullText, charOffset: 0 },
  ];

  const charStart = provenance?.charStart ?? -1;
  const charEnd = provenance?.charEnd ?? -1;
  const activePage =
    provenance?.page ??
    (charStart >= 0 ? pageForOffset(pages, charStart) : pages[0]?.page) ??
    1;
  const pageObj =
    pages.find((p) => p.page === activePage) ??
    pages[0] ??
    ({ page: 1, text: fullText, charOffset: 0 } as const);

  const split =
    provenance && charStart >= 0
      ? splitHighlightForPage(pageObj, charStart, charEnd)
      : null;

  useEffect(() => {
    if (markRef.current) {
      markRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [provenance?.id, activePage]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex flex-wrap gap-1.5 text-meta text-slate">
        <span className="rounded border border-line px-1.5 py-0.5">
          {enriched.type}
        </span>
        <span className="rounded border border-line px-1.5 py-0.5">
          v{enriched.version}
        </span>
        <span className="rounded border border-line px-1.5 py-0.5">
          {enriched.system}
        </span>
        {provenance?.page != null && (
          <span className="rounded border border-verified/30 bg-verified-soft px-1.5 py-0.5 font-mono text-verified">
            p.{provenance.page}
          </span>
        )}
      </div>
      <h3 className="font-display text-lg font-semibold">{enriched.title}</h3>

      {pages.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {pages.map((p) => {
            const hasHit =
              provenance &&
              (provenance.charEnd ?? 0) > p.charOffset &&
              (provenance.charStart ?? 0) < p.charOffset + p.text.length;
            return (
              <span
                key={p.page}
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-meta",
                  p.page === activePage
                    ? "bg-chrome text-white"
                    : hasHit
                      ? "bg-verified-soft text-verified"
                      : "bg-surface-2 text-slate"
                )}
              >
                p.{p.page}
              </span>
            );
          })}
        </div>
      )}

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
        <pre className="whitespace-pre-wrap rounded-lg border border-line bg-surface-2 p-3 font-mono text-meta leading-relaxed text-ink">
          {split?.hasHighlight ? (
            <>
              {split.before}
              <mark
                ref={markRef}
                className="rounded-sm bg-amber-200/95 px-0.5 text-ink ring-2 ring-amber-400/50"
              >
                {split.highlight}
              </mark>
              {split.after}
            </>
          ) : (
            pageObj.text
          )}
        </pre>
      </div>

      {provenance && (
        <div className="mt-2 space-y-1.5 border-t border-line pt-2">
          <div className="rounded-lg border border-verified/30 bg-verified-soft/50 p-2 text-meta text-verified">
            <div className="font-semibold">
              Citation active
              {provenance.page != null ? ` · p.${provenance.page}` : ""}
              {provenance.paragraph ? ` · ${provenance.paragraph}` : ""}
            </div>
            {provenance.snippet && (
              <p className="mt-1 font-mono text-meta leading-relaxed text-ink/80">
                “{provenance.snippet.slice(0, 200)}
                {provenance.snippet.length > 200 ? "…" : ""}”
              </p>
            )}
            {provenance.matchScore != null && (
              <p className="mt-1 text-meta text-slate">
                Span match {(provenance.matchScore * 100).toFixed(0)}% · chars{" "}
                {provenance.charStart}–{provenance.charEnd}
              </p>
            )}
          </div>
          {onOpenOverlay && (
            <button
              type="button"
              onClick={onOpenOverlay}
              className="w-full rounded-lg border border-accent/30 bg-accent-soft/50 py-1.5 text-meta font-medium text-accent hover:bg-accent-soft"
            >
              Open full-source overlay
            </button>
          )}
        </div>
      )}
    </div>
  );
}
