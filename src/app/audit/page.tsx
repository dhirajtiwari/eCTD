"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api-client";
import type { AuditEvent } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";
import { Bot, Cpu, Download, Loader2, Shield, User } from "lucide-react";
import { ReferenceGuide } from "@/components/layout/NextStepBanner";
import { useActiveProgram } from "@/lib/program-context";

const actionColor: Record<string, string> = {
  GENERATE: "text-accent bg-accent-soft",
  VERIFY: "text-verified bg-verified-soft",
  EDIT: "text-ink bg-surface-2",
  FLAG: "text-flagged bg-flagged-soft",
  INGEST: "text-violet bg-accent-soft",
  ESIGN: "text-verified bg-verified-soft",
};

export default function AuditPage() {
  const { programId } = useActiveProgram();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityId, setEntityId] = useState("3.2.P.8");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiGet<{ events: AuditEvent[] }>("/api/audit");
      setEvents(data.events);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const exportPack = async () => {
    const pack = await apiGet<unknown>(
      `/api/audit?pack=1&entityId=${encodeURIComponent(entityId)}`
    );
    const blob = new Blob([JSON.stringify(pack, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inspection-pack-${entityId.replace(/\./g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Audit trail"
      subtitle="Who generated, edited, or signed what — export a pack for one section"
    >
      <div className="mx-auto max-w-[1100px] space-y-4 p-5">
        <ReferenceGuide
          title="This is the evidence view, not a work queue"
          href={`/validation/${programId}`}
          cta="Back to validate & ZIP"
        >
          Generate, edit, and e-sign happen on Draft and Review. Come here to
          reconstruct who did what, or export a pack for one section ID.
        </ReferenceGuide>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate">
            Live feed of agent generation, critic passes, human edits, and
            e-signatures.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
              className="h-8 rounded-lg border border-line bg-surface px-2 font-mono text-xs"
              placeholder="entity e.g. 3.2.P.8"
              aria-label="Entity ID for inspection pack"
            />
            <Button size="sm" variant="secondary" onClick={() => void load()}>
              Refresh
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void exportPack()}>
              <Download className="h-3.5 w-3.5" />
              Export inspection pack
            </Button>
          </div>
        </div>

        <Card padding="none">
          <div className="border-b border-line px-4 py-3">
            <CardHeader
              title="Event stream"
              subtitle="Newest first. Resetting the demo store clears this list."
              className="mb-0"
            />
          </div>
          {loading ? (
            <div className="flex justify-center py-12 text-slate">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3 px-4 py-3.5">
                  <div
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      e.actorType === "agent" && "bg-accent-soft text-accent",
                      e.actorType === "human" &&
                        "bg-verified-soft text-verified",
                      e.actorType === "system" && "bg-surface-2 text-slate"
                    )}
                  >
                    {e.actorType === "agent" && <Bot className="h-4 w-4" />}
                    {e.actorType === "human" && <User className="h-4 w-4" />}
                    {e.actorType === "system" && <Cpu className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                          actionColor[e.action] ?? "bg-surface-2 text-slate"
                        )}
                      >
                        {e.action}
                      </span>
                      <span className="text-xs font-medium">{e.actor}</span>
                      <span className="font-mono text-[11px] text-slate">
                        {e.entity}:{e.entityId}
                      </span>
                      <span className="ml-auto font-mono text-[11px] text-slate-soft">
                        {formatDateTime(e.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-ink">{e.detail}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {e.modelVersion && (
                        <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-slate">
                          model {e.modelVersion}
                        </span>
                      )}
                      {e.sources?.map((s) => (
                        <span
                          key={s}
                          className="rounded border border-verified/20 bg-verified-soft/50 px-1.5 py-0.5 font-mono text-[10px] text-verified"
                        >
                          src:{s}
                        </span>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="border-ink/10 bg-ink text-white">
          <div className="flex items-start gap-3">
            <Shield className="h-5 w-5 text-verified" />
            <div>
              <h3 className="font-display text-sm font-semibold">
                Evidence reconstruction — section 3.2.P.8
              </h3>
              <p className="mt-1 text-xs text-white/70">
                Use Export inspection pack to download the chronological JSON
                used for inspector queries (GAP-05).
              </p>
            </div>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
