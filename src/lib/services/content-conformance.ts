/**
 * Drafting content conformance (CC-01..CC-04 + ICH M4 completeness).
 * Checks a section's authored draft against validator/reviewer expectations:
 * grounding/provenance coverage, abstention resolution, ungrounded numbers,
 * required-subsection completeness, and leaf-title limits. Emits coded findings
 * that gate submit-review, mirroring how package validation gates gateway export.
 */
import { store } from "@/lib/store/memory-store";
import type { DraftBlock, Region } from "@/lib/types";
import { sectionTitle } from "@/lib/section-meta";
import { requirementFor } from "@/lib/data/ctd-requirements";
import { lintNumericClaims } from "./numeric-lint";

export interface ContentFinding {
  id: string;
  severity: "error" | "warning" | "info";
  code: string;
  message: string;
  blockId?: string;
}

export interface ContentConformance {
  section: string;
  findings: ContentFinding[];
  provenanceCoverage: number;
  blocked: boolean;
  summary: { errors: number; warnings: number; info: number };
}

const LEAF_TITLE_MAX = 512;
const COVERAGE_THRESHOLD = 0.8;
const HAS_DIGIT = /\d/;
const HAS_UNIT = /%|mg|mcg|kg|ml|month|week|day|hour|unit|iu|ng|nm/i;

let counter = 0;
function fid(code: string): string {
  counter += 1;
  return `cc-${code}-${counter}`;
}

/** Source IDs cited by any drafted Module 3-5 leaf (for M2 traceability). */
function citedSourcesInModules3to5(): Set<string> {
  const ids = new Set<string>();
  for (const [sec, blocks] of Object.entries(store.draftBlocks)) {
    if (!/^[345]\./.test(sec)) continue;
    for (const b of blocks) {
      for (const p of b.provenance ?? []) {
        if (p.sourceId) ids.add(p.sourceId);
      }
    }
  }
  return ids;
}

function sourceCorpus(blocks: DraftBlock[], programId?: string): string {
  const cited = new Set<string>();
  const parts: string[] = [];
  for (const b of blocks) {
    for (const p of b.provenance ?? []) {
      if (p.sourceId) cited.add(p.sourceId);
      const src = p.sourceId
        ? store.sources.find((s) => s.id === p.sourceId)
        : undefined;
      if (src?.system === "GUIDANCE") continue;
      if (p.snippet) parts.push(p.snippet);
    }
  }
  for (const s of store.sources) {
    if (s.system === "GUIDANCE") continue;
    if (cited.has(s.id) || (programId && s.programId === programId) || !s.programId) {
      if (s.fullText) parts.push(s.fullText);
      else if (s.excerpt) parts.push(s.excerpt);
    }
  }
  for (const sop of store.sops) {
    if (sop.status === "effective") parts.push(sop.body);
  }
  return parts.join("\n");
}

