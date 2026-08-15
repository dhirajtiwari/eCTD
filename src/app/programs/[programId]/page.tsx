"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ReadinessMeter } from "@/components/ui/ReadinessMeter";
import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api-client";
import type { Commitment, Program, TocLeaf } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { AlertTriangle, FileText, ListChecks, Loader2, Package } from "lucide-react";

type PlanResponse = {
  program: Program;
  leaves: TocLeaf[];
  commitments: Commitment[];
};

export default function ContentPlanPage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const { programId } = use(params);
  const [data, setData] = useState<PlanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<PlanResponse>(
        `/api/programs/${encodeURIComponent(programId)}`
      );
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [programId]);

  useEffect(() => {
    void load();
  }, [load]);

  const program = data?.program;
  const leaves = data?.leaves ?? [];
  const byModule = [1, 2, 3, 4, 5].map((m) => ({
    module: m,
    leaves: leaves.filter((l) => l.module === m),
  }));
  const firstDraftable =
    leaves.find((l) => l.status === "drafting" || l.status === "flagged") ??
    leaves[0];

  return (
    <AppShell
      title={program ? `Content Plan · ${program.code}` : "Content Plan"}
      subtitle={
        program
          ? `${program.name} · ICH TOC hierarchy · requirement checklist readiness`
          : programId
      }
    >
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        {loading && (
          <div className="flex items-center gap-2 text-slate">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading plan…
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-flagged/30 bg-flagged-soft px-3 py-2 text-sm text-flagged">
            {error}
          </div>
        )}
        {program && (
          <>
            <div className="grid gap-3 md:grid-cols-3">
              <Card className="md:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-accent">
                        {program.code}
                      </span>
                      <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[11px]">
                        {program.submissionType}
                      </span>
                      <span className="font-mono text-[11px] text-slate">
                        eCTD {program.ectdVersion} · seq {program.sequence}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-lg font-semibold">
                      {program.molecule} · {program.indication}
                    </h2>
                    <p className="mt-1 text-xs text-slate">
                      {program.pathway} · Owner {program.owner} · Due{" "}
                      {formatDate(program.dueDate)}
                    </p>
                  </div>
                  <div className="w-40">
                    <ReadinessMeter value={program.readiness} size="md" />
                  </div>
                </div>
                {program.blockers.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-line pt-3">
                    {program.blockers.map((b) => (
                      <div
                        key={b}
                        className="flex items-start gap-1.5 text-xs text-flagged"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        {b}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
              <Card>
                <CardHeader title="Quick actions" />
                <div className="flex flex-col gap-2">
                  {firstDraftable && (
                    <Link
                      href={`/drafting/${encodeURIComponent(firstDraftable.section)}?programId=${program.id}`}
                    >
                      <Button className="w-full" variant="primary" size="sm">
                        <FileText className="h-3.5 w-3.5" />
                        Open drafting · {firstDraftable.section}
                      </Button>
                    </Link>
                  )}
                  <Link href={`/validation/${program.id}`}>
                    <Button className="w-full" variant="secondary" size="sm">
                      <Package className="h-3.5 w-3.5" />
                      Validation & publish
                    </Button>
                  </Link>
                  <Link href={`/requirements?programId=${program.id}`}>
                    <Button className="w-full" variant="secondary" size="sm">
                      <ListChecks className="h-3.5 w-3.5" />
                      Requirement checklist
                    </Button>
                  </Link>
                </div>
              </Card>
            </div>

            <Card padding="none">
              <div className="border-b border-line px-4 py-3">
                <CardHeader
                  title="Table of contents"
                  subtitle="ICH Comprehensive TOC · per-leaf status, owner, due date, lifecycle (M2-02 · M2-03)"
                  className="mb-0"
                />
              </div>
              {byModule.map(({ module, leaves: modLeaves }) => (
                <div key={module} className="border-b border-line last:border-0">
                  <div className="bg-surface-2/70 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate">
                    Module {module}
                  </div>
                  <ul>
                    {modLeaves.length === 0 && (
                      <li className="px-4 py-3 text-xs text-slate">No leaves</li>
                    )}
                    {modLeaves.map((leaf) => (
                      <li
                        key={leaf.id}
                        className="flex flex-wrap items-center gap-3 border-t border-line/70 px-4 py-2.5 text-sm hover:bg-surface-2/40"
                      >
                        <Link
                          href={`/drafting/${encodeURIComponent(leaf.section)}?programId=${program.id}`}
                          className="flex min-w-[200px] flex-1 items-center gap-2 hover:text-accent"
                        >
                          <span className="font-mono text-xs font-semibold text-accent">
                            {leaf.section}
                          </span>
                          <span className="font-medium">{leaf.title}</span>
                        </Link>
                        <StatusBadge status={leaf.status} />
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[10px] font-medium uppercase",
                            leaf.readiness === "complete" &&
                              "bg-verified-soft text-verified",
                            leaf.readiness === "partial" &&
                              "bg-pending-soft text-pending",
                            leaf.readiness === "gap" &&
                              "bg-flagged-soft text-flagged",
                            leaf.readiness === "na" && "bg-surface-2 text-slate"
                          )}
                        >
                          {leaf.readiness}
                        </span>
                        <span className="w-28 truncate text-xs text-slate">
                          {leaf.owner}
                        </span>
                        <span className="font-mono text-[11px] text-slate">
                          {leaf.lifecycle}
                        </span>
                        <span className="font-mono text-[11px] text-slate-soft">
                          {formatDate(leaf.dueDate)}
                        </span>
                        {leaf.flags > 0 && (
                          <span className="text-[11px] text-flagged">
                            {leaf.flags} flags
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
