"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { FileTextInput } from "@/components/ui/FileTextInput";
import { apiGet, apiPost } from "@/lib/api-client";
import type { SopAlignmentFinding, SopDocument } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/lib/user-context";
import { FileUp, Radio, RefreshCw } from "lucide-react";
import { NextStepBanner } from "@/components/layout/NextStepBanner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToastBar } from "@/components/ui/Toast";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";

export default function SopsPage() {
  const { user, can } = useCurrentUser();
  const canManageSops = can("sops.manage");
  const [sops, setSops] = useState<SopDocument[]>([]);
  const [findings, setFindings] = useState<SopAlignmentFinding[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [revisingId, setRevisingId] = useState<string | null>(null);
  const [reviseBody, setReviseBody] = useState("");
  const [reviseVersion, setReviseVersion] = useState("");
  const [effectiveId, setEffectiveId] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    title: "",
    version: "1.0",
    ownerFunction: "Regulatory",
    ctdSections: "3.2.P.8",
    body: "",
    fileName: "",
  });

  const load = useCallback(async () => {
    const [s, f] = await Promise.all([
      apiGet<{ sops: SopDocument[] }>("/api/sops"),
      apiGet<{ findings: SopAlignmentFinding[] }>("/api/sops?findings=1"),
    ]);
    setSops(s.sops);
    setFindings(f.findings);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async () => {
    setBusy(true);
    try {
      await apiPost("/api/sops", { ...form, actor: user.name });
      setToast(
        `Uploaded ${form.code || form.title} — in review until marked effective`
      );
      setForm({
        ...form,
        title: "",
        body: "",
        code: "",
        fileName: "",
      });
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const align = async () => {
    setBusy(true);
    try {
      const res = await apiPost<{
        findings: SopAlignmentFinding[];
        checked: number;
      }>("/api/sops", { action: "align", actor: user.name });
      setToast(
        `Alignment job: ${res.checked} SOPs · ${res.findings.length} new finding(s) — conflicts not auto-resolved`
      );
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Align failed");
    } finally {
      setBusy(false);
    }
  };

  const fetchPubs = async () => {
    setBusy(true);
    try {
      const res = await apiPost<{
        newChanges: number;
        checked: string[];
        findings: SopAlignmentFinding[];
        checkedSops: number;
      }>("/api/sops", { action: "fetch", actor: user.name });
      setToast(
        `Official publications: ${res.checked.join(", ")} · ${res.newChanges} new · ${res.findings.length} SOP finding(s)`
      );
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Fetch failed");
    } finally {
      setBusy(false);
    }
  };

  const markEffective = async (sopId: string) => {
    setBusy(true);
    try {
      await apiPost("/api/sops", {
        action: "status",
        sopId,
        status: "effective",
        actor: user.name,
      });
      setToast("SOP marked effective — now retrieved during drafting");
      setEffectiveId(null);
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Status update failed");
    } finally {
      setBusy(false);
    }
  };

  const submitRevise = async (sopId: string) => {
    setBusy(true);
    try {
      await apiPost("/api/sops", {
        action: "revise",
        sopId,
        version: reviseVersion || undefined,
        body: reviseBody || undefined,
        actor: user.name,
      });
      setToast("SOP revised — prior version superseded; new version in review");
      setRevisingId(null);
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Revise failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="Company SOPs"
      subtitle="Step 1 — upload internal procedures. Drafting only uses SOPs marked effective."
    >
      {toast && (
        <ToastBar message={toast} tone="info" onDismiss={() => setToast(null)} />
      )}
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        <NextStepBanner
          step={1}
          title="Keep SOPs current, then start the submission"
          href="/programs/new"
          cta="Next: start a dossier"
        >
          Upload or revise SOPs on the right. Mark new ones effective so
          authors and agents can use them. Official-publication checks never
          rewrite an SOP by themselves.
        </NextStepBanner>
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Card padding="none">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <CardHeader
                title="Effective and in-review SOPs"
                subtitle="Only effective SOPs are retrieved for drafting. Uploads start in review."
                className="mb-0"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || !canManageSops}
                  onClick={() => void fetchPubs()}
                >
                  <Radio className="h-3.5 w-3.5" />
                  Fetch official pubs
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || !canManageSops}
                  onClick={() => void align()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Run alignment check
                </Button>
              </div>
            </div>
            <ul className="divide-y divide-line">
              {sops.length === 0 && (
                <li className="px-4 py-6">
                  <EmptyState title="No SOPs uploaded">
                    Upload your first procedure on the right. Drafting only
                    uses SOPs marked effective.
                  </EmptyState>
                </li>
              )}
              {sops.map((s) => (
                <li key={s.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-accent">
                      {s.code}
                    </span>
                    <span className="text-sm font-medium">{s.title}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-meta font-medium",
                        s.alignment === "conflict" &&
                          "bg-flagged-soft text-flagged",
                        s.alignment === "stricter" &&
                          "bg-pending-soft text-pending",
                        s.alignment === "equal" &&
                          "bg-verified-soft text-verified",
                        s.alignment === "unchecked" &&
                          "bg-surface-2 text-slate"
                      )}
                    >
                      {s.alignment}
                    </span>
                    <span className="text-meta text-slate">
                      v{s.version} · {s.status} · {s.ownerFunction}
                    </span>
                    {s.status !== "superseded" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy || !canManageSops}
                        onClick={() => {
                          setRevisingId(s.id);
                          setReviseBody(s.body);
                          setReviseVersion("");
                        }}
                      >
                        Revise
                      </Button>
                    )}
                    {s.status === "in_review" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy || !canManageSops}
                        onClick={() => setEffectiveId(s.id)}
                      >
                        Mark effective
                      </Button>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate">
                    {s.body}
                  </p>
                  <div className="mt-1 font-mono text-meta text-slate">
                    CTD {s.ctdSections.join(", ")}
                    {s.fileName ? ` · file ${s.fileName}` : ""}
                    {s.linkedGuidelines.length
                      ? ` · ${s.linkedGuidelines.join(", ")}`
                      : ""}
                    {s.lastAlignmentCheck
                      ? ` · checked ${s.lastAlignmentCheck.slice(0, 10)}`
                      : ""}
                  </div>
                  {revisingId === s.id && (
                    <div className="mt-2 space-y-2 rounded-lg border border-line bg-surface-2 p-2">
                      <input
                        className="h-8 w-full rounded-lg border border-line bg-surface px-2 text-xs"
                        placeholder={`New version (blank = bump ${s.version})`}
                        value={reviseVersion}
                        onChange={(e) => setReviseVersion(e.target.value)}
                      />
                      <textarea
                        className="w-full rounded-lg border border-line bg-surface p-2 text-xs"
                        rows={4}
                        value={reviseBody}
                        onChange={(e) => setReviseBody(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          onClick={() => void submitRevise(s.id)}
                        >
                          Save revision
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setRevisingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <div className="space-y-3">
            <Card>
              <CardHeader
                title="Upload SOP"
                subtitle="File or paste. New SOPs stay in review until a responsible role marks them effective."
              />
              <div className="space-y-2">
                <FileTextInput
                  onLoaded={(r) =>
                    setForm((f) => ({
                      ...f,
                      title: f.title || r.title,
                      body: r.body,
                      fileName: r.fileName,
                      code:
                        f.code ||
                        r.title
                          .toUpperCase()
                          .replace(/[^A-Z0-9]+/g, "-")
                          .slice(0, 20),
                    }))
                  }
                />
                {(
                  [
                    ["code", "Code", "SOP-REG-099"],
                    ["title", "Title", "Title"],
                    ["version", "Version", "1.0"],
                    ["ownerFunction", "Owner function", "Regulatory CMC"],
                    ["ctdSections", "CTD sections", "3.2.P.8, 2.3"],
                  ] as const
                ).map(([k, label, ph]) => (
                  <Field key={k} label={label}>
                    <input
                      value={form[k]}
                      placeholder={ph}
                      onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                      className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-xs outline-none focus:border-accent"
                    />
                  </Field>
                ))}
                <Field label="SOP body">
                  <textarea
                    value={form.body}
                    placeholder="SOP body text (grounding excerpt)"
                    rows={5}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                    className="w-full rounded-lg border border-line bg-surface-2 p-2 text-xs outline-none focus:border-accent"
                  />
                </Field>
                <Button
                  variant="primary"
                  className="w-full"
                  disabled={busy || !form.title || !form.body || !canManageSops}
                  onClick={() => void upload()}
                >
                  <FileUp className="h-3.5 w-3.5" />
                  Ingest SOP
                </Button>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Alignment findings"
                subtitle="Never auto-resolve SOP vs guideline (M1-05). Revise the SOP or acknowledge."
              />
              <ul className="max-h-56 space-y-2 overflow-y-auto">
                {findings.length === 0 && (
                  <li className="text-xs text-slate">
                    No findings yet. Fetch official publications or run
                    alignment.
                  </li>
                )}
                {findings.map((f) => (
                  <li
                    key={f.id}
                    className="rounded-lg border border-line px-2 py-1.5 text-meta"
                  >
                    <span className="font-medium">{f.status}</span>
                    {f.resolvedAt ? " · resolved" : " · open"} ·{" "}
                    {f.guidelineTitle}
                    <p className="mt-0.5 text-slate">{f.detail}</p>
                    {!f.resolvedAt && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="mt-1"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await apiPost("/api/sops", {
                              action: "acknowledge",
                              findingId: f.id,
                              actor: user.name,
                            });
                            await load();
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Acknowledge
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={!!effectiveId}
        title="Mark SOP effective?"
        confirmLabel="Mark effective"
        busy={busy}
        onCancel={() => setEffectiveId(null)}
        onConfirm={() => {
          if (effectiveId) void markEffective(effectiveId);
        }}
      >
        Effective SOPs are retrieved during drafting and pinned on generate
        (M1-17). This applies to every dossier in the demo store — confirm
        the procedure is ready for authors and agents.
      </ConfirmDialog>
    </AppShell>
  );
}
