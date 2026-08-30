"use client";

import { useCallback, useEffect, useState, Fragment } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api-client";
import type { CouRegistryEntry, GenerationEvent } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";
import {
  Shield,
  Cpu,
  Lock,
  FileCheck,
  Loader2,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Download,
} from "lucide-react";
import { ReferenceGuide } from "@/components/layout/NextStepBanner";
import { DataTable, THead, Th, Tr } from "@/components/ui/DataTable";
import { SpecNote } from "@/components/ui/SpecNote";
import { useActiveProgram } from "@/lib/program-context";

type CredibilityBlock = {
  framework: string;
  couCount: number;
  highRisk: number;
  adequacyDetermined: number;
  revalidationDue: number;
  stepsComplete: number;
  stepsTotal: number;
  completionPct: number;
  emaPrinciples: { key: string; label: string; howMet: string }[];
};

type GovSummary = {
  pinnedModels: number;
  highRisk: number;
  revalidationDue: number;
  generationEvents: number;
  mfaEsignPolicy: string;
  policy: {
    alwaysHumanAuthored: string[];
    agentDraftHumanApprove: string[];
    neverAgentFinalized: string;
  };
  roles: string[];
  models: CouRegistryEntry[];
  credibility?: CredibilityBlock;
  retrievalAllowlist?: {
    allowlist: string[];
    blocked: string[];
    rule: string;
  };
};

