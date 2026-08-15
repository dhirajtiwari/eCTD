"use client";

import { Suspense, use, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronRight,
  Database,
  FileDown,
  FileText,
  Loader2,
  MessageSquare,
  PanelRightOpen,
  Play,
  Save,
  ShieldCheck,
  Sparkles,
  Table2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { NextStepBanner } from "@/components/layout/NextStepBanner";
import { ProvenanceChip } from "@/components/ui/ProvenanceChip";
import { ConfidenceBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MarkdownContent } from "@/components/ui/MarkdownContent";
import { SourceOverlay } from "@/components/provenance/SourceOverlay";
import { CitationMap } from "@/components/provenance/CitationMap";
import { HighlightedSourcePane } from "@/components/provenance/HighlightedSourcePane";
import { apiGet, apiPost, apiPut } from "@/lib/api-client";
import type {
  AgentActivity,
  CitationLink,
  DraftBlock,
  ProvenanceRef,
  SectionStatus,
  SourceDocument,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { stabilityTable as defaultTable } from "@/lib/data/mock";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";
import {
  buildCitationMapFromBlocks,
  buildOverlayHighlightClient,
  type OverlayHighlight,
} from "@/lib/provenance-core";

type DraftResponse = {
  sectionId: string;
  title: string;
  domain: string;
  domainLabel: string;
  status: SectionStatus;
  blocks: DraftBlock[];
  sources: SourceDocument[];
  table: { headers: string[]; rows: string[][] };
  finalization: { allowed: boolean; reason: string };
  programId?: string;
  citations?: CitationLink[];
};

type GenerateResponse = {
  sectionId: string;
  blocks: DraftBlock[];
  critic: {
    passed: boolean;
    findings: { blockId: string; severity: string; message: string }[];
    overallConfidence: string;
    unsupportedClaims?: string[];
    recommendedEdits?: string[];
  };
  abstentions: string[];
  modelVersion: string;
  humanGateRequired: boolean;
  activity: AgentActivity[];
  domain?: string;
  llmUsed?: boolean;
  sopVersionsUsed?: { sopId: string; code: string; version: string }[];
};

export default function DraftingWorkspacePage({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center text-slate">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading workspace…
        </div>
      }
    >
      <DraftingWorkspaceInner params={params} />
    </Suspense>
  );
}

function DraftingWorkspaceInner({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  const { user } = useCurrentUser();
  const { setProgramId: rememberProgram } = useActiveProgram();
  const { sectionId: raw } = use(params);
  const sectionId = decodeURIComponent(raw);
  const searchParams = useSearchParams();
  const programIdParam = searchParams.get("programId");

  const [blocks, setBlocks] = useState<DraftBlock[]>([]);
  const [sources, setSources] = useState<SourceDocument[]>([]);
  const [status, setStatus] = useState<SectionStatus>("drafting");
  const [table, setTable] = useState(defaultTable);
  const [title, setTitle] = useState(sectionId);
  const [domainLabel, setDomainLabel] = useState("Agent");
  const [programId, setProgramId] = useState(programIdParam ?? "prg-nx-401");
  const [finalization, setFinalization] = useState({
    allowed: false,
    reason: "",
  });
  const [activeSource, setActiveSource] = useState<SourceDocument | null>(null);
  const [selectedProv, setSelectedProv] = useState<ProvenanceRef | null>(null);
  const [prompt, setPrompt] = useState("");
  const [railOpen, setRailOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [activity, setActivity] = useState<AgentActivity[]>([]);
  const [criticNote, setCriticNote] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [citations, setCitations] = useState<CitationLink[]>([]);
  const [overlay, setOverlay] = useState<OverlayHighlight | null>(null);
  const [activeCitationId, setActiveCitationId] = useState<string | null>(null);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<DraftResponse>(
        `/api/drafts/${encodeURIComponent(sectionId)}${
          programIdParam ? `?programId=${encodeURIComponent(programIdParam)}` : ""
        }`
      );
      setBlocks(data.blocks);
      setSources(data.sources);
      setStatus(data.status);
      setTable(data.table);
      setTitle(data.title);
      setDomainLabel(data.domainLabel);
      setFinalization(data.finalization);
      setProgramId(programIdParam ?? data.programId ?? "prg-nx-401");
      setActiveSource(data.sources[0] ?? null);
      setCitations(
        data.citations ??
          buildCitationMapFromBlocks(data.blocks, data.sources)
      );
      setDirty(false);
      const act = await apiGet<{ activity: AgentActivity[] }>(
        "/api/agents/activity"
      );
      setActivity(act.activity);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [sectionId, programIdParam]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (programId) rememberProgram(programId);
  }, [programId, rememberProgram]);

  const openProvenance = (
    p: ProvenanceRef,
    opts?: { blockId?: string; openOverlay?: boolean }
  ) => {
    setSelectedProv(p);
    setActiveCitationId(p.id);
    setFocusedBlockId(opts?.blockId ?? p.blockId ?? null);
    const src = sources.find((s) => s.id === p.sourceId) ?? sources[0];
    if (src) setActiveSource(src);
    if (opts?.openOverlay !== false) {
      const hl = buildOverlayHighlightClient(
        p,
        sources,
        {
          draftClaim: p.claimText,
          blockId: opts?.blockId ?? p.blockId,
        }
      );
      if (hl) setOverlay(hl);
    }
  };

  const onProvClick = (p: ProvenanceRef, blockId?: string) => {
    openProvenance(p, { blockId, openOverlay: true });
  };

  const onCitationSelect = (link: CitationLink) => {
    openProvenance(link.provenance, {
      blockId: link.blockId,
      openOverlay: true,
    });
  };

  const updateBlockContent = (id: string, content: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, content } : b))
    );
    setDirty(true);
  };

  const saveEdits = async () => {
    setBusy(true);
    try {
      const data = await apiPut<DraftResponse>(
        `/api/drafts/${encodeURIComponent(sectionId)}`,
        {
          blocks,
          actor: user.name,
          programId,
        }
      );
      setBlocks(data.blocks);
      setStatus(data.status);
      setFinalization(data.finalization);
      setDirty(false);
      setEditingId(null);
      setToast("Human edit saved · audit recorded");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const runGenerate = async () => {
    setBusy(true);
    setToast(null);
    setCriticNote(null);
    try {
      const result = await apiPost<GenerateResponse>(
        `/api/drafts/${encodeURIComponent(sectionId)}/generate`,
        {
          programId,
          instruction: prompt || undefined,
        }
      );
      setActivity(result.activity);
      setStatus(
        result.abstentions.length || !result.critic.passed
          ? "flagged"
          : "drafting"
      );
      setCriticNote(
        `${result.llmUsed === false ? "Template" : "LLM"} critic ${
          result.critic.passed ? "passed" : "flagged"
        } · ${result.critic.findings.length} findings · ${result.modelVersion}${
          result.critic.unsupportedClaims?.length
            ? ` · ${result.critic.unsupportedClaims.length} unsupported claim(s)`
            : ""
        }`
      );
      const sopPin = result.sopVersionsUsed?.length
        ? ` · SOP pin ${result.sopVersionsUsed.map((s) => `${s.code} v${s.version}`).join(", ")}`
        : "";
      setToast(
        result.abstentions.length
          ? `${result.llmUsed === false ? "Template" : "LangGraph LLM"} draft · ${result.abstentions.length} abstention(s) · human gate required${sopPin}`
          : `${result.llmUsed === false ? "Template" : "LangGraph LLM"} draft ready · grounded provenance · human gate required${sopPin}`
      );
      setPrompt("");
      setDirty(false);
      const data = await apiGet<DraftResponse>(
        `/api/drafts/${encodeURIComponent(sectionId)}?programId=${encodeURIComponent(programId)}`
      );
      setBlocks(data.blocks);
      setSources(data.sources);
      setCitations(
        data.citations ??
          buildCitationMapFromBlocks(data.blocks, data.sources)
      );
      setFinalization(data.finalization);
      setTitle(data.title);
      setDomainLabel(data.domainLabel);
      // Prefer first resolved citation for left-pane highlight (overlay on click)
      const firstCite = (
        data.citations ??
        buildCitationMapFromBlocks(data.blocks, data.sources)
      )[0];
      if (firstCite) {
        setSelectedProv(firstCite.provenance);
        setActiveCitationId(firstCite.id);
        const src =
          data.sources.find((s) => s.id === firstCite.provenance.sourceId) ??
          data.sources[0];
        if (src) setActiveSource(src);
      }
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Generate failed");
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async () => {
    if (dirty) {
      setToast("Save human edits before submitting for review");
      return;
    }
    setBusy(true);
    try {
      await apiPost(
        `/api/drafts/${encodeURIComponent(sectionId)}/submit-review`,
        { actor: user.name, programId }
      );
      setStatus("in_review");
      setToast("Submitted to multi-tier review queue (M2-23)");
      const data = await apiGet<DraftResponse>(
        `/api/drafts/${encodeURIComponent(sectionId)}?programId=${encodeURIComponent(programId)}`
      );
      setFinalization(data.finalization);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  };

  const claims = useMemo(
    () => blocks.filter((b) => b.type === "narrative" || b.type === "table"),
    [blocks]
  );

  const citationCount = citations.length;
  const sopSources = sources.filter(
    (s) => s.system === "SOP" || s.type === "SOP"
  );
  const dossierSources = sources.filter((s) => s.id.startsWith("ddoc"));

  return (
    <AppShell
      title={`Drafting · ${sectionId} ${title}`}
      subtitle={`Step 4 — generate from this dossier’s sources and SOPs, then edit. Human sign-off is still required.`}
      actions={
        <div className="flex items-center gap-2">
          <StatusBadge status={status} />
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setRailOpen((v) => !v)}
          >
            <PanelRightOpen className="h-3.5 w-3.5" />
          </Button>
        </div>
      }
    >
      {toast && (
        <div className="border-b border-verified/20 bg-verified-soft/50 px-4 py-2 text-center text-xs text-verified">
          {toast}
        </div>
      )}
      <div className="border-b border-line px-4 py-2">
        <NextStepBanner
          step={4}
          title={
            status === "final"
              ? "This leaf is signed final — package it"
              : "Generate or edit, then submit for review"
          }
          href={status === "final" ? `/validation/${programId}` : "/review"}
          cta={status === "final" ? "Validate & ZIP" : "Go to review queue"}
        >
          Left: sources for this dossier and SOPs. Center: the draft. Right:
          citations. Agents cannot finalize — only a signatory e-sign can.
        </NextStepBanner>
      </div>
      <div className="flex h-[calc(100vh-12.5rem)] min-h-0">
        <aside className="flex w-[320px] shrink-0 flex-col border-r border-line bg-surface">
          <div className="border-b border-line px-3 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate">
              Source viewer · dossier then SOP then library
            </div>
            <p className="mt-1 text-[10px] text-slate">
              {dossierSources.length} dossier file
              {dossierSources.length === 1 ? "" : "s"} · {sopSources.length} SOP
              {sopSources.length === 1 ? "" : "s"} · {sources.length} retrieved
            </p>
            <div className="mt-1 font-mono text-xs font-medium text-ink">
              {activeSource?.id ?? "—"}
              {selectedProv?.page != null && (
                <span className="ml-2 text-verified">p.{selectedProv.page}</span>
              )}
            </div>
          </div>
          <div className="flex gap-1 overflow-x-auto border-b border-line px-2 py-1.5">
            {sources.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setActiveSource(s);
                  setSelectedProv(null);
                }}
                className={cn(
                  "shrink-0 rounded-md px-2 py-1 font-mono text-[10px] transition-colors",
                  activeSource?.id === s.id
                    ? "bg-ink text-white"
                    : "bg-surface-2 text-slate hover:text-ink"
                )}
              >
                {s.id}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {activeSource ? (
              <HighlightedSourcePane
                source={activeSource}
                provenance={
                  selectedProv?.sourceId === activeSource.id
                    ? selectedProv
                    : null
                }
                onOpenOverlay={() => {
                  if (selectedProv) {
                    openProvenance(selectedProv, {
                      blockId: selectedProv.blockId,
                      openOverlay: true,
                    });
                  }
                }}
              />
            ) : (
              <p className="text-xs text-slate">
                No sources for this section yet. Run Generate to retrieve
                allow-listed data-room documents.
              </p>
            )}
          </div>
          <div className="border-t border-line p-2">
            <div className="flex items-center gap-1.5 text-[10px] text-slate">
              <Database className="h-3 w-3" />
              Click a provenance chip → overlay with exact snippet highlight
            </div>
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col bg-paper">
          <div className="flex items-center justify-between gap-2 border-b border-line bg-surface/80 px-4 py-2">
            <div className="flex items-center gap-2 text-xs text-slate">
              <span className="font-mono font-medium text-ink">{sectionId}</span>
              <ChevronRight className="h-3 w-3" />
              <span>{domainLabel}</span>
              {dirty && (
                <span className="rounded bg-pending-soft px-1.5 py-0.5 text-[10px] text-pending">
                  Unsaved edits
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                disabled={busy || !dirty || status === "final"}
                onClick={() => void saveEdits()}
              >
                <Save className="h-3.5 w-3.5" />
                Save edits
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy || status === "final"}
                onClick={() => void runGenerate()}
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                Re-run agent
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy || status === "final"}
                onClick={() => void runGenerate()}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Critic pass
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={busy || status === "final" || !blocks.length}
                onClick={() => void submitReview()}
              >
                Submit for review
              </Button>
              <a
                href={`/api/export/section/${encodeURIComponent(sectionId)}?format=docx&programId=${encodeURIComponent(programId)}`}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-xs)] border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-surface-2",
                  (!blocks.length || busy) && "pointer-events-none opacity-45"
                )}
                title="Download CTD leaf as DOCX (authoring intermediate)"
              >
                <FileText className="h-3.5 w-3.5" />
                DOCX
              </a>
              <a
                href={`/api/export/section/${encodeURIComponent(sectionId)}?format=pdf&programId=${encodeURIComponent(programId)}`}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-xs)] border border-transparent bg-ink px-2.5 text-xs font-medium text-white hover:bg-ink-elevated",
                  (!blocks.length || busy) && "pointer-events-none opacity-45"
                )}
                title="Download CTD leaf PDF (eCTD leaf candidate — US Letter)"
              >
                <FileDown className="h-3.5 w-3.5" />
                PDF leaf
              </a>
            </div>
          </div>

          {criticNote && (
            <div className="border-b border-line bg-accent-soft/40 px-4 py-1.5 text-[11px] text-accent">
              {criticNote}
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {loading ? (
              <div className="flex h-40 items-center justify-center text-slate">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading draft…
              </div>
            ) : blocks.length === 0 ? (
              <div className="mx-auto max-w-md rounded-xl border border-dashed border-line p-8 text-center">
                <p className="text-sm text-slate">
                  No draft for {sectionId} yet. Run the agent to generate a
                  grounded draft from the data room.
                </p>
                <Button
                  className="mt-4"
                  variant="primary"
                  disabled={busy}
                  onClick={() => void runGenerate()}
                >
                  <Sparkles className="h-4 w-4" />
                  Generate draft
                </Button>
              </div>
            ) : (
              <div className="mx-auto max-w-2xl space-y-4">
                {blocks.map((block) => {
                  if (block.type === "heading") {
                    return (
                      <h2
                        key={block.id}
                        className="font-display text-xl font-semibold tracking-tight"
                      >
                        {block.content}
                      </h2>
                    );
                  }
                  if (block.type === "flag") {
                    return (
                      <div
                        key={block.id}
                        className="rounded-xl border border-flagged/30 bg-flagged-soft p-4"
                      >
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-flagged" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-flagged">
                                Agent abstention
                              </span>
                              <ConfidenceBadge confidence="abstain" />
                            </div>
                            <MarkdownContent
                              className="mt-1 text-sm"
                              content={block.content}
                            />
                            <p className="mt-2 text-[11px] text-flagged/80">
                              {block.flagReason} · routed to named owner (M2-26)
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  if (block.type === "table") {
                    return (
                      <div
                        key={block.id}
                        className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm"
                      >
                        <div className="flex items-center justify-between border-b border-line bg-surface-2 px-3 py-2">
                          <div className="flex items-center gap-2 text-xs font-medium">
                            <Table2 className="h-3.5 w-3.5 text-verified" />
                            Programmatic table · CC-03
                          </div>
                          {block.provenance?.map((p) => (
                            <ProvenanceChip
                              key={p.id}
                              provenance={p}
                              compact
                              onClick={(prov) => onProvClick(prov, block.id)}
                            />
                          ))}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-line bg-paper/50">
                                {table.headers.map((h) => (
                                  <th
                                    key={h}
                                    className="px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate"
                                  >
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {table.rows.map((row, i) => (
                                <tr
                                  key={i}
                                  className="border-b border-line/70 last:border-0"
                                >
                                  {row.map((cell, j) => (
                                    <td
                                      key={j}
                                      className={cn(
                                        "px-3 py-2",
                                        j >= 3 && "font-mono tabular-nums"
                                      )}
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  }
                  const isEditing = editingId === block.id;
                  return (
                    <div
                      key={block.id}
                      id={`block-${block.id}`}
                      className={cn(
                        "group relative rounded-xl border bg-surface p-4 shadow-sm transition-shadow hover:shadow-md",
                        block.isAi
                          ? "border-line border-l-[3px] border-l-verified"
                          : "border-line",
                        focusedBlockId === block.id &&
                          "ring-2 ring-accent/40 border-accent/40"
                      )}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-verified">
                          {block.isAi ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Bot className="h-3 w-3 shrink-0" />
                              <span className="truncate">
                                LLM-assisted · editable
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate">Human / system</span>
                          )}
                          {block.confidence && (
                            <ConfidenceBadge confidence={block.confidence} />
                          )}
                        </div>
                        {block.isAi && status !== "final" && (
                          <button
                            type="button"
                            className="relative z-10 shrink-0 rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent hover:bg-accent hover:text-white"
                            onClick={() =>
                              setEditingId(isEditing ? null : block.id)
                            }
                          >
                            {isEditing ? "Done" : "Edit"}
                          </button>
                        )}
                      </div>
                      {isEditing ? (
                        <textarea
                          value={block.content}
                          onChange={(e) =>
                            updateBlockContent(block.id, e.target.value)
                          }
                          rows={8}
                          className="w-full rounded-lg border border-accent/30 bg-paper p-2 font-mono text-[13px] leading-[1.7] outline-none focus:ring-2 focus:ring-accent/20"
                        />
                      ) : (
                        <MarkdownContent content={block.content} />
                      )}
                      {block.provenance && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {block.provenance.map((p) => (
                            <ProvenanceChip
                              key={p.id}
                              provenance={p}
                              onClick={(prov) => onProvClick(prov, block.id)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-line bg-surface p-3">
            <div className="mx-auto flex max-w-2xl items-end gap-2">
              <div className="relative flex-1">
                <MessageSquare className="absolute left-3 top-3 h-4 w-4 text-slate-soft" />
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={2}
                  disabled={status === "final"}
                  placeholder='Ask the agent… e.g. "Expand photostability narrative from PH-88 only"'
                  className="w-full resize-none rounded-xl border border-line bg-surface-2 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:opacity-50"
                />
              </div>
              <Button
                variant="primary"
                size="lg"
                disabled={busy || status === "final"}
                onClick={() => void runGenerate()}
              >
                <Sparkles className="h-4 w-4" />
                Generate
              </Button>
            </div>
            <p className="mx-auto mt-1.5 max-w-2xl text-center text-[10px] text-slate-soft">
              POST /api/drafts/…/generate · orchestrator → retrieval → specialist
              → critic · never final without e-sign
            </p>
          </div>
        </section>

        {railOpen && (
          <aside className="flex w-[300px] shrink-0 flex-col border-l border-line bg-surface animate-slide-in">
            <div className="border-b border-line px-3 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate">
                Status · citations · agents
              </div>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-3">
              <Card padding="sm">
                <div className="text-[11px] font-semibold text-ink">
                  Section state
                </div>
                <div className="mt-2 space-y-1.5 text-xs">
                  <Row k="Status" v={<StatusBadge status={status} />} />
                  <Row k="Title" v={title} />
                  <Row k="Domain" v={domainLabel} />
                  <Row
                    k="Program"
                    v={<span className="font-mono text-[10px]">{programId}</span>}
                  />
                  <Row
                    k="SOP bound"
                    v={
                      <span className="font-mono text-[10px]">
                        SOP-REG-014 v3.2
                      </span>
                    }
                  />
                </div>
              </Card>

              <CitationMap
                citations={citations}
                activeId={activeCitationId}
                onSelect={onCitationSelect}
              />

              <div>
                <div className="mb-2 text-[11px] font-semibold">
                  Claims · {claims.length}
                  {citationCount > 0 && (
                    <span className="ml-1 font-normal text-slate">
                      · {citationCount} citations
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  {claims.map((c, i) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setFocusedBlockId(c.id);
                        document
                          .getElementById(`block-${c.id}`)
                          ?.scrollIntoView({ behavior: "smooth", block: "center" });
                        const first = c.provenance?.[0];
                        if (first) {
                          openProvenance(first, {
                            blockId: c.id,
                            openOverlay: false,
                          });
                        }
                      }}
                      className={cn(
                        "w-full rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors",
                        focusedBlockId === c.id
                          ? "border-accent bg-accent-soft/40"
                          : "border-line hover:border-line-strong"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-slate">#{i + 1}</span>
                        {c.confidence && (
                          <ConfidenceBadge confidence={c.confidence} />
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-slate">
                        {c.type === "table"
                          ? "Programmatic table"
                          : c.content.slice(0, 80) + "…"}
                      </p>
                      {c.provenance?.[0]?.snippet && (
                        <p className="mt-1 line-clamp-1 font-mono text-[10px] text-verified">
                          ← {c.provenance[0].sourceId}
                          {c.provenance[0].page != null
                            ? ` p.${c.provenance[0].page}`
                            : ""}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold">
                  Agent activity
                </div>
                <div className="space-y-1.5">
                  {activity.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-lg border border-line px-2 py-1.5 text-[11px]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            a.status === "running" &&
                              "animate-pulse-soft bg-accent",
                            a.status === "waiting_human" && "bg-pending",
                            a.status === "complete" && "bg-verified",
                            a.status === "failed" && "bg-flagged",
                            a.status === "abstained" && "bg-flagged"
                          )}
                        />
                        <span className="font-medium">{a.agent}</span>
                      </div>
                      <p className="mt-1 text-slate">{a.message}</p>
                    </div>
                  ))}
                </div>
              </div>

              <Card
                padding="sm"
                className="border-verified/25 bg-verified-soft/30"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-verified" />
                  <div className="text-[11px]">
                    <p className="font-semibold text-verified">
                      Human gate enforced
                    </p>
                    <p className="mt-0.5 text-slate">
                      {finalization.reason ||
                        "Final blocked until qualified e-signature (CC-07 / M2-25)."}
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </aside>
        )}
      </div>

      {overlay && (
        <SourceOverlay
          highlight={overlay}
          onClose={() => setOverlay(null)}
          onJumpToBlock={(blockId) => {
            setOverlay(null);
            setFocusedBlockId(blockId);
            document
              .getElementById(`block-${blockId}`)
              ?.scrollIntoView({ behavior: "smooth", block: "center" });
          }}
        />
      )}
    </AppShell>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-slate">{k}</span>
      <span className="text-right">{v}</span>
    </div>
  );
}
