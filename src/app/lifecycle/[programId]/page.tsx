"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { apiGet, apiPost } from "@/lib/api-client";
import type { CumulativeLeafView, SequenceRecord } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";
import { Archive, Loader2, RefreshCw } from "lucide-react";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";
import { NextStepBanner } from "@/components/layout/NextStepBanner";
import { MissingDossier } from "@/components/layout/MissingDossier";

type LifecycleResponse = {
  sequences: SequenceRecord[];
  cumulative: {
    programId: string;
    sequence: string;
    ectdVersion: string;
    leaves: CumulativeLeafView[];
    summary: {
      present: number;
      replaced: number;
      notStarted: number;
      final: number;
    };
  };
};

export default function LifecyclePage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const { programId } = use(params);
  const { user } = useCurrentUser();
  const { setProgramId } = useActiveProgram();
  const [data, setData] = useState<LifecycleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setMissing(false);
    try {
      const res = await apiGet<LifecycleResponse>(
        `/api/lifecycle/${programId}`
      );
      setData(res);
    } catch {
      setData(null);
      setMissing(true);
    } finally {
      setLoading(false);
    }
  }, [programId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (programId) setProgramId(programId);
  }, [programId, setProgramId]);

  const setOp = async (
    section: string,
    lifecycle: "new" | "replace" | "append" | "delete"
  ) => {
    setBusy(true);
    try {
      await apiPost(`/api/lifecycle/${programId}`, {
        action: "set-lifecycle",
        section,
        lifecycle,
        actor: user.name,
      });
      setToast(`${section} lifecycle → ${lifecycle}`);
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  const archive = async () => {
    setBusy(true);
    try {
      const res = await apiPost<{ sequence: SequenceRecord }>(
        `/api/lifecycle/${programId}`,
        { action: "archive", actor: user.name }
      );
      setToast(`Archived sequence ${res.sequence.sequence}`);
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Archive failed");
    } finally {
      setBusy(false);
    }
  };

  const cum = data?.cumulative;

  return (
    <AppShell
      title="Lifecycle preview"
      subtitle="How this sequence looks to the agency after new / replace / append / delete"
    >
      {toast && (
        <div className="border-b border-accent/20 bg-accent-soft/40 px-4 py-2 text-center text-xs text-accent">
          {toast}
        </div>
      )}
      {missing ? (
        <MissingDossier requestedId={programId} />
      ) : (
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        <NextStepBanner
          step={6}
          title="Set lifecycle ops, then go assemble the ZIP"
          href={`/validation/${programId}`}
          cta="Validate & ZIP"
        >
          This view is the “as the agency will see it” check. It does not
          transmit anything.
        </NextStepBanner>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={busy}
            onClick={() => void archive()}
          >
            <Archive className="h-3.5 w-3.5" />
            Archive as-submitted
          </Button>
          <Link href={`/validation/${programId}`}>
            <Button size="sm" variant="ghost">
              Open validation
            </Button>
          </Link>
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-12 text-slate">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              {[
                { l: "Sequence", v: cum?.sequence ?? "—" },
                { l: "Present leaves", v: String(cum?.summary.present ?? 0) },
                { l: "Not in sequence", v: String(cum?.summary.notStarted ?? 0) },
                { l: "Final", v: String(cum?.summary.final ?? 0) },
              ].map((k) => (
                <Card key={k.l} padding="sm">
                  <p className="text-[11px] uppercase tracking-wider text-slate">
                    {k.l}
                  </p>
                  <p className="mt-1 font-display text-xl font-semibold font-mono">
                    {k.v}
                  </p>
                </Card>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
              <Card padding="none">
                <div className="border-b border-line px-4 py-3">
                  <CardHeader
                    title="Cumulative TOC preview"
                    subtitle="Lifecycle operators applied · pre-submit agency view"
                    className="mb-0"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-line bg-surface-2 text-[11px] uppercase tracking-wider text-slate">
                        <th className="px-4 py-2.5">Section</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Lifecycle</th>
                        <th className="px-4 py-2.5">As agency sees</th>
                        <th className="px-4 py-2.5">Set op</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(cum?.leaves ?? []).map((l) => (
                        <tr
                          key={l.section}
                          className="border-b border-line/80 last:border-0"
                        >
                          <td className="px-4 py-2.5">
                            <Link
                              href={`/drafting/${encodeURIComponent(l.section)}?programId=${programId}`}
                              className="font-mono text-xs font-semibold text-accent hover:underline"
                            >
                              {l.section}
                            </Link>
                            <span className="ml-2 text-xs">{l.title}</span>
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={l.currentStatus} />
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs">
                            {l.currentOp}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[10px] font-medium uppercase",
                                l.asAgencySees === "present" &&
                                  "bg-verified-soft text-verified",
                                l.asAgencySees === "replaced" &&
                                  "bg-pending-soft text-pending",
                                l.asAgencySees === "not_in_sequence" &&
                                  "bg-surface-2 text-slate",
                                l.asAgencySees === "deleted" &&
                                  "bg-flagged-soft text-flagged"
                              )}
                            >
                              {l.asAgencySees.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              className="rounded border border-line bg-surface px-1.5 py-1 text-[11px]"
                              value={l.currentOp}
                              disabled={busy}
                              onChange={(e) =>
                                void setOp(
                                  l.section,
                                  e.target.value as
                                    | "new"
                                    | "replace"
                                    | "append"
                                    | "delete"
                                )
                              }
                            >
                              {["new", "replace", "append", "delete"].map(
                                (op) => (
                                  <option key={op} value={op}>
                                    {op}
                                  </option>
                                )
                              )}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Sequence archive"
                  subtitle="As-submitted history"
                />
                <ul className="space-y-2 text-xs">
                  {(data?.sequences ?? []).map((s) => (
                    <li
                      key={s.sequence + s.status}
                      className="rounded-lg border border-line px-2.5 py-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold">
                          {s.sequence}
                        </span>
                        <span className="capitalize text-slate">{s.status}</span>
                      </div>
                      <p className="mt-1 text-slate">{s.note}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-soft">
                        eCTD {s.ectdVersion} · {s.leafCount} leaves
                        {s.submittedAt
                          ? ` · ${formatDateTime(s.submittedAt)}`
                          : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </>
        )}
      </div>
      )}
    </AppShell>
  );
}
