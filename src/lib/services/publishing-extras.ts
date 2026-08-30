/**
 * Publishing helpers: CV keywords, hyperlink graph, issue remediation (GAP-01/02/03)
 */
import { store } from "@/lib/store/memory-store";
import type {
  HyperlinkEdge,
  LeafKeywordAssignment,
  ValidationIssue,
} from "@/lib/types";
import { recordAudit } from "./audit";
import { sectionModule } from "@/lib/section-meta";

export const ICH_CV_PACKAGE = {
  name: "ICH-eCTD-v4.0-CV",
  version: "1.0.3",
  effectiveDate: "2026-06-01",
  notes:
    "Aligned to ICH eCTD v4.0 Controlled Vocabulary Package v1.0.3 (endorsed June 2026; FDA date-support for CV began 2025-02-21). Demo keyword subset only.",
  keywords: [
    "admin",
    "quality",
    "nonclinical",
    "clinical",
    "labeling",
    "correspondence",
    "study-report",
    "dataset",
  ],
};

function defaultKeyword(section: string): string {
  const m = sectionModule(section);
  if (m === 1) return section.includes("14") ? "labeling" : "admin";
  if (m === 3) return "quality";
  if (m === 4) return "nonclinical";
  if (m === 5) return "clinical";
  return "quality";
}

export function listLeafKeywords(): LeafKeywordAssignment[] {
  return store.leafKeywords;
}

export function assignLeafKeyword(
  section: string,
  keyword: string,
  actor: string
): { ok: boolean; assignment?: LeafKeywordAssignment; error?: string } {
  if (!ICH_CV_PACKAGE.keywords.includes(keyword)) {
    return {
      ok: false,
      error: `Keyword '${keyword}' not in ${ICH_CV_PACKAGE.name} v${ICH_CV_PACKAGE.version}`,
    };
  }
  const assignment: LeafKeywordAssignment = {
    section,
    keyword,
    cvPackage: ICH_CV_PACKAGE.name,
    cvVersion: ICH_CV_PACKAGE.version,
    assignedAt: new Date().toISOString(),
    assignedBy: actor,
  };
  store.leafKeywords = [
    assignment,
    ...store.leafKeywords.filter((k) => k.section !== section),
  ];
  // Clear CV validation error for this leaf when keyword assigned
  for (const pid of Object.keys(store.validationIssues)) {
    store.validationIssues[pid] = store.validationIssues[pid].filter(
      (i) => !(i.code === "ICH-CV-04" && i.leaf === section)
    );
  }
  recordAudit({
    actor,
    actorType: "human",
    action: "EDIT",
    entity: "Leaf",
    entityId: section,
    detail: `Assigned CV keyword '${keyword}' (${ICH_CV_PACKAGE.name} v${ICH_CV_PACKAGE.version})`,
  });
  store.persist();
  return { ok: true, assignment };
}

export function ensureKeywordsForToc(actor = "Publishing Agent") {
  for (const leaf of store.tocLeaves) {
    if (!store.leafKeywords.some((k) => k.section === leaf.section)) {
      assignLeafKeyword(leaf.section, defaultKeyword(leaf.section), actor);
    }
  }
  return store.leafKeywords;
}

export function getHyperlinkReport(programId: string): {
  programId: string;
  edges: HyperlinkEdge[];
  broken: number;
  ok: number;
} {
  let edges = store.hyperlinks[programId];
  if (!edges) {
    edges = [
      {
        id: "hl-1",
        fromSection: "2.3",
        toSection: "3.2.P.5.1",
        anchor: "table-specs",
        status: "broken",
        message: "Broken hyperlink from 2.3 QOS to 3.2.P.5.1 table anchor",
      },
      {
        id: "hl-2",
        fromSection: "2.3",
        toSection: "3.2.P.8",
        anchor: "stability-summary",
        status: "ok",
        message: "Link verified",
      },
      {
        id: "hl-3",
        fromSection: "2.5",
        toSection: "5.3.5.1",
        anchor: "csr-301",
        status: "unverified",
        message: "Target leaf not final — re-verify after CSR freeze",
      },
      {
        id: "hl-4",
        fromSection: "1.14.1",
        toSection: "3.2.P.5.1",
        anchor: "specs",
        status: "ok",
        message: "Labeling cross-ref to specs OK",
      },
    ];
    store.hyperlinks[programId] = edges;
  }
  return {
    programId,
    edges,
    broken: edges.filter((e) => e.status === "broken").length,
    ok: edges.filter((e) => e.status === "ok").length,
  };
}

