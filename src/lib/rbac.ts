/**
 * Role-based access for demo personas (CC-10).
 * Each role sees only the work it is accountable for.
 */
import type { ReviewTier } from "./types";

export type RoleId =
  | "writer"
  | "cmc"
  | "publisher"
  | "lead"
  | "qa"
  | "intel";

export type Capability =
  | "home"
  | "programs.view"
  | "programs.create"
  | "sops.view"
  | "sops.manage"
  | "sources.upload"
  | "draft.view"
  | "draft.generate"
  | "draft.submit"
  | "review.view"
  | "review.act"
  | "review.esign"
  | "publish.view"
  | "publish.act"
  | "lifecycle.view"
  | "guidelines.view"
  | "guidelines.manage"
  | "requirements.view"
  | "standards.view"
  | "audit.view"
  | "governance.view";

export interface RoleDefinition {
  id: RoleId;
  label: string;
  focus: string;
  capabilities: Capability[];
  reviewTiers: ReviewTier[];
}

const C = {
  writer: [
    "home",
    "programs.view",
    "sops.view",
    "sources.upload",
    "draft.view",
    "draft.generate",
    "draft.submit",
    "review.view",
    "review.act",
    "guidelines.view",
    "requirements.view",
  ],
  cmc: [
    "home",
    "programs.view",
    "sops.view",
    "sources.upload",
    "draft.view",
    "draft.generate",
    "draft.submit",
    "review.view",
    "review.act",
    "guidelines.view",
    "requirements.view",
  ],
  publisher: [
    "home",
    "programs.view",
    "draft.view",
    "publish.view",
    "publish.act",
    "lifecycle.view",
    "standards.view",
  ],
  lead: [
    "home",
    "programs.view",
    "programs.create",
    "sops.view",
    "draft.view",
    "review.view",
    "review.act",
    "lifecycle.view",
    "guidelines.view",
    "requirements.view",
    "standards.view",
  ],
  qa: [
    "home",
    "programs.view",
    "sops.view",
    "sops.manage",
    "draft.view",
    "review.view",
    "review.act",
    "review.esign",
    "audit.view",
    "governance.view",
    "standards.view",
  ],
  intel: [
    "home",
    "programs.view",
    "sops.view",
    "sops.manage",
    "guidelines.view",
    "guidelines.manage",
    "requirements.view",
    "standards.view",
  ],
} as const satisfies Record<RoleId, Capability[]>;

export const ROLES: Record<RoleId, RoleDefinition> = {
  writer: {
    id: "writer",
    label: "Medical writer",
    focus: "Draft Module 2/5 narrative, cite sources, submit your sections for review.",
    capabilities: [...C.writer],
    reviewTiers: ["author", "qc"],
  },
  cmc: {
    id: "cmc",
    label: "CMC author",
    focus: "Draft Module 3 from the data room, keep numbers traceable, scientific review.",
    capabilities: [...C.cmc],
    reviewTiers: ["scientific"],
  },
  publisher: {
    id: "publisher",
    label: "Publishing",
    focus: "Validate the sequence, wire hyperlinks, assemble and download the eCTD ZIP.",
    capabilities: [...C.publisher],
    reviewTiers: [],
  },
  lead: {
    id: "lead",
    label: "Regulatory lead",
    focus: "Portfolio status, start dossiers, regulatory-lead review of blocked sections.",
    capabilities: [...C.lead],
    reviewTiers: ["regulatory_lead", "qc"],
  },
  qa: {
    id: "qa",
    label: "QA / signatory",
    focus: "GxP review, e-sign to final, audit pack, AI model controls.",
    capabilities: [...C.qa],
    reviewTiers: ["qa", "signatory"],
  },
  intel: {
    id: "intel",
    label: "Regulatory intelligence",
    focus: "SOPs, official guidance changes, and the requirement graph — not drafting or ZIP.",
    capabilities: [...C.intel],
    reviewTiers: [],
  },
};

const CAP_SET: Record<RoleId, Set<Capability>> = {
  writer: new Set(C.writer),
  cmc: new Set(C.cmc),
  publisher: new Set(C.publisher),
  lead: new Set(C.lead),
  qa: new Set(C.qa),
  intel: new Set(C.intel),
};

export function hasCapability(roleId: RoleId, cap: Capability): boolean {
  if (cap === "home") return true;
  return CAP_SET[roleId]?.has(cap) ?? false;
}

export function canActOnReviewTier(roleId: RoleId, tier: ReviewTier): boolean {
  return ROLES[roleId].reviewTiers.includes(tier);
}

