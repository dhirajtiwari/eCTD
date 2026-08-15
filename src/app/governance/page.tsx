"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api-client";
import type { CouRegistryEntry, GenerationEvent } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";
import { Shield, Cpu, Lock, FileCheck, Loader2, RefreshCw } from "lucide-react";
import { ReferenceGuide } from "@/components/layout/NextStepBanner";
import { useActiveProgram } from "@/lib/program-context";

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
};

export default function GovernancePage() {
  const { programId } = useActiveProgram();
  const [data, setData] = useState<GovSummary | null>(null);
  const [events, setEvents] = useState<GenerationEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [gov, ev] = await Promise.all([
        apiGet<GovSummary>("/api/governance"),
        apiGet<{ events: GenerationEvent[] }>("/api/governance?events=1&limit=20"),
      ]);
      setData(gov);
      setEvents(ev.events);
    } finally {
      setLoading(false);
    }
  }, []);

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
          href={`/drafting/3.2.P.8?programId=${programId}`}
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
                    <span className="text-[11px] uppercase tracking-wider">
                      {k.l}
                    </span>
                  </div>
                  <p className="mt-2 font-display text-xl font-semibold">
                    {k.v}
                  </p>
                </Card>
              ))}
            </div>

            <Card padding="none">
              <div className="border-b border-line px-4 py-3">
                <CardHeader
                  title="Agent / model CoU registry"
                  subtitle="No deployment without fixed test-set regression (CC-08 · GAP-27)"
                  className="mb-0"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-2 text-[11px] uppercase tracking-wider text-slate">
                      <th className="px-4 py-2.5 font-medium">Model</th>
                      <th className="px-4 py-2.5 font-medium">Version</th>
                      <th className="px-4 py-2.5 font-medium">Risk</th>
                      <th className="px-4 py-2.5 font-medium">Context of Use</th>
                      <th className="px-4 py-2.5 font-medium">Suite</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Last validated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.models ?? []).map((m) => (
                      <tr
                        key={m.id}
                        className="border-b border-line last:border-0"
                      >
                        <td className="px-4 py-3 font-mono text-xs font-semibold">
                          {m.modelId}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate">
                          {m.modelVersion}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-medium",
                              m.riskClass === "High" &&
                                "bg-flagged-soft text-flagged",
                              m.riskClass === "Medium" &&
                                "bg-pending-soft text-pending",
                              m.riskClass === "Low" &&
                                "bg-verified-soft text-verified"
                            )}
                          >
                            {m.riskClass}
                          </span>
                        </td>
                        <td className="max-w-xs px-4 py-3 text-xs text-slate">
                          {m.contextOfUse}
                        </td>
                        <td className="px-4 py-3 font-mono text-[10px] text-slate">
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
                        <td className="px-4 py-3 font-mono text-xs text-slate">
                          {m.lastValidated}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card padding="none">
              <div className="border-b border-line px-4 py-3">
                <CardHeader
                  title="Structured generation events"
                  subtitle="Model · CoU · retrieval set · critic · human gate (GAP-05)"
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
                        <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px]">
                          {e.couId}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px]",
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
                      </p>
                      <p className="mt-1 line-clamp-2 font-mono text-[10px] text-slate-soft">
                        {e.rawOutputSummary}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <div className="grid gap-3 md:grid-cols-2">
              <Card>
                <CardHeader
                  title="Access & roles"
                  subtitle="RBAC + program/module ABAC (CC-10 · GAP-31)"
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
