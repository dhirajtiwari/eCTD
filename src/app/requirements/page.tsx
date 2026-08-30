"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiGet, apiPost } from "@/lib/api-client";
import type { RequirementUnit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ArrowRight, GitBranch, Loader2, Search, Sparkles } from "lucide-react";
import { ReferenceGuide } from "@/components/layout/NextStepBanner";
import { Field } from "@/components/ui/Field";
import { useActiveProgram } from "@/lib/program-context";

export default function RequirementsPage() {
  const { programId, draftHref } = useActiveProgram();
  const [requirements, setRequirements] = useState<RequirementUnit[]>([]);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<{
    answer: string;
    citations: { id: string; source: string; paragraph: string }[];
    abstained: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);
  const [graphOpen, setGraphOpen] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<{ requirements: RequirementUnit[] }>(
        "/api/requirements"
      );
      setRequirements(data.requirements);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const ask = async () => {
    setAsking(true);
    try {
      const res = await apiPost<{
        answer: string;
        citations: { id: string; source: string; paragraph: string }[];
        abstained: boolean;
      }>("/api/requirements/query", {
        question:
          query ||
          "What stability data is required for a 24-month shelf life claim?",
      });
      setAnswer(res);
    } finally {
      setAsking(false);
    }
  };

  const filtered = requirements.filter(
    (r) =>
      !query ||
      r.text.toLowerCase().includes(query.toLowerCase()) ||
      r.ctdSection.toLowerCase().includes(query.toLowerCase()) ||
      r.source.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AppShell
      title="Requirements Q&A"
      subtitle="Ask what the guidance requires. Answers cite sources. This does not draft the dossier."
    >
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        <ReferenceGuide
          title="Look up a rule, then go back to drafting"
          href={draftHref}
          cta="Return to draft"
        >
          Use this when you are unsure what ICH/FDA/internal SOPs require. Then
          open the leaf and generate or edit there.
        </ReferenceGuide>
        <Card className="border-accent/20 bg-gradient-to-r from-accent-soft/40 to-surface">
          <CardHeader
            title="Ask a question"
            subtitle="Every answer must cite a guideline or SOP excerpt"
          />
          <div className="flex items-end gap-2">
            <Field label="Knowledge-base question" className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void ask()}
                  placeholder="e.g. What stability data is required for a 24-month shelf life claim?"
                  className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
                />
              </div>
            </Field>
            <Button variant="primary" disabled={asking} onClick={() => void ask()}>
              {asking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Query
            </Button>
          </div>
          {answer && (
            <div
              className={cn(
                "mt-3 rounded-xl border p-3 text-sm",
                answer.abstained
                  ? "border-flagged/25 bg-flagged-soft/40"
                  : "border-verified/25 bg-verified-soft/40"
              )}
            >
              <p>{answer.answer}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {answer.citations.map((c) => (
                  <span
                    key={c.id}
                    className="rounded border border-verified/20 bg-surface px-1.5 py-0.5 font-mono text-meta text-verified"
                  >
                    {c.id} · {c.source} · {c.paragraph}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Card>

        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <Card padding="none">
            <div className="border-b border-line px-4 py-3">
              <CardHeader
                title="Requirement units"
                subtitle="Obligation units extracted from pinned guidance and SOPs"
                className="mb-0"
              />
            </div>
            {loading ? (
              <div className="flex justify-center py-12 text-slate">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {filtered.map((r) => (
                  <li key={r.id} className="px-4 py-3 hover:bg-surface-2/40">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-accent">
                        {r.id}
                      </span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-meta font-medium uppercase",
                          r.obligation === "must" || r.obligation === "shall"
                            ? "bg-flagged-soft text-flagged"
                            : "bg-pending-soft text-pending"
                        )}
                      >
                        {r.obligation}
                      </span>
                      <span className="font-mono text-meta text-slate">
                        {r.ctdSection}
                      </span>
                      <span
                        className={cn(
                          "ml-auto rounded-full border px-2 py-0.5 text-meta",
                          r.status === "published" &&
                            "border-verified/25 bg-verified-soft text-verified",
                          r.status === "review_queue" &&
                            "border-pending/25 bg-pending-soft text-pending"
                        )}
                      >
                        {r.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed">{r.text}</p>
                    <div className="mt-2 font-mono text-meta text-slate">
                      {r.source} · {r.sourceParagraph} · conf{" "}
                      {(r.confidence * 100).toFixed(0)}%
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="space-y-3">
            <Card>
              <CardHeader
                title="Graph path"
                subtitle="M1-11 · M1-12"
                action={
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-expanded={graphOpen}
                    onClick={() => setGraphOpen((v) => !v)}
                  >
                    {graphOpen ? "Hide" : "Show"}
                  </Button>
                }
              />
              <div
                className={cn(
                  "space-y-2 font-mono text-xs",
                  !graphOpen && "hidden"
                )}
              >
                {[
                  "Guideline: ICH Q1A(R2)",
                  "→ Requirement: req-001",
                  "→ CTD: 3.2.P.8",
                  "→ Doc type: Stability Report",
                  "→ Source: LIMS / EDMS",
                  "→ SOP: SOP-QA-221",
                  "→ Owner: CMC / Quality",
                ].map((line, i) => (
                  <div
                    key={i}
                    className={cn(
                      "rounded-md border border-line px-2 py-1.5",
                      i === 0 && "border-chrome bg-chrome text-white",
                      i === 2 && "border-accent/20 bg-accent-soft text-accent"
                    )}
                  >
                    {line}
                  </div>
                ))}
              </div>
              {graphOpen && (
                <Button size="sm" className="mt-3 w-full" variant="secondary">
                  <GitBranch className="h-3.5 w-3.5" />
                  Expand graph
                </Button>
              )}
            </Card>

            <Card>
              <CardHeader title="Trace to drafts" subtitle="Bidirectional" />
              <ul className="space-y-1.5 text-xs">
                {[
                  { s: "3.2.P.8", p: "NX-401" },
                  { s: "2.3 QOS", p: "NX-401" },
                  { s: "3.2.P.8", p: "VR-220" },
                ].map((t, i) => (
                  <li key={i}>
                    <Link
                      href={`/drafting/${encodeURIComponent(t.s.split(" ")[0])}?programId=${programId}`}
                      className="flex items-center justify-between rounded-lg border border-line px-2 py-1.5 hover:border-accent/40"
                    >
                      <span className="font-mono">{t.s}</span>
                      <span className="flex items-center gap-1 text-slate">
                        {t.p} <ArrowRight className="h-3 w-3" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
