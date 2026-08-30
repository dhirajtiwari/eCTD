"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ReadinessMeter } from "@/components/ui/ReadinessMeter";
import { Button } from "@/components/ui/Button";
import { apiGet, apiPost } from "@/lib/api-client";
import type { Commitment, Correspondence, DossierDocument, Program, TocLeaf } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { AlertTriangle, FileText, ListChecks, Loader2, Package, Upload } from "lucide-react";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";
import { FileTextInput } from "@/components/ui/FileTextInput";
import { Field } from "@/components/ui/Field";
import { NextStepBanner } from "@/components/layout/NextStepBanner";
import { MissingDossier } from "@/components/layout/MissingDossier";

type PlanResponse = {
  program: Program;
  leaves: TocLeaf[];
  commitments: Commitment[];
  correspondence?: Correspondence[];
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
  const { user, can } = useCurrentUser();
  const canUpload = can("sources.upload");
  const { setProgramId } = useActiveProgram();
  const [docs, setDocs] = useState<DossierDocument[]>([]);
  const [upload, setUpload] = useState({
    title: "",
    type: "Stability Report",
    excerpt: "",
    ctdSections: "3.2.P.8",
    fileName: "",
  });
  const [upBusy, setUpBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, room] = await Promise.all([
        apiGet<PlanResponse>(`/api/programs/${encodeURIComponent(programId)}`),
        apiGet<{ documents: DossierDocument[] }>(
          `/api/programs/${encodeURIComponent(programId)}/documents`
        ).catch(() => ({ documents: [] as DossierDocument[] })),
      ]);
      setData(res);
      setDocs(room.documents);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [programId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (data?.program.id) setProgramId(data.program.id);
  }, [data?.program.id, setProgramId]);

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
      title={program ? `Dossier · ${program.code}` : "Dossier"}
      subtitle={
        program
          ? `${program.name} · Step 3 — upload sources here, then open a module to draft`
          : programId
      }
    >
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        {loading && (
          <div className="flex items-center gap-2 text-slate">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading plan…
          </div>
        )}
        {error && !program && (
          <MissingDossier requestedId={programId} detail={error} />
        )}
        {error && program && (
          <div className="rounded-lg border border-flagged/30 bg-flagged-soft px-3 py-2 text-sm text-flagged">
            {error}
          </div>
        )}
        {program && (
          <>
            <NextStepBanner
              step={3}
              title="Add this dossier’s source files, then draft a section"
              href={
                firstDraftable
                  ? `/drafting/${encodeURIComponent(firstDraftable.section)}?programId=${program.id}`
                  : `/drafting/3.2.P.8?programId=${program.id}`
              }
              cta={`Next: draft ${firstDraftable?.section ?? "3.2.P.8"}`}
            >
              Files in the data room below apply only to {program.code}. Company
              SOPs still apply. Open a row in the table of contents to write
              that leaf.
            </NextStepBanner>
            <div className="grid gap-3 md:grid-cols-3">
              <Card className="md:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-accent">
                        {program.code}
                      </span>
                      <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-meta">
                        {program.submissionType}
                      </span>
                      <span className="font-mono text-meta text-slate">
                        eCTD {program.ectdVersion} · seq {program.sequence}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-lg font-semibold">
                      {program.molecule} · {program.indication}
                    </h2>
                    <p className="mt-1 text-xs text-slate">
                      {program.pathway} · Owner {program.owner} · Due{" "}
                      {formatDate(program.dueDate)}
                      {program.studyId ? ` · Study ${program.studyId}` : ""}
                      {program.plannedSubmitDate
                        ? ` · Submit ${formatDate(program.plannedSubmitDate)}`
                        : ""}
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

            {(data.correspondence?.length ?? 0) > 0 && (
              <Card>
                <CardHeader
                  title="Health-authority correspondence"
                  subtitle="Information requests, complete-response letters, and advice linked to commitments"
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-xs uppercase tracking-wider text-slate">
                        <th scope="col" className="px-2 py-2 font-medium">Authority</th>
                        <th scope="col" className="px-2 py-2 font-medium">Type</th>
                        <th scope="col" className="px-2 py-2 font-medium">Reference</th>
                        <th scope="col" className="px-2 py-2 font-medium">Subject</th>
                        <th scope="col" className="px-2 py-2 font-medium">Response due</th>
                        <th scope="col" className="px-2 py-2 font-medium">Status</th>
                        <th scope="col" className="px-2 py-2 font-medium">Links</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.correspondence ?? []).map((c) => (
                        <tr key={c.id} className="border-b border-line last:border-0 align-top">
                          <td className="px-2 py-2 font-semibold">{c.authority}</td>
                          <td className="px-2 py-2 text-slate">{c.type}</td>
                          <td className="px-2 py-2 font-mono text-meta">{c.reference}</td>
                          <td className="max-w-xs px-2 py-2 text-slate">{c.subject}</td>
                          <td className="px-2 py-2 font-mono text-meta text-slate">
                            {c.responseDueAt ? formatDate(c.responseDueAt) : "—"}
                          </td>
                          <td className="px-2 py-2">
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-meta font-medium",
                                c.status === "responded" || c.status === "closed"
                                  ? "bg-verified-soft text-verified"
                                  : c.status === "in-progress"
                                    ? "bg-pending-soft text-pending"
                                    : "bg-surface-2 text-slate"
                              )}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="px-2 py-2 font-mono text-meta text-slate">
                            {c.linkedCommitmentId ? `${c.linkedCommitmentId} · ` : ""}
                            {(c.linkedSections ?? []).join(", ") || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            <Card>
              <CardHeader
                title="This dossier’s source files"
                subtitle="CSR, CoA, stability reports, specs — used only when drafting this submission"
              />
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2">
                  <FileTextInput
                    onLoaded={(r) =>
                      setUpload((u) => ({
                        ...u,
                        title: u.title || r.title,
                        excerpt: r.body,
                        fileName: r.fileName,
                      }))
                    }
                  />
                  <Field label="Document title">
                    <input
                      className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-xs"
                      placeholder="Document title"
                      value={upload.title}
                      onChange={(e) =>
                        setUpload({ ...upload, title: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Type">
                    <input
                      className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-xs"
                      placeholder="CSR, CoA, batch record…"
                      value={upload.type}
                      onChange={(e) =>
                        setUpload({ ...upload, type: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="CTD sections">
                    <input
                      className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-xs"
                      placeholder="Comma-separated, e.g. 3.2.P.8"
                      value={upload.ctdSections}
                      onChange={(e) =>
                        setUpload({ ...upload, ctdSections: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Source excerpt">
                    <textarea
                      className="w-full rounded-lg border border-line bg-surface-2 p-2 text-xs"
                      rows={4}
                      placeholder="Paste source excerpt used for grounding"
                      value={upload.excerpt}
                      onChange={(e) =>
                        setUpload({ ...upload, excerpt: e.target.value })
                      }
                    />
                  </Field>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={upBusy || !upload.title || !upload.excerpt || !canUpload}
                    onClick={async () => {
                      setUpBusy(true);
                      try {
                        await apiPost(
                          `/api/programs/${program.id}/documents`,
                          {
                            ...upload,
                            ctdSections: upload.ctdSections
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean),
                            actor: user.name,
                          }
                        );
                        const room = await apiGet<{
                          documents: DossierDocument[];
                        }>(`/api/programs/${program.id}/documents`);
                        setDocs(room.documents);
                        setUpload({
                          ...upload,
                          title: "",
                          excerpt: "",
                          fileName: "",
                        });
                      } finally {
                        setUpBusy(false);
                      }
                    }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Add to data room
                  </Button>
                </div>
                <ul className="max-h-56 space-y-1.5 overflow-y-auto text-xs">
                  {docs.length === 0 && (
                    <li className="text-slate">
                      No dossier-specific sources yet. Library sources and SOPs
                      still apply.
                    </li>
                  )}
                  {docs.map((d) => (
                    <li
                      key={d.id}
                      className="rounded-lg border border-line px-2 py-1.5"
                    >
                      <div className="font-medium">{d.title}</div>
                      <div className="font-mono text-meta text-slate">
                        {d.type} · {d.ctdSections.join(", ") || "unmapped"} ·{" "}
                        {d.uploadedBy}
                        {d.fileName ? ` · ${d.fileName}` : ""}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>

            <Card padding="none">
              <div className="border-b border-line px-4 py-3">
                <CardHeader
                  title="Sections to write (ICH table of contents)"
                  subtitle="Click a leaf to draft it. Status and owner update as you generate and review."
                  className="mb-0"
                />
              </div>
              {byModule.map(({ module, leaves: modLeaves }) => (
                <div key={module} className="border-b border-line last:border-0">
                  <div
                    className={cn(
                      "bg-surface-2/70 px-4 py-2 text-meta font-semibold uppercase tracking-wider text-slate",
                      program.focusModule === module &&
                        "bg-accent-soft/60 text-accent"
                    )}
                  >
                    Module {module}
                    {program.focusModule === module ? " · focus" : ""}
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
                            "rounded px-1.5 py-0.5 text-meta font-medium uppercase",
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
                        <span className="font-mono text-meta text-slate">
                          {leaf.lifecycle}
                        </span>
                        <span className="font-mono text-meta text-slate-soft">
                          {formatDate(leaf.dueDate)}
                        </span>
                        {leaf.flags > 0 && (
                          <span className="text-meta text-flagged">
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
