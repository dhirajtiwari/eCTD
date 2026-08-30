"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ExternalLink,
  FileText,
  Highlighter,
  Link2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfidenceBadge } from "@/components/ui/StatusBadge";
import {
  splitHighlightForPage,
  type OverlayHighlight,
} from "@/lib/provenance-core";
import { cn } from "@/lib/utils";

export function SourceOverlay({
  highlight,
  onClose,
  onJumpToBlock,
}: {
  highlight: OverlayHighlight;
  onClose: () => void;
  onJumpToBlock?: (blockId: string) => void;
}) {
  const [page, setPage] = useState(highlight.activePage);
  const highlightRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setPage(highlight.activePage);
  }, [highlight.activePage, highlight.provenance.id]);

  useEffect(() => {
    const t = setTimeout(() => {
      highlightRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 80);
    return () => clearTimeout(t);
  }, [page, highlight.charStart, highlight.charEnd]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pageObj = useMemo(
    () =>
      highlight.pages.find((p) => p.page === page) ?? highlight.pages[0],
    [highlight.pages, page]
  );

  const split = pageObj
    ? splitHighlightForPage(
        pageObj,
        highlight.charStart,
        highlight.charEnd
      )
    : null;

  const { provenance, source } = highlight;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-8">
      <div
        className="absolute inset-0 bg-chrome/55 backdrop-blur-[3px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Source provenance overlay"
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-lg)] animate-slide-in"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line bg-surface-2/80 px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FileText className="h-4 w-4 text-accent" />
              <span className="font-mono text-meta font-semibold text-ink">
                {source.id}
              </span>
              {provenance.page != null && (
                <span className="rounded bg-chrome px-1.5 py-0.5 font-mono text-meta text-white">
                  p.{provenance.page}
                  {provenance.pageEnd && provenance.pageEnd !== provenance.page
                    ? `–${provenance.pageEnd}`
                    : ""}
                </span>
              )}
              {provenance.paragraph && (
                <span className="font-mono text-meta text-slate">
                  {provenance.paragraph}
                </span>
              )}
              <ConfidenceBadge confidence={provenance.confidence} />
              {provenance.matchScore != null && (
                <span className="font-mono text-meta text-slate">
                  match {(provenance.matchScore * 100).toFixed(0)}%
                </span>
              )}
            </div>
            <h2 className="mt-1 truncate font-display text-sm font-semibold text-ink">
              {source.title}
            </h2>
            <p className="mt-0.5 text-meta text-slate">
              {source.type} · v{source.version} · {source.system} · effective{" "}
              {source.effectiveDate}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={onClose} title="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Claim mapping */}
        <div className="grid gap-2 border-b border-line bg-verified-soft/20 px-4 py-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center gap-1 text-meta font-semibold uppercase tracking-wider text-verified">
              <Highlighter className="h-3 w-3" />
              Source snippet
            </div>
            <p className="rounded-lg border border-verified/25 bg-surface p-2 font-mono text-meta leading-relaxed text-ink">
              “{highlight.snippet || provenance.snippet || "—"}”
            </p>
          </div>
          <div>
            <div className="mb-1 flex items-center gap-1 text-meta font-semibold uppercase tracking-wider text-accent">
              <Link2 className="h-3 w-3" />
              Draft claim supported
            </div>
            <p className="rounded-lg border border-accent/20 bg-surface p-2 text-meta leading-relaxed text-ink">
              {highlight.draftClaim || provenance.claimText || "—"}
            </p>
            {highlight.blockId && onJumpToBlock && (
              <button
                type="button"
                className="mt-1.5 inline-flex items-center gap-1 text-meta font-medium text-accent hover:underline"
                onClick={() => onJumpToBlock(highlight.blockId!)}
              >
                <ExternalLink className="h-3 w-3" />
                Jump to draft block
              </button>
            )}
          </div>
        </div>

        {/* Page tabs */}
        {highlight.pages.length > 1 && (
          <div className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2">
            {highlight.pages.map((p) => {
              const active = p.page === page;
              const hasHit =
                highlight.charEnd > p.charOffset &&
                highlight.charStart < p.charOffset + p.text.length;
              return (
                <button
                  key={p.page}
                  type="button"
                  onClick={() => setPage(p.page)}
                  className={cn(
                    "shrink-0 rounded-md px-2.5 py-1 font-mono text-meta transition-colors",
                    active
                      ? "bg-chrome text-white"
                      : hasHit
                        ? "bg-verified-soft text-verified border border-verified/30"
                        : "bg-surface-2 text-slate hover:text-ink"
                  )}
                >
                  p.{p.page}
                  {hasHit && !active ? " ●" : ""}
                </button>
              );
            })}
          </div>
        )}

        {/* Document body with highlight */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-paper p-4">
          <div className="mx-auto max-w-2xl rounded-xl border border-line bg-surface p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between text-meta uppercase tracking-wider text-slate">
              <span>Page {pageObj?.page ?? "—"}</span>
              <span className="font-mono normal-case">
                chars {highlight.charStart}–{highlight.charEnd}
              </span>
            </div>
            <pre className="whitespace-pre-wrap font-mono text-[12.5px] leading-[1.75] text-ink">
              {split?.hasHighlight ? (
                <>
                  {split.before}
                  <mark
                    ref={highlightRef}
                    className="rounded-sm bg-amber-200/90 px-0.5 text-ink ring-2 ring-amber-400/60 ring-offset-1"
                  >
                    {split.highlight}
                  </mark>
                  {split.after}
                </>
              ) : (
                <>
                  {pageObj?.text}
                  {!split?.hasHighlight && (
                    <span className="mt-4 block rounded border border-pending/30 bg-pending-soft/40 p-2 text-meta text-pending">
                      Highlight is on another page — use the page tabs marked ●
                    </span>
                  )}
                </>
              )}
            </pre>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-meta text-slate">
          <span>
            CTD {provenance.ctdSection}
            {provenance.datasetId ? ` · ${provenance.datasetId}` : ""}
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={onClose}
            aria-label="Close source overlay (Esc)"
          >
            Close (Esc)
          </Button>
        </div>
      </div>
    </div>
  );
}