/** Map a request path (no query) to the capability that unlocks it. */
export function capabilityForPath(pathname: string): Capability | null {
  if (pathname === "/" || pathname === "") return "home";
  if (pathname.startsWith("/sops")) return "sops.view";
  if (pathname === "/programs/new") return "programs.create";
  if (pathname.startsWith("/programs")) return "programs.view";
  if (pathname.startsWith("/drafting")) return "draft.view";
  if (pathname.startsWith("/review")) return "review.view";
  if (pathname.startsWith("/validation")) return "publish.view";
  if (pathname.startsWith("/lifecycle")) return "lifecycle.view";
  if (pathname.startsWith("/guidelines")) return "guidelines.view";
  if (pathname.startsWith("/requirements")) return "requirements.view";
  if (pathname.startsWith("/standards")) return "standards.view";
  if (pathname.startsWith("/audit")) return "audit.view";
  if (pathname.startsWith("/governance")) return "governance.view";
  return null;
}

export function pathAllowed(roleId: RoleId, href: string): boolean {
  const path = href.split("?")[0] || "/";
  const cap = capabilityForPath(path);
  if (!cap) return true;
  return hasCapability(roleId, cap);
}

export interface RoleNavItem {
  href: string;
  label: string;
  match: string;
  cap: Capability;
  programScoped?: boolean;
}

export interface RoleNavGroup {
  label: string;
  items: RoleNavItem[];
}

export function navForRole(roleId: RoleId, programId: string): RoleNavGroup[] {
  const all: RoleNavGroup[] = [
    {
      label: "Your work",
      items: [
        { href: "/", label: "Home", match: "/", cap: "home" },
        {
          href: `/drafting/3.2.P.8?programId=${programId}`,
          label: "Draft",
          match: "/drafting",
          cap: "draft.generate",
        },
        { href: "/review", label: "Review & sign", match: "/review", cap: "review.view" },
        {
          href: `/validation/${programId}`,
          label: "Validate & ZIP",
          match: "/validation",
          cap: "publish.view",
        },
        {
          href: "/programs/new",
          label: "Start a dossier",
          match: "/programs/new",
          cap: "programs.create",
        },
        { href: "/sops", label: "Company SOPs", match: "/sops", cap: "sops.manage" },
        {
          href: "/guidelines",
          label: "Guidance changes",
          match: "/guidelines",
          cap: "guidelines.manage",
        },
        {
          href: "/audit",
          label: "Audit trail",
          match: "/audit",
          cap: "audit.view",
        },
        {
          href: "/governance",
          label: "AI model controls",
          match: "/governance",
          cap: "governance.view",
        },
      ],
    },
    {
      label: "This dossier",
      items: [
        {
          href: `/programs/${programId}`,
          label: "Plan & sources",
          match: "/programs/",
          cap: "programs.view",
          programScoped: true,
        },
        {
          href: `/drafting/3.2.P.8?programId=${programId}`,
          label: "Open draft",
          match: "/drafting",
          cap: "draft.view",
          programScoped: true,
        },
        {
          href: `/lifecycle/${programId}`,
          label: "Lifecycle view",
          match: "/lifecycle",
          cap: "lifecycle.view",
          programScoped: true,
        },
      ],
    },
    {
      label: "Reference",
      items: [
        { href: "/sops", label: "Company SOPs", match: "/sops", cap: "sops.view" },
        {
          href: "/guidelines",
          label: "Guidance changes",
          match: "/guidelines",
          cap: "guidelines.view",
        },
        {
          href: "/requirements",
          label: "Requirements Q&A",
          match: "/requirements",
          cap: "requirements.view",
        },
        {
          href: "/standards",
          label: "HA standards",
          match: "/standards",
          cap: "standards.view",
        },
      ],
    },
  ];

  return all
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => {
        if (!hasCapability(roleId, item.cap)) return false;
        // Keep primary "Draft" in Your work; skip duplicate in This dossier for authors.
        if (
          g.label === "This dossier" &&
          item.match === "/drafting" &&
          hasCapability(roleId, "draft.generate")
        ) {
          return false;
        }
        if (g.label === "Reference" && item.cap === "sops.view" && hasCapability(roleId, "sops.manage")) {
          return false;
        }
        if (
          g.label === "Reference" &&
          item.cap === "guidelines.view" &&
          hasCapability(roleId, "guidelines.manage")
        ) {
          return false;
        }
        return true;
      }),
    }))
    .filter((g) => g.items.length > 0);
}

export interface RoleStep {
  id: string;
  n: number;
  short: string;
  label: string;
  hint: string;
  href: (programId: string) => string;
}

