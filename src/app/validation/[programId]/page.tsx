"use client";

import { use, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { SeverityBadge } from "@/components/ui/StatusBadge";
import { apiGet, apiPost } from "@/lib/api-client";
import type { EctdPackage, Program, ValidationIssue } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  Download,
  Eye,
  FileCode2,
  Loader2,
  Package,
  Play,
  Send,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";
import { NextStepBanner } from "@/components/layout/NextStepBanner";
import { MissingDossier } from "@/components/layout/MissingDossier";
import { ToastBar } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SpecNote } from "@/components/ui/SpecNote";
import type { HyperlinkEdge } from "@/lib/types";

type ValidationResponse = {
  program?: Program;
  issues: ValidationIssue[];
  blocked: boolean;
  pdfChecks: { name: string; status: "pass" | "warn" | "fail" }[];
  lastPackage?: EctdPackage | null;
  hyperlinks?: {
    edges: HyperlinkEdge[];
    broken: number;
    ok: number;
  };
  stfGenerated?: boolean;
};

export default function ValidationPage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const { programId } = use(params);
  const { user, can } = useCurrentUser();
  const canPublish = can("publish.act");
  const { setProgramId } = useActiveProgram();
  const [data, setData] = useState<ValidationResponse | null>(null);
  const [pkg, setPkg] = useState<EctdPackage | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showXml, setShowXml] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmZip, setConfirmZip] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<ValidationResponse>(
        `/api/validation/${programId}`
      );
      setData(res);
      if (res.lastPackage) setPkg(res.lastPackage as EctdPackage);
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

  const runValidate = async () => {
    setBusy(true);
    try {
      const res = await apiPost<{
        issues: ValidationIssue[];
        blocked: boolean;
        summary: { errors: number; warnings: number };
      }>(`/api/validation/${programId}`, { action: "validate" });
      setToast(
        `Validation complete · ${res.summary.errors} errors · ${res.summary.warnings} warnings`
      );
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Validation failed");
    } finally {
      setBusy(false);
    }
  };

  const assemble = async () => {
    setBusy(true);
    try {
      const assembled = await apiPost<EctdPackage>(
        `/api/validation/${programId}`,
        { action: "assemble" }
      );
      setPkg(assembled);
      setToast(
        assembled.validationBlocked
          ? `Package assembled but BLOCKED for gateway (seq ${assembled.sequence})`
          : `Package ready for preview (seq ${assembled.sequence})`
      );
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Assemble failed");
    } finally {
      setBusy(false);
    }
  };

  const downloadPackage = async () => {
    setBusy(true);
    try {
      // Full eCTD ZIP with PDF leaves + TOC + wired hyperlinks
      const zipRes = await fetch(`/api/export/package/${programId}`);
      if (!zipRes.ok) {
        const err = await zipRes.json().catch(() => ({}));
        throw new Error(err.error ?? "ZIP build failed");
      }
      const zipBlob = await zipRes.blob();
      const zipUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = zipUrl;
      a.download =
        zipRes.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] ??
        `${programId}-ectd-package.zip`;
      a.click();
      URL.revokeObjectURL(zipUrl);

      const meta = await apiPost<{
        filename: string;
        package: EctdPackage;
      }>(`/api/validation/${programId}`, { action: "download" });
      setPkg(meta.package);

      setToast(
        `Downloaded eCTD ZIP · ${zipRes.headers.get("X-Pdf-Count") ?? "?"} content PDFs · ${zipRes.headers.get("X-Leaf-Count") ?? "?"} leaves`
      );
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Download failed");
    } finally {
      setBusy(false);
    }
  };

  const wireLinks = async () => {
    setBusy(true);
    try {
      const res = await apiPost<{
        repaired: number;
        edges: { status: string }[];
      }>(`/api/validation/${programId}`, { action: "wire-hyperlinks" });
      setToast(
        `Hyperlinks wired · ${res.repaired} updated · ${res.edges.filter((e) => e.status === "ok").length} OK`
      );
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Wire failed");
    } finally {
      setBusy(false);
    }
  };

  const downloadToc = () => {
    window.location.href = `/api/export/dossier-toc/${programId}`;
  };

  const gatewayExport = async () => {
    setBusy(true);
    try {
      await apiPost(`/api/validation/${programId}`, {
        action: "gateway-export",
        actor: user.name,
      });
      setToast("Gateway export bundle prepared (demo — not transmitted)");
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Gateway export blocked");
    } finally {
      setBusy(false);
    }
  };

  const remediate = async (issueId: string) => {
    setBusy(true);
    try {
      const res = await apiPost<{ action?: string }>(
        `/api/validation/${programId}`,
        { action: "remediate", issueId, actor: user.name }
      );
      setToast(res.action ?? "Issue remediated");
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Remediate failed");
    } finally {
      setBusy(false);
    }
  };

  const assignAllKeywords = async () => {
    setBusy(true);
    try {
      await apiPost(`/api/validation/${programId}`, {
        action: "assign-all-keywords",
        actor: user.name,
      });
      setToast("CV keywords assigned to all TOC leaves");
      await runValidate();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Keyword assign failed");
    } finally {
      setBusy(false);
    }
  };

  const repairLink = async (edgeId: string) => {
    setBusy(true);
    try {
      await apiPost(`/api/validation/${programId}`, {
        action: "repair-hyperlink",
        edgeId,
        actor: user.name,
      });
      setToast("Hyperlink repaired");
      await load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Repair failed");
    } finally {
      setBusy(false);
    }
  };

  const program = data?.program;
  const issues = data?.issues ?? [];
  const errors = issues.filter((i) => i.severity === "error").length;
  const warnings = issues.filter((i) => i.severity === "warning").length;

  return (
    <AppShell
      title="Validate & package"
      subtitle={
        program
          ? `Step 6 — ${program.code} seq ${program.sequence} · eCTD ${program.ectdVersion}. Run checks, then download the ZIP.`
          : programId
      }
    >
      {toast && (
        <ToastBar
          message={toast}
          tone="warning"
          onDismiss={() => setToast(null)}
        />
      )}
      {data && !program ? (
        <MissingDossier requestedId={programId} />
      ) : (
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        <NextStepBanner
          step={6}
          title="Run Validate, then Download eCTD ZIP"
          href="/audit"
          cta="See the audit trail"
        >
          This ZIP is a structural package for the demo — not an agency-certified
          validator. After you assemble, the audit trail records who did what.
        </NextStepBanner>
        <div className="grid gap-3 md:grid-cols-4">
          <Card padding="sm">
            <p className="text-meta uppercase tracking-wider text-slate">
              Validation
            </p>
            <p
              className={cn(
                "mt-1 font-display text-xl font-semibold",
                data?.blocked ? "text-flagged" : "text-verified"
              )}
            >
              {data?.blocked ? "Blocked" : "Clear"}
            </p>
            <p className="text-meta text-slate">
              {errors} errors · {warnings} warnings
            </p>
          </Card>
          <Card padding="sm">
            <p className="text-meta uppercase tracking-wider text-slate">
              Backbone
            </p>
            <p className="mt-1 font-display text-xl font-semibold">
              eCTD {program?.ectdVersion ?? "—"}
            </p>
            <p className="text-meta text-slate">Publishing rules engine</p>
          </Card>
          <Card padding="sm">
            <p className="text-meta uppercase tracking-wider text-slate">
              Lifecycle
            </p>
            <p className="mt-1 font-display text-xl font-semibold font-mono">
              {program?.sequence ?? "—"}
            </p>
            <p className="text-meta text-slate">ops assigned per leaf</p>
          </Card>
          <Card padding="sm">
            <p className="text-meta uppercase tracking-wider text-slate">
              Gateway
            </p>
            <p className="mt-1 font-display text-xl font-semibold">
              {pkg && !pkg.validationBlocked ? "Exportable" : "Not sent"}
            </p>
            <p className="text-meta text-slate">FDA ESG · receipt N/A</p>
          </Card>
        </div>

        {loading && !data && (
          <div className="flex items-center gap-2 text-sm text-slate">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading validation…
          </div>
        )}
        <p className="text-xs text-slate">
          Publishing sequence: <strong>1 Validate</strong> →{" "}
          <strong>2 Assemble</strong> → <strong>3 Download ZIP</strong>.
          Hyperlink wiring and gateway export are optional extras.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={busy || !canPublish}
            onClick={() => void runValidate()}
            aria-label="1. Run validation suite"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            1. Validate
          </Button>
          <Button
            variant="secondary"
            disabled={busy || !canPublish}
            onClick={() => void assemble()}
            aria-label="2. Assemble package"
          >
            <Package className="h-3.5 w-3.5" />
            2. Assemble
          </Button>
          <Button
            variant="primary"
            disabled={busy || !canPublish}
            onClick={() => setConfirmZip(true)}
            aria-label="3. Download eCTD ZIP"
          >
            <Download className="h-3.5 w-3.5" />
            3. Download eCTD ZIP
          </Button>
          <Button
            variant="ghost"
            disabled={busy || !canPublish}
            onClick={() => void assignAllKeywords()}
          >
            Assign CV keywords
          </Button>
          <Button
            variant="ghost"
            disabled={busy || !canPublish}
            onClick={() => void wireLinks()}
          >
            Wire hyperlinks
          </Button>
          <Button
            variant="ghost"
            disabled={busy || !canPublish}
            onClick={() => downloadToc()}
          >
            Dossier TOC PDF
          </Button>
          <Link href={`/lifecycle/${programId}`}>
            <Button variant="ghost">Lifecycle preview</Button>
          </Link>
          <Button
            variant="ghost"
            disabled={busy || !pkg || !canPublish}
            onClick={() => setShowXml((v) => !v)}
            aria-label={showXml ? "Hide backbone XML" : "Show gateway preview"}
          >
            <Eye className="h-3.5 w-3.5" />
            {showXml ? "Hide backbone" : "Gateway preview"}
          </Button>
          <Button
            variant="ghost"
            disabled={busy || !pkg || pkg.validationBlocked || !canPublish}
            title="Demo only — does not transmit to FDA ESG"
            aria-label="Prepare ESG export (demo, disabled when blocked)"
            onClick={() => void gatewayExport()}
          >
            <Send className="h-3.5 w-3.5" />
            Prepare ESG export
          </Button>
        </div>
        <p className="text-xs text-slate">
          ESG export stays disabled while validation is blocked or no package
          is assembled. It does not transmit to FDA ESG in this demo.
        </p>

        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card padding="none">
            <div className="border-b border-line px-4 py-3">
              <CardHeader
                title="Agency validation results"
                subtitle="Controlled vocabulary, study tagging, and hyperlinks"
                className="mb-0"
                action={<SpecNote>M2-29</SpecNote>}
              />
            </div>
            <ul className="divide-y divide-line">
              {issues.map((issue) => (
                <li
                  key={issue.id}
                  role={issue.severity === "error" ? "alert" : undefined}
                  className="flex items-start gap-3 px-4 py-3 hover:bg-surface-2/50"
                >
                  {issue.severity === "error" ? (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-flagged" />
                  ) : issue.severity === "warning" ? (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-pending" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={issue.severity} />
                      <span className="font-mono text-meta text-slate">
                        {issue.code}
                      </span>
                      <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-meta text-slate">
                        {issue.category}
                      </span>
                    </div>
                    <p className="mt-1 text-sm">{issue.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {issue.leaf && (
                        <Link
                          href={`/drafting/${encodeURIComponent(issue.leaf)}?programId=${programId}`}
                          className="font-mono text-xs text-accent hover:underline"
                        >
                          → leaf {issue.leaf}
                        </Link>
                      )}
                      {(issue.severity === "error" ||
                        issue.severity === "warning") && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy || !canPublish}
                          onClick={() => void remediate(issue.id)}
                        >
                          Remediate
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
              {issues.length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-slate">
                  No issues yet — run validation suite.
                </li>
              )}
            </ul>
          </Card>

          <div className="space-y-3">
            <Card>
              <CardHeader title="PDF technical checks" subtitle="Fonts, page size, searchable text" />
              <ul className="space-y-2 text-xs">
                {(data?.pdfChecks ?? []).map((c) => (
                  <li
                    key={c.name}
                    className="flex items-center justify-between rounded-lg border border-line px-2.5 py-1.5"
                  >
                    <span>{c.name}</span>
                    <span
                      className={cn(
                        "font-mono text-meta font-medium uppercase",
                        c.status === "pass" && "text-verified",
                        c.status === "warn" && "text-pending",
                        c.status === "fail" && "text-flagged"
                      )}
                    >
                      {c.status}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader
                title="Hyperlink graph"
                subtitle={`${data?.hyperlinks?.broken ?? 0} broken · ${data?.hyperlinks?.ok ?? 0} ok`}
              />
              <ul className="space-y-2 text-xs">
                {(data?.hyperlinks?.edges ?? []).map((e) => (
                  <li
                    key={e.id}
                    className="rounded-lg border border-line px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-meta">
                        {e.fromSection} → {e.toSection}
                      </span>
                      <span
                        className={cn(
                          "font-mono text-meta uppercase",
                          e.status === "ok" && "text-verified",
                          e.status === "broken" && "text-flagged",
                          e.status === "unverified" && "text-pending"
                        )}
                      >
                        {e.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate">{e.message}</p>
                    {e.status === "broken" && (
                      <Button
                        size="sm"
                        className="mt-1"
                        variant="secondary"
                        disabled={busy || !canPublish}
                        onClick={() => void repairLink(e.id)}
                      >
                        Repair
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader
                title="Package preview"
                subtitle="As an agency reviewer will see this sequence"
              />
              <div className="rounded-lg border border-dashed border-line-strong bg-surface-2 p-4">
                <Package className="mx-auto h-8 w-8 text-slate-soft" />
                <pre className="mt-2 max-h-48 overflow-auto text-left font-mono text-meta text-slate">
                  {pkg?.treePreview ??
                    `m1/\nm2/\nm3/32p8-stability.pdf\nm5/…\nindex.xml`}
                </pre>
                {pkg && (
                  <p className="mt-2 text-center text-meta text-slate">
                    {pkg.manifest.fileCount} files ·{" "}
                    {pkg.manifest.readyForGateway
                      ? "ready for gateway"
                      : "blocked"}{" "}
                    · {pkg.leaves.length} leaves
                  </p>
                )}
                <Button
                  size="sm"
                  className="mt-3 w-full"
                  variant="secondary"
                  disabled={busy || !canPublish}
                  onClick={() => void downloadPackage()}
                >
                  <Download className="h-3.5 w-3.5" />
                  Download eCTD ZIP (PDFs + XML + TOC)
                </Button>
                <Button
                  size="sm"
                  className="mt-2 w-full"
                  variant="secondary"
                  disabled={busy || !canPublish}
                  onClick={() => downloadToc()}
                >
                  Comprehensive TOC PDF only
                </Button>
                <Button
                  size="sm"
                  className="mt-2 w-full"
                  variant="secondary"
                  disabled={busy || !canPublish}
                  onClick={() => void wireLinks()}
                >
                  Wire inter-leaf hyperlinks
                </Button>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="CTD leaf export"
                subtitle="PDF = eCTD leaf candidate (lead-region page size) · DOCX = authoring intermediate"
              />
              <p className="mb-2 text-meta text-slate">
                Agencies receive a sequence package (index.xml + PDF leaves), not
                a single Word file. Export each drafted leaf, then assemble.
              </p>
              <ul className="max-h-56 space-y-1.5 overflow-y-auto text-xs">
                {(pkg?.leaves ?? []).slice(0, 12).map((leaf) => (
                  <li
                    key={leaf.section}
                    className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-line px-2 py-1.5"
                  >
                    <span className="font-mono text-meta text-accent">
                      {leaf.section}
                    </span>
                    <span className="flex gap-1">
                      <a
                        className="rounded border border-line px-1.5 py-0.5 text-meta hover:bg-surface-2"
                        href={`/api/export/section/${encodeURIComponent(leaf.section)}?format=docx&programId=${programId}`}
                      >
                        DOCX
                      </a>
                      <a
                        className="rounded bg-chrome px-1.5 py-0.5 text-meta text-white hover:bg-chrome-elevated"
                        href={`/api/export/section/${encodeURIComponent(leaf.section)}?format=pdf&programId=${programId}`}
                      >
                        PDF
                      </a>
                    </span>
                  </li>
                ))}
                {!pkg?.leaves?.length && (
                  <li className="text-meta text-slate">
                    Assemble a package first, or open a section in Drafting and
                    use DOCX / PDF leaf buttons. Example:{" "}
                    <a
                      className="text-accent underline"
                      href={`/api/export/section/3.2.P.8?format=pdf&programId=${programId}`}
                    >
                      3.2.P.8 PDF
                    </a>
                  </li>
                )}
              </ul>
            </Card>
          </div>
        </div>

        {showXml && pkg && (
          <Card>
            <CardHeader
              title={pkg.backbone}
              subtitle="Structural demo backbone — not agency-certified"
            />
            <pre className="max-h-80 overflow-auto rounded-lg border border-line bg-chrome p-3 font-mono text-meta text-white/90">
              {pkg.backboneXml}
            </pre>
          </Card>
        )}
      </div>
      )}
      <ConfirmDialog
        open={confirmZip}
        title="Download eCTD ZIP?"
        confirmLabel="Download ZIP"
        busy={busy}
        onCancel={() => setConfirmZip(false)}
        onConfirm={() => {
          setConfirmZip(false);
          void downloadPackage();
        }}
      >
        This builds a structural demo package (backbone + leaves +{" "}
        <span className="font-mono">util/</span>). It is not an
        agency-certified submission. Confirm you want to download it now.
      </ConfirmDialog>
    </AppShell>
  );
}
