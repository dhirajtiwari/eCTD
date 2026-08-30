"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiGet, apiPost } from "@/lib/api-client";
import type { GuidelineChange, RegulatoryPin } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { Bell, Check, Loader2, Radio, RefreshCw } from "lucide-react";
import { useCurrentUser } from "@/lib/user-context";
import { ReferenceGuide } from "@/components/layout/NextStepBanner";
import { ToastBar } from "@/components/ui/Toast";
import { Th } from "@/components/ui/DataTable";

export default function GuidelinesPage() {
  const { user, can } = useCurrentUser();
  const canManageGuidance = can("guidelines.manage");
  const [changes, setChanges] = useState<GuidelineChange[]>([]);
  const [pins, setPins] = useState<RegulatoryPin[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<{
        changes: GuidelineChange[];
        pins?: RegulatoryPin[];
      }>("/api/requirements?changes=1");
      setChanges(res.changes);
      setPins(res.pins ?? []);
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
        pinDrift?: number;
        pins?: RegulatoryPin[];
      }>("/api/requirements", { action: "crawl", actor: user.name });
      if (res.pins) setPins(res.pins);
      setToast(
        `Crawl complete · ${res.checked.length} sources · ${res.newChanges} new · ${res.pinDrift ?? 0} pin drift(s) · ${res.sopFindings ?? 0} SOP finding(s)`
      );
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Crawl failed");
    } finally {
      setBusy(false);
    }
  };

  const approve = async (pinId: string) => {
    setBusy(true);
    try {
      await apiPost("/api/requirements", {
        action: "approve-pin",
        pinId,
        actor: user.name,
      });
      setToast("Pin approved for Generate / package (audit recorded)");
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Approve failed");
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
        <ToastBar message={toast} tone="info" onDismiss={() => setToast(null)} />
      )}
      <div className="mx-auto max-w-[1000px] space-y-4 p-5">
        <ReferenceGuide
          title="Generate runs against the approved pin set"
          href="/sops"
          cta="Open company SOPs"
        >
          Official FDA/ICH versions below are what drafting and ZIP assembly
          snapshot. Crawl compares listing pages (no LLM). New publications
          still need an SOP check — conflicts are never auto-resolved.
        </ReferenceGuide>
        {!loading && pins.length > 0 && (
          <Card>
            <h2 className="font-display text-sm font-semibold">
              Approved document pins
            </h2>
            <p className="mt-1 text-xs text-slate">
              Version, issue date, internal approval, and checksum of the file
              this product is allowed to use. Drift means a newer official
              version was seen; in-flight dossiers keep the old pin until you
              approve.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-meta">
                <thead className="font-mono text-slate-soft">
                  <tr className="border-b border-line">
                    <Th className="px-0 py-1.5 pr-2">Document</Th>
                    <Th className="px-0 py-1.5 pr-2">Official</Th>
                    <Th className="px-0 py-1.5 pr-2">Issued</Th>
                    <Th className="px-0 py-1.5 pr-2">Approved</Th>
                    <Th className="px-0 py-1.5 pr-2">Drift</Th>
                    <Th className="px-0 py-1.5" />
                  </tr>
                </thead>
                <tbody>
                  {pins.map((p) => (
                    <tr key={p.id} className="border-b border-line/70">
                      <td className="py-1.5 pr-2">
                        <div className="font-medium text-ink">{p.title}</div>
                        <div className="font-mono text-slate-soft">
                          {p.authority} · {p.kind}
                          {p.checksumSha256
                            ? ` · sha256 ${p.checksumSha256.slice(0, 10)}…`
                            : ""}
                        </div>
                      </td>
                      <td className="py-1.5 pr-2 font-mono">
                        {p.officialVersion}
                      </td>
                      <td className="py-1.5 pr-2 font-mono">
                        {p.issueDate}
                        {p.supportBegins ? (
                          <div className="text-slate-soft">
                            support {p.supportBegins}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-1.5 pr-2 font-mono">
                        {p.internalApprovedAt ?? "—"}
                        {p.internalApprovedBy ? (
                          <div className="text-slate-soft">
                            {p.internalApprovedBy}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-1.5 pr-2">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 capitalize",
                            p.drift === "newer-published" &&
                              "bg-flagged-soft text-flagged",
                            p.drift === "current" &&
                              "bg-verified-soft text-verified",
                            (p.drift === "unchecked" || !p.drift) &&
                              "bg-surface-2 text-slate",
                            p.drift === "unreachable" &&
                              "bg-pending-soft text-pending"
                          )}
                        >
                          {p.drift ?? "unchecked"}
                          {p.lastRemoteVersion &&
                          p.lastRemoteVersion !== p.officialVersion
                            ? ` (${p.lastRemoteVersion})`
                            : ""}
                        </span>
                      </td>
                      <td className="py-1.5 text-right">
                        {p.drift === "newer-published" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy || !canManageGuidance}
                            onClick={() => void approve(p.id)}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve remote
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate">
              Filter one authority (tap again to clear)
            </span>
            {authorities.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={filter === a}
                onClick={() => setFilter(filter === a ? null : a)}
                className={cn(
                  "rounded-full border px-2.5 py-1 font-mono text-meta transition-colors",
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
            disabled={busy || !canManageGuidance}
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
                      <span className="font-mono text-meta text-slate">
                        {g.authority}
                      </span>
                      <span className="rounded bg-surface-2 px-1.5 py-0.5 text-meta capitalize text-slate">
                        {g.changeType}
                      </span>
                      <span className="font-mono text-meta text-slate-soft">
                        {formatDate(g.publishedAt)}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-meta font-medium capitalize",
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
                          className="rounded border border-line px-1.5 py-0.5 font-mono text-meta"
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
                          className="font-mono text-meta text-accent hover:underline"
                          title="Opens this program if it is still in the demo store"
                        >
                          {pid.replace(/^prg-/, "").toUpperCase()}
                        </Link>
                      ))}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy || !canManageGuidance}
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