export function workflowForRole(roleId: RoleId): RoleStep[] {
  const steps: RoleStep[] = [];
  const add = (step: Omit<RoleStep, "n">) => {
    steps.push({ ...step, n: steps.length + 1 });
  };
  switch (roleId) {
    case "writer":
    case "cmc":
      add({
        id: "sources",
        short: "Sources",
        label: "Sources",
        hint: "Upload CSR / CoA / stability for this dossier",
        href: (id) => `/programs/${id}`,
      });
      add({
        id: "draft",
        short: "Draft",
        label: "Draft",
        hint: "Generate from those sources, then edit",
        href: (id) => `/drafting/3.2.P.8?programId=${id}`,
      });
      add({
        id: "review",
        short: "Review",
        label: "Review",
        hint: "Submit and handle your review tier",
        href: () => "/review",
      });
      break;
    case "publisher":
      add({
        id: "plan",
        short: "Plan",
        label: "Plan",
        hint: "Confirm leaves and sources",
        href: (id) => `/programs/${id}`,
      });
      add({
        id: "publish",
        short: "ZIP",
        label: "Validate & ZIP",
        hint: "Validate, assemble, download",
        href: (id) => `/validation/${id}`,
      });
      add({
        id: "life",
        short: "Life",
        label: "Lifecycle",
        hint: "Cumulative / sequence view",
        href: (id) => `/lifecycle/${id}`,
      });
      break;
    case "lead":
      add({
        id: "home",
        short: "Home",
        label: "Portfolio",
        hint: "Blocked programs and clocks",
        href: () => "/",
      });
      add({
        id: "create",
        short: "New",
        label: "New dossier",
        hint: "Type, regions, dates",
        href: () => "/programs/new",
      });
      add({
        id: "review",
        short: "Review",
        label: "Lead review",
        hint: "Regulatory-lead tier",
        href: () => "/review",
      });
      break;
    case "qa":
      add({
        id: "review",
        short: "Sign",
        label: "Review & e-sign",
        hint: "QA tier then signatory e-sign",
        href: () => "/review",
      });
      add({
        id: "audit",
        short: "Audit",
        label: "Audit",
        hint: "Inspection pack",
        href: () => "/audit",
      });
      add({
        id: "gov",
        short: "AI",
        label: "AI controls",
        hint: "CoU and generation events",
        href: () => "/governance",
      });
      break;
    case "intel":
      add({
        id: "sops",
        short: "SOPs",
        label: "SOPs",
        hint: "Upload, align, mark effective",
        href: () => "/sops",
      });
      add({
        id: "guide",
        short: "Guide",
        label: "Guidance",
        hint: "Change feed and impact",
        href: () => "/guidelines",
      });
      add({
        id: "req",
        short: "Reqs",
        label: "Requirements",
        hint: "Query the rules graph",
        href: () => "/requirements",
      });
      break;
  }
  return steps;
}

export function stepFromPathForRole(
  _roleId: RoleId,
  pathname: string
): string | null {
  if (pathname.startsWith("/sops")) return "sops";
  if (pathname === "/programs/new") return "create";
  if (pathname.startsWith("/programs/")) return "sources";
  if (pathname.startsWith("/drafting")) return "draft";
  if (pathname.startsWith("/review")) return "review";
  if (pathname.startsWith("/validation")) return "publish";
  if (pathname.startsWith("/lifecycle")) return "life";
  if (pathname.startsWith("/guidelines")) return "guide";
  if (pathname.startsWith("/requirements")) return "req";
  if (pathname.startsWith("/audit")) return "audit";
  if (pathname.startsWith("/governance")) return "gov";
  if (pathname === "/") return "home";
  return null;
}

/** API mutation capability from a route + method/action. */
export function capabilityForApi(
  path: string,
  method: string,
  action?: string
): Capability | null {
  const p = path.replace(/\/$/, "");
  if (method === "GET") return null;
  if (p === "/api/programs" && method === "POST") return "programs.create";
  if (p.includes("/documents") && method === "POST") return "sources.upload";
  if (p.includes("/generate")) return "draft.generate";
  if (p.includes("/submit-review")) return "draft.submit";
  if (p.startsWith("/api/drafts") && method === "PUT") return "draft.generate";
  if (p === "/api/review") {
    if (action === "esign") return "review.esign";
    return "review.act";
  }
  if (p.startsWith("/api/validation")) return "publish.act";
  if (p.startsWith("/api/export/package")) return "publish.act";
  if (p.startsWith("/api/sops")) return "sops.manage";
  if (p.startsWith("/api/requirements") && method === "POST") {
    return "guidelines.manage";
  }
  if (p.startsWith("/api/governance") && method === "POST") return "governance.view";
  return null;
}