/** Evaluate authored draft blocks against content expectations for a section. */
export function checkContentConformance(
  section: string,
  blocks: DraftBlock[],
  leafTitle = sectionTitle(section),
  regions?: Region[],
  programId?: string
): ContentConformance {
  const findings: ContentFinding[] = [];
  const narrative = blocks.filter((b) => b.type === "narrative");
  const tables = blocks.filter((b) => b.type === "table");
  const substantive = [...narrative, ...tables];

  if (substantive.length === 0) {
    findings.push({
      id: fid("CONTENT-01"),
      severity: "error",
      code: "CONTENT-01",
      message: "No authored narrative or table content for this section.",
    });
  }

  const grounded = narrative.filter((b) => (b.provenance?.length ?? 0) > 0);
  const coverage = narrative.length ? grounded.length / narrative.length : 1;

  const ungroundedAi = narrative.filter(
    (b) => b.isAi && (b.provenance?.length ?? 0) === 0
  );
  if (ungroundedAi.length) {
    findings.push({
      id: fid("CONTENT-02"),
      severity: "error",
      code: "CONTENT-02",
      message: `${ungroundedAi.length} AI narrative block(s) have no provenance (ungrounded claim, CC-01/02).`,
      blockId: ungroundedAi[0].id,
    });
  }

  if (narrative.length && coverage < COVERAGE_THRESHOLD) {
    findings.push({
      id: fid("CONTENT-03"),
      severity: "warning",
      code: "CONTENT-03",
      message: `Provenance coverage ${Math.round(coverage * 100)}% is below the ${Math.round(
        COVERAGE_THRESHOLD * 100
      )}% expectation for submission-grade narrative.`,
    });
  }

  const unresolved = blocks.filter(
    (b) => b.type === "flag" || b.flagged || b.confidence === "abstain"
  );
  if (unresolved.length) {
    findings.push({
      id: fid("CONTENT-04"),
      severity: "warning",
      code: "CONTENT-04",
      message: `${unresolved.length} flagged/abstained block(s) require human resolution before finalization (CC-04).`,
      blockId: unresolved[0].id,
    });
  }

  const numericUngrounded = narrative.filter((b) => {
    if (!(HAS_DIGIT.test(b.content) && HAS_UNIT.test(b.content))) return false;
    const prov = b.provenance ?? [];
    return !prov.some((p) => p.datasetId || p.page);
  });
  if (numericUngrounded.length) {
    findings.push({
      id: fid("CONTENT-05"),
      severity: "warning",
      code: "CONTENT-05",
      message: `${numericUngrounded.length} block(s) state quantitative values without dataset/page-anchored provenance (CC-03).`,
      blockId: numericUngrounded[0].id,
    });
  }

  const weakQuote = narrative.filter((b) => {
    const prov = b.provenance ?? [];
    if (!prov.length) return false;
    return prov.every((p) => (p.matchScore ?? 1) < 0.4);
  });
  if (weakQuote.length) {
    const aiWeak = weakQuote.filter((b) => b.isAi);
    findings.push({
      id: fid("CONTENT-08"),
      severity: aiWeak.length ? "error" : "warning",
      code: "CONTENT-08",
      message: `${weakQuote.length} block(s) have provenance quotes that do not match source text (faithfulness).`,
      blockId: weakQuote[0].id,
    });
  }

  const numeric = lintNumericClaims(narrative, sourceCorpus(blocks, programId));
  if (numeric.findings.length) {
    findings.push({
      id: fid("CONTENT-09"),
      severity: "error",
      code: "CONTENT-09",
      message: `${numeric.findings.length} ungrounded numeric claim(s): ${numeric.findings
        .slice(0, 4)
        .map((f) => f.claim)
        .join(", ")}.`,
      blockId: numeric.findings[0].blockId,
    });
  }

  const req = requirementFor(section, regions);
  if (req) {
    const corpus = substantive.map((b) => b.content).join("\n").toLowerCase();
    const missing = req.requiredTopics.filter((topic) => {
      const kws = req.topicKeywords[topic] ?? [];
      return !kws.some((kw) => corpus.includes(kw.toLowerCase()));
    });
    if (missing.length) {
      findings.push({
        id: fid("GRN-04"),
        severity: "warning",
        code: "GRN-04",
        message: `Missing expected ICH M4${regions?.length ? ` / ${regions.join("+")}` : ""} subsection topic(s): ${missing.join("; ")}.`,
      });
    }
    const narrativeChars = narrative.reduce((n, b) => n + b.content.length, 0);
    if (substantive.length && narrativeChars < req.minNarrativeChars) {
      findings.push({
        id: fid("CONTENT-07"),
        severity: "warning",
        code: "CONTENT-07",
        message: `Narrative is thin (${narrativeChars} chars; ~${req.minNarrativeChars} expected for this section).`,
      });
    }
  }

  if (leafTitle.length > LEAF_TITLE_MAX) {
    findings.push({
      id: fid("DRAFT-01"),
      severity: "warning",
      code: "DRAFT-01",
      message: `Leaf title exceeds ${LEAF_TITLE_MAX} characters (${leafTitle.length}).`,
    });
  }

  // Module 2 summaries must trace to Module 3-5 source evidence (M2 grounding).
  if (section.startsWith("2.")) {
    const m35 = citedSourcesInModules3to5();
    const orphans = new Set<string>();
    for (const b of narrative) {
      for (const p of b.provenance ?? []) {
        if (p.sourceId && !m35.has(p.sourceId)) orphans.add(p.sourceId);
      }
    }
    if (orphans.size) {
      findings.push({
        id: fid("CONTENT-06"),
        severity: "warning",
        code: "CONTENT-06",
        message: `Module 2 summary cites ${orphans.size} source(s) not traceable to any drafted Module 3-5 leaf.`,
      });
    }
  }

  const summary = {
    errors: findings.filter((f) => f.severity === "error").length,
    warnings: findings.filter((f) => f.severity === "warning").length,
    info: findings.filter((f) => f.severity === "info").length,
  };

  if (!summary.errors && !summary.warnings) {
    findings.push({
      id: fid("CONTENT-00"),
      severity: "info",
      code: "CONTENT-00",
      message: "Content conformance checks passed.",
    });
    summary.info += 1;
  }

  return {
    section,
    findings,
    provenanceCoverage: coverage,
    blocked: summary.errors > 0,
    summary,
  };
}

/** Conformance for a section using the current stored draft blocks. */
export function conformanceForSection(section: string): ContentConformance {
  const blocks = store.draftBlocks[section] ?? [];
  return checkContentConformance(section, blocks);
}

/** Thrown when submit-review is blocked by content-conformance errors. */
export class ContentConformanceError extends Error {
  readonly conformance: ContentConformance;
  constructor(conformance: ContentConformance) {
    const codes = conformance.findings
      .filter((f) => f.severity === "error")
      .map((f) => f.code)
      .join(", ");
    super(`Content conformance blocked (${codes}). Resolve or acknowledge to submit.`);
    this.name = "ContentConformanceError";
    this.conformance = conformance;
  }
}
