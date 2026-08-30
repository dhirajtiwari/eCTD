"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { apiPost } from "@/lib/api-client";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";
import type { Program, Region } from "@/lib/types";
import { NextStepBanner } from "@/components/layout/NextStepBanner";
import { Field, Fieldset } from "@/components/ui/Field";

const TYPES = [
  "Original NDA",
  "Original BLA",
  "Original MAA",
  "IND",
  "ANDA",
  "Supplement",
  "Amendment",
  "Variation",
  "Annual Report",
];
const REGIONS: Region[] = ["FDA", "EMA", "HC", "PMDA", "MHRA", "TGA", "Swissmedic"];

export default function NewDossierPage() {
  const router = useRouter();
  const { user } = useCurrentUser();
  const { setProgramId } = useActiveProgram();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    name: "",
    molecule: "",
    indication: "",
    submissionType: "Original NDA",
    regions: ["FDA"] as Region[],
    studyId: "",
    dueDate: "2026-12-01",
    plannedSubmitDate: "2026-11-15",
    ectdVersion: "4.0" as "3.2.2" | "4.0",
    focusModule: 3,
  });

  const toggleRegion = (r: Region) => {
    setForm((f) => ({
      ...f,
      regions: f.regions.includes(r)
        ? f.regions.filter((x) => x !== r)
        : [...f.regions, r],
    }));
  };

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiPost<{ program: Program }>("/api/programs", {
        ...form,
        owner: user.name,
        actor: user.name,
      });
      setProgramId(res.program.id);
      router.push(`/programs/${res.program.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="Start a dossier"
      subtitle="Step 2 — name the submission. Next you will upload the source documents it is based on."
    >
      <div className="mx-auto max-w-xl space-y-4 p-5">
        <NextStepBanner
          step={2}
          title="After you create it, stay on this dossier"
          href="/sops"
          cta="Need SOPs first?"
        >
          Company SOPs should already be effective. This form only creates the
          empty CTD skeleton and data room.
        </NextStepBanner>
        <Card>
          <CardHeader
            title="Submission details"
            subtitle="Type, regions, study ID and dates. After create you land on the data room for this dossier."
          />
          {error && (
            <p className="mb-3 text-sm text-flagged">{error}</p>
          )}
          <div className="space-y-3">
            <Field label="Application / dossier code">
              <input
                className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                value={form.code}
                placeholder="NX-402"
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </Field>
            <Field label="Name">
              <input
                className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                value={form.name}
                placeholder="Nexora NDA sequence 0001"
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Molecule">
                <input
                  className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                  value={form.molecule}
                  onChange={(e) => setForm({ ...form, molecule: e.target.value })}
                />
              </Field>
              <Field label="Indication">
                <input
                  className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                  value={form.indication}
                  onChange={(e) => setForm({ ...form, indication: e.target.value })}
                />
              </Field>
            </div>
            <Field
              label="Submission type"
              hint="Original NDA/BLA/MAA for a first sequence. Supplement / Variation / Amendment for lifecycle. Annual Report is a distinct sequence type."
            >
              <select
                className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                value={form.submissionType}
                onChange={(e) =>
                  setForm({ ...form, submissionType: e.target.value })
                }
              >
                {TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Study ID (optional)">
              <input
                className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                value={form.studyId}
                placeholder="NX-401-301"
                onChange={(e) => setForm({ ...form, studyId: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field
                label="Internal due date"
                hint="Team clock — not a PDUFA date"
              >
                <input
                  type="date"
                  className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </Field>
              <Field
                label="Planned submit date"
                hint="Used on the portfolio clocks rail"
              >
                <input
                  type="date"
                  className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                  value={form.plannedSubmitDate}
                  onChange={(e) =>
                    setForm({ ...form, plannedSubmitDate: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="eCTD version">
              <select
                className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                value={form.ectdVersion}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ectdVersion: e.target.value as "3.2.2" | "4.0",
                  })
                }
              >
                <option value="4.0">4.0 (new apps / dual-run)</option>
                <option value="3.2.2">3.2.2 (existing lifecycle)</option>
              </select>
            </Field>
            <Field
              label="Focus module"
              hint="Which CTD module you will draft first. The full skeleton is still created."
            >
              <select
                className="h-8 w-full rounded-lg border border-line bg-surface-2 px-2 text-[13px] outline-none focus:border-accent"
                value={form.focusModule}
                onChange={(e) =>
                  setForm({ ...form, focusModule: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 })
                }
              >
                {[1, 2, 3, 4, 5].map((m) => (
                  <option key={m} value={m}>
                    Module {m}
                  </option>
                ))}
              </select>
            </Field>
            <Fieldset
              legend="Target regions"
              hint="At least one health authority. Drives Module 1 regional rules."
            >
              <div className="flex flex-wrap gap-1.5">
                {REGIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => toggleRegion(r)}
                    aria-pressed={form.regions.includes(r)}
                    className={`rounded-full border px-2 py-0.5 text-xs ${
                      form.regions.includes(r)
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-line text-slate"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </Fieldset>
            <Button
              variant="primary"
              className="w-full"
              disabled={busy || !form.code || !form.name}
              onClick={() => void create()}
            >
              Create dossier & CTD skeleton
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}


