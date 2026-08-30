"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { BookOpen, ExternalLink, Loader2 } from "lucide-react";
import { ReferenceGuide } from "@/components/layout/NextStepBanner";
import type { HaStandardEntry } from "@/lib/data/ha-standards-catalog";

type Catalog = {
  reviewed: string;
  disclaimer: string;
  ich: {
    name: string;
    implementationGuidePackage: string;
    controlledVocabularyPackage: string;
    fileFormatSpec: string;
    m8SupportPackageUpdate: string;
    url: string;
  };
  pdf: {
    pdfVersion: string;
    fonts: string;
    security: string;
    pathLength: number;
    leafTitleMax: number;
    fdaPage: string;
    emaPage: string;
  };
  authorities: HaStandardEntry[];
};

const ectdTone: Record<string, string> = {
  required: "bg-flagged-soft text-flagged",
  optional: "bg-pending-soft text-pending",
  accepted: "bg-verified-soft text-verified",
  pilot: "bg-accent-soft text-accent",
  not_yet: "bg-surface-2 text-slate",
};

export default function StandardsPage() {
  const [data, setData] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<Catalog>("/api/standards")
      .then(setData)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load standards")
      );
  }, []);

  return (
    <AppShell
      title="Health-authority standards"
      subtitle="Which eCTD version each agency accepts. Planning aid — not a certified validator."
    >
      <div className="mx-auto max-w-[1200px] space-y-4 p-5">
        <ReferenceGuide
          title="Use this when choosing 3.2.2 vs 4.0"
          href="/programs/new"
          cta="Start a dossier"
        >
          Pick the version on the new-dossier form. Then validate before you
          download the ZIP.
        </ReferenceGuide>
        {error && (
          <Card className="border-flagged/30">
            <p className="text-sm text-flagged" role="alert">
              Could not load the standards catalog: {error}
            </p>
          </Card>
        )}
        {!data && !error && (
          <div className="flex justify-center py-12 text-slate" aria-live="polite">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="ml-2 text-xs">Loading standards catalog…</span>
          </div>
        )}
        {data && (
          <>
            <Card className="border-accent/20">
              <div className="flex items-start gap-3">
                <BookOpen className="h-5 w-5 text-accent" />
                <div>
                  <h2 className="font-display text-sm font-semibold">
                    ICH eCTD v4.0 baseline
                  </h2>
                  <p className="mt-1 text-xs text-slate">
                    Catalog review date {data.reviewed}. {data.disclaimer}
                  </p>
                  <ul className="mt-2 space-y-1 text-xs">
                    <li>IG package: {data.ich.implementationGuidePackage}</li>
                    <li>CV: {data.ich.controlledVocabularyPackage}</li>
                    <li>File formats: {data.ich.fileFormatSpec}</li>
                    <li>{data.ich.m8SupportPackageUpdate}</li>
                  </ul>
                  <a
                    href={data.ich.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs text-accent hover:underline"
                  >
                    ICH eCTD v4.0 page <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </Card>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["PDF version", data.pdf.pdfVersion],
                ["Fonts", data.pdf.fonts],
                ["Path length", `<= ${data.pdf.pathLength} chars`],
                ["Security", data.pdf.security],
              ].map(([k, v]) => (
                <Card key={k} padding="sm">
                  <p className="text-meta uppercase tracking-wider text-slate">
                    {k}
                  </p>
                  <p className="mt-1 text-sm font-medium">{v}</p>
                </Card>
              ))}
            </div>

            <Card padding="none">
              <div className="border-b border-line px-4 py-3">
                <CardHeader
                  title="Authority status"
                  subtitle="v3.2.2 vs v4.0 · Module 1 · validation pack · gateway"
                  className="mb-0"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-surface-2 text-xs uppercase tracking-wider text-slate">
                      <th scope="col" className="px-3 py-2 font-medium">Authority</th>
                      <th scope="col" className="px-3 py-2 font-medium">v3.2.2</th>
                      <th scope="col" className="px-3 py-2 font-medium">v4.0</th>
                      <th scope="col" className="px-3 py-2 font-medium">Validation pack</th>
                      <th scope="col" className="px-3 py-2 font-medium">AI directive</th>
                      <th scope="col" className="px-3 py-2 font-medium">Gateway</th>
                      <th scope="col" className="px-3 py-2 font-medium">Page</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.authorities.map((a) => (
                      <tr key={a.authority} className="border-b border-line align-top">
                        <td className="px-3 py-2">
                          <div className="font-semibold">{a.authority}</div>
                          <div className="text-meta text-slate">{a.name}</div>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-meta font-medium",
                              ectdTone[a.ectd322]
                            )}
                          >
                            {a.ectd322}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-meta font-medium",
                              ectdTone[a.ectd40]
                            )}
                          >
                            {a.ectd40}
                          </span>
                          <p className="mt-1 max-w-xs text-meta leading-relaxed text-slate">
                            {a.ectd40Notes}
                          </p>
                        </td>
                        <td className="max-w-[220px] px-3 py-2 text-meta text-slate">
                          {a.validationPack}
                          {a.validationPackDate && (
                            <div className="font-mono">{a.validationPackDate}</div>
                          )}
                        </td>
                        <td className="max-w-[200px] px-3 py-2 text-meta">
                          {a.aiDirective ? (
                            <span
                              className="cursor-help rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent"
                              title={a.aiDirective}
                            >
                              AI guidance
                            </span>
                          ) : (
                            <span className="text-slate-soft">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-meta">{a.gateway}</td>
                        <td className="px-3 py-2 font-mono text-meta">
                          {a.pageSize}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
