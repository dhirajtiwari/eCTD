"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiGet, apiPost } from "@/lib/api-client";
import type { GuidelineChange } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { Bell, Loader2, Radio, RefreshCw } from "lucide-react";
import { useCurrentUser } from "@/lib/user-context";
import { ReferenceGuide } from "@/components/layout/NextStepBanner";

export default function GuidelinesPage() {
  const { user } = useCurrentUser();
  const [changes, setChanges] = useState<GuidelineChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<{ changes: GuidelineChange[] }>(
        "/api/requirements?changes=1"
      );
      setChanges(res.changes);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const runCrawl = async () => {
    setBusy(true);
    try {
      const res = await apiPost<{
        checked: string[];
        newChanges: number;
        sopFindings?: number;
      }>("/api/requirements", { action: "crawl", actor: user.name });
      setToast(
        `Crawl complete · checked ${res.checked.length} official sources · ${res.newChanges} new · ${res.sopFindings ?? 0} SOP finding(s)`
      );
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Crawl failed");
    } finally {
      setBusy(false);
    }
  };

  const notify = async (changeId: string) => {
    setBusy(true);
    try {
      await apiPost("/api/requirements", {
        action: "notify",
        changeId,
        actor: user.name,
      });
      setToast("Program owners notified (audit recorded)");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Notify failed");
    } finally {
      setBusy(false);
    }
  };

  const authorities = ["FDA", "ICH", "EMA", "HC", "PMDA", "MHRA", "CFR"];
  const filtered = filter
    ? changes.filter((g) => g.authority === filter)
    : changes;

  return (
    <AppShell
      title="Guidance changes"
      subtitle="Official publications that may affect your SOPs and in-flight dossiers"
    >
      {toast && (
        <div className="border-b border-accent/20 bg-accent-soft/40 px-4 py-2 text-center text-xs text-accent">
          {toast}
        </div>
      )}
      <div className="mx-auto max-w-[1000px] space-y-4 p-5">
        <ReferenceGuide
          title="New publications should trigger an SOP check"
          href="/sops"
          cta="Open company SOPs"
        >
          Fetch or crawl here, then run alignment on the SOP library. Conflicts
          are never auto-resolved.
        </ReferenceGuide>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {authorities.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setFilter(filter === a ? null : a)}
                className={cn(
                  "rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors",
                  filter === a
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-surface text-slate hover:text-ink"
                )}
              >
                {a}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => void runCrawl()}
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Run crawl job
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12 text-slate">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((g) => (
              <Card key={g.id} hover>
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "mt-0.5 rounded-lg p-2",
                      g.impact === "high" && "bg-flagged-soft text-flagged",
                      g.impact === "medium" && "bg-pending-soft text-pending",
                      g.impact === "low" && "bg-surface-2 text-slate"
                    )}
                  >
                    <Radio className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-slate">
                        {g.authority}
                      </span>
                      <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] capitalize text-slate">
                        {g.changeType}
                      </span>
                      <span className="font-mono text-[11px] text-slate-soft">
                        {formatDate(g.publishedAt)}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-medium capitalize",
                          g.impact === "high" &&
                            "bg-flagged-soft text-flagged",
                          g.impact === "medium" &&
                            "bg-pending-soft text-pending",
                          g.impact === "low" && "bg-surface-2 text-slate"
                        )}
                      >
                        {g.impact} impact
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-sm font-semibold">
                      {g.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate">{g.summary}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {g.affectedSections.map((s) => (
                        <span
                          key={s}
                          className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {g.affectedPrograms.map((pid) => (
                        <Link
                          key={pid}
                          href={`/programs/${pid}`}
                          className="font-mono text-[11px] text-accent hover:underline"
                          title="Opens this program if it is still in the demo store"
                        >
                          {pid.replace(/^prg-/, "").toUpperCase()}
                        </Link>
                      ))}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void notify(g.id)}
                      >
                        <Bell className="h-3.5 w-3.5" />
                        Notify owners
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
