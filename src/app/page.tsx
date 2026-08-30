"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Flag,
  Loader2,
  Radio,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { ModuleBars, ReadinessMeter } from "@/components/ui/ReadinessMeter";
import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api-client";
import type { GuidelineChange, Program } from "@/lib/types";
import type { RegulatoryClock } from "@/lib/clocks";
import { cn, formatDate } from "@/lib/utils";
import { EmptyState, ErrorBanner } from "@/components/ui/EmptyState";
import { useActiveProgram } from "@/lib/program-context";
import { useCurrentUser } from "@/lib/user-context";
import { ROLES, workflowForRole } from "@/lib/rbac";
import { Can } from "@/components/layout/Can";

const statusPill: Record<string, string> = {
  on_track: "bg-verified-soft text-verified border-verified/20",
  at_risk: "bg-pending-soft text-pending border-pending/20",
  blocked: "bg-flagged-soft text-flagged border-flagged/20",
  submitted: "bg-ink/10 text-ink border-ink/10",
};

type Summary = {
  activeCount: number;
  blocked: number;
  atRisk: number;
  openGaps: number;
  overdueCommitments: number;
  programs: Program[];
  guidelineChanges: GuidelineChange[];
  clocks?: RegulatoryClock[];
};

export default function PortfolioDashboard() {
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiGet<Summary>("/api/programs?summary=1");
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load portfolio");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const programs = data?.programs ?? [];
  const guidelineChanges = data?.guidelineChanges ?? [];
  const clocks = data?.clocks ?? [];
  const { programId, setProgramId, draftSection } = useActiveProgram();
  const { user } = useCurrentUser();
  const role = ROLES[user.roleId];
  const roleSteps = workflowForRole(user.roleId);

  return (
    <AppShell
      title={`${role.label} workspace`}
      subtitle={role.focus}
    >
      <div className="mx-auto max-w-[1440px] space-y-5 p-5">
        {loading && (
          <div className="flex items-center gap-2 text-sm text-slate">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading portfolio…
          </div>
        )}
        {error && (
          <ErrorBanner onRetry={() => void load()}>
            Could not load portfolio: {error}
          </ErrorBanner>
        )}

        <Card className="border-accent/20 bg-gradient-to-br from-accent-soft/40 to-surface">
          <CardHeader
            title={`Your work · ${user.name}`}
            subtitle="Only the steps you own. Other functions stay in their workspaces."
          />
          <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {roleSteps.map((s) => (
              <li key={s.id}>
                <Link
                  href={s.href(programId)}
                  className="flex h-full items-start gap-2 rounded-lg border border-line bg-surface px-3 py-2 hover:border-accent/40"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-chrome font-mono text-meta text-white">
                    {s.n}
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className="text-meta text-slate">{s.hint}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              label: "Active programs",
              value: String(data?.activeCount ?? "—"),
              hint: "Across FDA · EMA · HC · MHRA",
              icon: TrendingUp,
              tone: "text-accent",
              bg: "bg-accent-soft",
            },
            {
              label: "Blocked / at risk",
              value: `${data?.blocked ?? 0} / ${data?.atRisk ?? 0}`,
              hint: "Needs lead attention",
              icon: AlertTriangle,
              tone: "text-flagged",
              bg: "bg-flagged-soft",
            },
            {
              label: "Open checklist gaps",
              value: String(data?.openGaps ?? "—"),
              hint: "From Module 1 requirement sets",
              icon: Flag,
              tone: "text-pending",
              bg: "bg-pending-soft",
            },
            {
              label: "Overdue commitments",
              value: String(data?.overdueCommitments ?? "—"),
              hint: "PMR · PMC · IR · annual",
              icon: Clock,
              tone: "text-flagged",
              bg: "bg-flagged-soft",
            },
          ].map((k) => (
            <Card key={k.label} className="relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate">
                    {k.label}
                  </p>
                  <p className="mt-1 font-display text-2xl font-semibold tracking-tight">
                    {k.value}
                  </p>
                  <p className="mt-1 text-meta text-slate-soft">{k.hint}</p>
                </div>
                <div className={cn("rounded-lg p-2", k.bg)}>
                  <k.icon className={cn("h-4 w-4", k.tone)} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold">Your dossiers</h2>
              <div className="flex items-center gap-2">
                <Can cap="programs.create">
                  <Link href="/programs/new">
                    <Button size="sm" variant="primary">
                      Start a dossier
                    </Button>
                  </Link>
                </Can>
                <Button size="sm" variant="ghost" onClick={() => void load()}>
                  Refresh
                </Button>
              </div>
            </div>
            {!loading && !error && programs.length === 0 && (
              <EmptyState
                title="No dossiers yet"
                action={
                  <Can cap="programs.create">
                    <Link href="/programs/new">
                      <Button size="sm" variant="primary">
                        Start a dossier
                      </Button>
                    </Link>
                  </Can>
                }
              >
                Create a CTD skeleton, then upload sources in the data room.
              </EmptyState>
            )}
            {programs.map((p) => (
              <Card key={p.id} hover className="!p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/programs/${p.id}`}
                        className="font-mono text-sm font-semibold text-accent hover:underline"
                      >
                        {p.code}
                      </Link>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-meta font-medium capitalize",
                          statusPill[p.status]
                        )}
                      >
                        {p.status.replace("_", " ")}
                      </span>
                      <span className="rounded border border-line px-1.5 py-0.5 font-mono text-meta text-slate">
                        eCTD {p.ectdVersion}
                      </span>
                      <span className="font-mono text-meta text-slate-soft">
                        seq {p.sequence}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-semibold">
                      {p.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate">
                      {p.molecule} · {p.indication} · {p.pathway}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {p.regions.map((r) => (
                        <span
                          key={r}
                          className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-meta text-slate"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                    {p.blockers.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {p.blockers.map((b) => (
                          <li
                            key={b}
                            className="flex items-start gap-1.5 text-meta text-flagged"
                          >
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/programs/${p.id}`}
                        onClick={() => setProgramId(p.id)}
                      >
                        <Button size="sm" variant="secondary">
                          Open dossier
                          <ArrowRight className="h-3 w-3" />
                        </Button>
                      </Link>
                      <Can cap="draft.generate">
                        <Link
                          href={`/drafting/${encodeURIComponent(draftSection)}?programId=${p.id}`}
                          onClick={() => setProgramId(p.id)}
                        >
                          <Button size="sm" variant="ghost">
                            Draft
                          </Button>
                        </Link>
                      </Can>
                      <Can cap="publish.view">
                        <Link href={`/validation/${p.id}`}>
                          <Button size="sm" variant="ghost">
                            Validate
                          </Button>
                        </Link>
                      </Can>
                    </div>
                  </div>
                  <div className="w-36 shrink-0 space-y-2">
                    <ReadinessMeter value={p.readiness} size="md" />
                    <ModuleBars modules={p.moduleReadiness} />
                    <p className="text-meta text-slate-soft">
                      Due {formatDate(p.dueDate)} · {p.openReviews} reviews ·{" "}
                      {p.gaps} gaps
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-3">
            <Card>
              <CardHeader
                title="Regulatory intelligence"
                subtitle="Guidance that may affect live dossiers"
              />
              <ul className="space-y-2">
                {guidelineChanges.slice(0, 4).map((g) => (
                  <li
                    key={g.id}
                    className="rounded-lg border border-line px-2.5 py-2 text-xs"
                  >
                    <div className="flex items-center gap-1.5">
                      <Radio
                        className={cn(
                          "h-3 w-3",
                          g.impact === "high" && "text-flagged",
                          g.impact === "medium" && "text-pending",
                          g.impact === "low" && "text-slate"
                        )}
                      />
                      <span className="font-medium line-clamp-1">{g.title}</span>
                    </div>
                    <p className="mt-1 text-meta text-slate line-clamp-2">
                      {g.summary}
                    </p>
                    <p className="mt-1 font-mono text-meta text-slate-soft">
                      {g.affectedPrograms.length} programs ·{" "}
                      {formatDate(g.publishedAt)}
                    </p>
                  </li>
                ))}
              </ul>
              <Link href="/guidelines" className="mt-3 block">
                <Button size="sm" variant="secondary" className="w-full">
                  Open change feed
                </Button>
              </Link>
            </Card>

            <Card>
              <CardHeader
                title="Upcoming clocks"
                subtitle="Planned submit, internal due, IR, and commitments"
              />
              {clocks.length === 0 ? (
                <p className="text-xs text-slate">No clocks on the calendar.</p>
              ) : (
                <ul className="space-y-2">
                  {clocks.slice(0, 8).map((c) => (
                    <li key={c.id}>
                      <Link
                        href={c.href}
                        className="flex items-start justify-between gap-2 rounded-lg border border-line px-2.5 py-2 text-xs hover:border-accent/40"
                      >
                        <div>
                          <span className="font-mono text-meta text-accent">
                            {c.kind.replace("_", " ")}
                          </span>
                          <p className="font-medium">{c.title}</p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 font-mono text-meta",
                            c.heat === "overdue" && "text-flagged",
                            c.heat === "soon" && "text-pending",
                            c.heat === "ok" && "text-slate"
                          )}
                        >
                          {c.daysRemaining < 0
                            ? `${Math.abs(c.daysRemaining)}d overdue`
                            : `${c.daysRemaining}d`}
                          <span className="mt-0.5 block text-right">
                            {formatDate(c.dueDate)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
