export const DEFAULT_PROGRAM_ID = "prg-nx-401";

export type WorkflowStepId =
  | "sops"
  | "create"
  | "sources"
  | "draft"
  | "review"
  | "publish";

export interface WorkflowStep {
  id: WorkflowStepId;
  n: number;
  short: string;
  label: string;
  hint: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: "sops",
    n: 1,
    short: "SOPs",
    label: "Company SOPs",
    hint: "Upload procedures and mark them effective",
  },
  {
    id: "create",
    n: 2,
    short: "Dossier",
    label: "Start dossier",
    hint: "Type, study ID, dates, focus module",
  },
  {
    id: "sources",
    n: 3,
    short: "Sources",
    label: "Upload sources",
    hint: "CSR, CoA, stability — this dossier only",
  },
  {
    id: "draft",
    n: 4,
    short: "Draft",
    label: "Draft sections",
    hint: "Generate from those sources, then edit",
  },
  {
    id: "review",
    n: 5,
    short: "Review",
    label: "Review & sign",
    hint: "Tiers through signatory e-sign",
  },
  {
    id: "publish",
    n: 6,
    short: "Publish",
    label: "Validate & ZIP",
    hint: "Check, assemble, download the package",
  },
];

export function stepHref(id: WorkflowStepId, programId: string): string {
  switch (id) {
    case "sops":
      return "/sops";
    case "create":
      return "/programs/new";
    case "sources":
      return `/programs/${programId}`;
    case "draft":
      return `/drafting/${encodeURIComponent("3.2.P.8")}?programId=${programId}`;
    case "review":
      return "/review";
    case "publish":
      return `/validation/${programId}`;
  }
}

export function stepFromPath(pathname: string): WorkflowStepId | null {
  if (pathname.startsWith("/sops")) return "sops";
  if (pathname === "/programs/new") return "create";
  if (pathname.startsWith("/programs/")) return "sources";
  if (pathname.startsWith("/drafting")) return "draft";
  if (pathname.startsWith("/review")) return "review";
  if (pathname.startsWith("/validation") || pathname.startsWith("/lifecycle")) {
    return "publish";
  }
  return null;
}