export function repairHyperlink(
  programId: string,
  edgeId: string,
  actor: string
): { ok: boolean; edge?: HyperlinkEdge; error?: string } {
  const report = getHyperlinkReport(programId);
  const edge = report.edges.find((e) => e.id === edgeId);
  if (!edge) return { ok: false, error: "Hyperlink not found" };
  const fixed: HyperlinkEdge = {
    ...edge,
    status: "ok",
    message: `Repaired by ${actor} — anchor re-bound`,
  };
  store.hyperlinks[programId] = report.edges.map((e) =>
    e.id === edgeId ? fixed : e
  );
  // Drop HL validation warnings for this pair
  const issues = store.validationIssues[programId] ?? [];
  store.validationIssues[programId] = issues.filter(
    (i) =>
      !(
        i.category === "hyperlink" &&
        i.leaf === edge.fromSection
      )
  );
  recordAudit({
    actor,
    actorType: "human",
    action: "EDIT",
    entity: "Hyperlink",
    entityId: edgeId,
    detail: `Repaired link ${edge.fromSection} → ${edge.toSection}#${edge.anchor}`,
    programId,
  });
  store.persist();
  return { ok: true, edge: fixed };
}

export function remediateValidationIssue(
  programId: string,
  issueId: string,
  actor: string
): {
  ok: boolean;
  issue?: ValidationIssue;
  action?: string;
  error?: string;
} {
  const issues = store.validationIssues[programId] ?? [];
  const issue = issues.find((i) => i.id === issueId);
  if (!issue) return { ok: false, error: "Issue not found" };

  if (issue.category === "cv" && issue.leaf) {
    const kw = defaultKeyword(issue.leaf);
    assignLeafKeyword(issue.leaf, kw, actor);
    store.validationIssues[programId] = (
      store.validationIssues[programId] ?? []
    ).filter((i) => i.id !== issueId);
    store.persist();
    return {
      ok: true,
      issue,
      action: `Assigned CV keyword '${kw}' to ${issue.leaf}`,
    };
  }

  if (issue.category === "stf") {
    store.stfGenerated[programId] = true;
    store.validationIssues[programId] = issues.filter((i) => i.id !== issueId);
    recordAudit({
      actor,
      actorType: "human",
      action: "GENERATE",
      entity: "STF",
      entityId: programId,
      detail: `Generated Study Tagging File skeleton for ${issue.leaf ?? "study"}`,
      programId,
    });
    store.persist();
    return { ok: true, issue, action: "STF generated and issue cleared" };
  }

  if (issue.category === "hyperlink") {
    const report = getHyperlinkReport(programId);
    const broken = report.edges.find((e) => e.status === "broken");
    if (broken) {
      repairHyperlink(programId, broken.id, actor);
    }
    store.validationIssues[programId] = (
      store.validationIssues[programId] ?? []
    ).filter((i) => i.id !== issueId);
    store.persist();
    return { ok: true, issue, action: "Hyperlink repaired" };
  }

  // Generic: downgrade to info / clear
  store.validationIssues[programId] = issues.filter((i) => i.id !== issueId);
  recordAudit({
    actor,
    actorType: "human",
    action: "EDIT",
    entity: "Validation",
    entityId: issueId,
    detail: `Remediated ${issue.code}: ${issue.message}`,
    programId,
  });
  store.persist();
  return { ok: true, issue, action: "Issue cleared" };
}

export function keywordForLeaf(section: string): string {
  return (
    store.leafKeywords.find((k) => k.section === section)?.keyword ??
    defaultKeyword(section)
  );
}