export default function GovernancePage() {
  const { programId, draftHref } = useActiveProgram();
  const [data, setData] = useState<GovSummary | null>(null);
  const [events, setEvents] = useState<GenerationEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [eventLimit, setEventLimit] = useState(20);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [gov, ev] = await Promise.all([
        apiGet<GovSummary>("/api/governance"),
        apiGet<{ events: GenerationEvent[] }>(
          `/api/governance?events=1&limit=${eventLimit}`
        ),
      ]);
      setData(gov);
      setEvents(ev.events);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load AI controls");
    } finally {
      setLoading(false);
    }
  }, [eventLimit]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell
      title="AI model controls"
      subtitle="Which model may draft what, and the generation events those runs leave behind"
    >
      <div className="mx-auto max-w-[1100px] space-y-4 p-5">
        <ReferenceGuide
          title="Generation events appear after you run Draft → Generate"
          href={draftHref}
          cta="Open drafting"
        >
          This page is for QA and model owners. Authors spend their time on
          Draft, Review, and Validate.
        </ReferenceGuide>
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-12 text-slate">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : error ? (
          <Card className="border-flagged/30">
            <p className="text-sm text-flagged" role="alert">
              Could not load AI controls: {error}
            </p>
          </Card>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              {[
                {
                  icon: Cpu,
                  l: "Pinned models",
                  v: String(data?.pinnedModels ?? "—"),
                },
                {
                  icon: Shield,
                  l: "High-risk CoU",
                  v: String(data?.highRisk ?? "—"),
                },
                {
                  icon: FileCheck,
                  l: "Generation events",
                  v: String(data?.generationEvents ?? "—"),
                },
                {
                  icon: Lock,
                  l: "MFA e-sign",
                  v: data?.mfaEsignPolicy?.split(" ")[0] ?? "Enforced",
                },
              ].map((k) => (
                <Card key={k.l} padding="sm">
                  <div className="flex items-center gap-2 text-slate">
                    <k.icon className="h-4 w-4" />
                    <span className="text-meta uppercase tracking-wider">
                      {k.l}
                    </span>
                  </div>
                  <p className="mt-2 font-display text-xl font-semibold">
                    {k.v}
                  </p>
                </Card>
              ))}
            </div>

            {data?.retrievalAllowlist && (
              <Card>
                <CardHeader
                  title="Retrieval allow-list"
                  subtitle={data.retrievalAllowlist.rule}
                  action={<SpecNote>ARC-02 · GAP-29</SpecNote>}
                />
                <div className="flex flex-wrap gap-1.5">
                  {data.retrievalAllowlist.allowlist.map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-verified/25 bg-verified-soft px-2 py-0.5 font-mono text-xs text-verified"
                    >
                      allowed · {s}
                    </span>
                  ))}
                  {data.retrievalAllowlist.blocked.map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-flagged/25 bg-flagged-soft px-2 py-0.5 font-mono text-xs text-flagged"
                    >
                      blocked · {s}
                    </span>
                  ))}
                </div>
              </Card>
            )}

            {data?.credibility && (
              <Card padding="none">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <CardHeader
                    title="AI credibility posture (FDA 7-step framework)"
                    subtitle={data.credibility.framework}
                    className="mb-0"
                  />
                  <a
                    href={`/api/governance?credibilityPack=1&programId=${programId}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Opens the credibility inspection dossier (JSON) in a new tab"
                    aria-label="Download AI credibility inspection pack (opens in new tab)"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-2"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Credibility pack
                  </a>
                </div>
                <div className="grid gap-3 p-4 sm:grid-cols-4">
                  {[
                    {
                      l: "Steps complete",
                      v: `${data.credibility.stepsComplete}/${data.credibility.stepsTotal}`,
                      s: `${data.credibility.completionPct}% across ${data.credibility.couCount} CoUs`,
                    },
                    {
                      l: "Adequacy determined",
                      v: `${data.credibility.adequacyDetermined}/${data.credibility.couCount}`,
                      s: "Step 7 complete",
                    },
                    {
                      l: "High-risk CoU",
                      v: String(data.credibility.highRisk),
                      s: "influence × consequence",
                    },
                    {
                      l: "Revalidation due",
                      v: String(data.credibility.revalidationDue),
                      s: "lifecycle monitoring",
                    },
                  ].map((k) => (
                    <div
                      key={k.l}
                      className="rounded-lg border border-line px-3 py-2.5"
                    >
                      <p className="text-meta uppercase tracking-wider text-slate">
                        {k.l}
                      </p>
                      <p className="mt-1 font-display text-lg font-semibold">
                        {k.v}
                      </p>
                      <p className="text-meta text-slate-soft">{k.s}</p>
                    </div>
                  ))}
                </div>
                <div className="border-t border-line px-4 py-3">
                  <p className="mb-2 text-meta uppercase tracking-wider text-slate">
                    EMA reflection-paper principles (EMA/CHMP/CVMP/83833/2023)
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {data.credibility.emaPrinciples.map((p) => (
                      <div
                        key={p.key}
                        className="rounded-lg border border-line px-2.5 py-2 text-xs"
                      >
                        <p className="font-medium text-ink">{p.label}</p>
                        <p className="mt-0.5 text-slate-soft">{p.howMet}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            )}

            <Card padding="none">
              <div className="border-b border-line px-4 py-3">
                <CardHeader
                  title="Agent / model CoU registry"
                  subtitle="A model cannot draft until its regression suite is pinned."
                  className="mb-0"
                  action={<SpecNote>CC-08 · GAP-27</SpecNote>}
                />
              </div>
              <DataTable>
                  <THead>
                    <tr>
                      <Th>Model</Th>
                      <Th>Version</Th>
                      <Th>Risk</Th>
                      <Th>Context of Use</Th>
                      <Th>Suite</Th>
                      <Th>Status</Th>
                      <Th>Last validated</Th>
                    </tr>
                  </THead>
                  <tbody>
                    {(data?.models ?? []).map((m) => (
                      <Fragment key={m.id}>
                        <Tr
                          onClick={() =>
                            setExpanded(expanded === m.id ? null : m.id)
                          }
                          title={`Toggle credibility detail for ${m.displayName}`}
                          aria-label={`Toggle credibility detail for ${m.displayName}`}
                          aria-expanded={expanded === m.id}
                        >
                          <td className="px-4 py-3 font-mono text-xs font-semibold">
                            <span className="inline-flex items-center gap-1.5">
                              {expanded === m.id ? (
                                <ChevronDown className="h-3.5 w-3.5 text-slate" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-slate" />
                              )}
                              {m.modelId}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate">
                            {m.modelVersion}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-meta font-medium",
                                m.riskClass === "High" &&
                                  "bg-flagged-soft text-flagged",
                                m.riskClass === "Medium" &&
                                  "bg-pending-soft text-pending",
                                m.riskClass === "Low" &&
                                  "bg-verified-soft text-verified"
                              )}
                              title={
                                m.modelInfluence && m.decisionConsequence
                                  ? `influence ${m.modelInfluence} × consequence ${m.decisionConsequence}`
                                  : undefined
                              }
                            >
                              {m.riskClass}
                            </span>
                          </td>
                          <td className="max-w-xs px-4 py-3 text-xs text-slate">
                            {m.contextOfUse}
                          </td>
                          <td className="px-4 py-3 font-mono text-meta text-slate">
                            {m.regressionSuiteId}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span
                              className={cn(
                                m.status === "Validated"
                                  ? "text-verified"
                                  : "text-pending"
                              )}
                            >
                              {m.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-meta text-slate">
                            {m.lastValidated}
                          </td>
                        </Tr>
                        {expanded === m.id && (
                          <tr
                            key={`${m.id}-detail`}
                            className="border-b border-line bg-surface-2/40"
                          >
                            <td colSpan={7} className="px-4 py-4">
                              <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2 text-xs">
                                  <p>
                                    <span className="font-medium text-ink">
                                      Question of interest:
                                    </span>{" "}
                                    <span className="text-slate">
                                      {m.questionOfInterest ?? "—"}
                                    </span>
                                  </p>
                                  <p>
                                    <span className="font-medium text-ink">
                                      Model risk:
                                    </span>{" "}
                                    <span className="text-slate">
                                      influence {m.modelInfluence ?? "—"} ×
                                      consequence {m.decisionConsequence ?? "—"} ⇒{" "}
                                      {m.riskClass}
                                    </span>
                                  </p>
                                  <p>
                                    <span className="font-medium text-ink">
                                      Human oversight:
                                    </span>{" "}
                                    <span className="text-slate">
                                      {m.humanOversight ?? "—"}
                                    </span>
                                  </p>
                                  <p>
                                    <span className="font-medium text-ink">
                                      Lifecycle monitoring:
                                    </span>{" "}
                                    <span className="text-slate">
                                      {m.lifecycleMonitoring ?? "—"}
                                    </span>
                                  </p>
                                </div>
                                <div>
                                  <p className="mb-2 text-meta uppercase tracking-wider text-slate">
                                    7-step credibility record
                                  </p>
                                  <ol className="space-y-1">
                                    {(m.credibilityPlan ?? []).map((s) => (
                                      <li
                                        key={s.step}
                                        className="flex items-center gap-2 text-xs"
                                      >
                                        <span
                                          className={cn(
                                            "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-meta font-semibold",
                                            s.status === "complete" &&
                                              "bg-verified-soft text-verified",
                                            s.status === "in-progress" &&
                                              "bg-pending-soft text-pending",
                                            s.status === "not-started" &&
                                              "bg-surface-2 text-slate"
                                          )}
                                        >
                                          {s.step}
                                        </span>
                                        <span
                                          className={cn(
                                            s.status === "complete"
                                              ? "text-ink"
                                              : "text-slate"
                                          )}
                                        >
                                          {s.name}
                                        </span>
                                      </li>
                                    ))}
                                  </ol>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
              </DataTable>
            </Card>

            <Card padding="none">
              <div className="border-b border-line px-4 py-3">
                <CardHeader
                  title="Structured generation events"
                  subtitle="Each run records the model, sources, critic result, and human gate."
                  className="mb-0"
                />
              </div>
              {events.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-slate">
                  No generation events yet — run a draft agent to populate.
                </p>
              ) : (
                <ul className="divide-y divide-line max-h-80 overflow-y-auto">
                  {events.map((e) => (
                    <li key={e.id} className="px-4 py-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-accent">
                          {e.sectionId}
                        </span>
                        <span className="font-mono text-slate">
                          {e.modelId}@{e.modelVersion}
                        </span>
                        <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-meta">
                          {e.couId}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-meta",
                            e.riskClass === "High" &&
                              "bg-flagged-soft text-flagged",
                            e.riskClass === "Medium" &&
                              "bg-pending-soft text-pending",
                            e.riskClass === "Low" &&
                              "bg-verified-soft text-verified"
                          )}
                        >
                          {e.riskClass}
                        </span>
                        <span className="text-slate-soft">
                          {formatDateTime(e.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate">
                        {e.blockCount} blocks · critic{" "}
                        {e.criticPassed ? "pass" : "flag"} ·{" "}
                        {e.retrievalSourceIds.join(", ") || "no sources"} ·
                        abstentions {e.abstentions.length}
                        {typeof e.humanEditDeltaPct === "number" && (
                          <>
                            {" "}
                            · human Δ {e.humanEditDeltaPct >= 0 ? "+" : ""}
                            {e.humanEditDeltaPct}%
                          </>
                        )}
                      </p>
                      {e.regulatoryPinsUsed && e.regulatoryPinsUsed.length > 0 && (
                        <p className="mt-1 font-mono text-meta text-slate-soft">
                          Pins:{" "}
                          {e.regulatoryPinsUsed
                            .map((p) => `${p.pinId.replace(/^pin-/, "")} ${p.officialVersion}`)
                            .join(" · ")}
                        </p>
                      )}
                      <p className="mt-1 line-clamp-2 font-mono text-meta text-slate-soft">
                        {e.rawOutputSummary}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {events.length >= eventLimit && (
                <div className="border-t border-line px-4 py-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEventLimit((n) => n + 20)}
                  >
                    Load more events
                  </Button>
                </div>
              )}
            </Card>

            <div className="grid gap-3 md:grid-cols-2">
              <Card>
                <CardHeader
                  title="Access & roles"
                  subtitle="Who may draft, review, sign, and publish in this demo."
                />
                <ul className="space-y-2 text-xs">
                  {(data?.roles ?? []).map((r) => (
                    <li
                      key={r}
                      className="rounded-lg border border-line px-2.5 py-2"
                    >
                      {r}
                    </li>
                  ))}
                </ul>
              </Card>
              <Card>
                <CardHeader
                  title="Policy"
                  subtitle="Agent-drafted / human-approved vs human-authored"
                />
                <div className="space-y-2 text-xs text-slate">
                  <p>
                    <strong className="text-ink">Always human-authored:</strong>{" "}
                    {(data?.policy.alwaysHumanAuthored ?? []).join("; ")}.
                  </p>
                  <p>
                    <strong className="text-ink">
                      Agent-drafted + human approve:
                    </strong>{" "}
                    {(data?.policy.agentDraftHumanApprove ?? []).join("; ")}.
                  </p>
                  <p>
                    <strong className="text-ink">Never agent-finalized:</strong>{" "}
                    {data?.policy.neverAgentFinalized}
                  </p>
                </div>
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
