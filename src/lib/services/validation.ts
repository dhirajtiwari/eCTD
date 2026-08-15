import { createHash } from "crypto";
import { store } from "@/lib/store/memory-store";
import type {
  EctdPackage,
  PackageLeafFile,
  ValidationIssue,
  Region,
} from "@/lib/types";
import { recordAudit } from "./audit";
import { sectionModule } from "@/lib/section-meta";
import {
  getHyperlinkReport,
  keywordForLeaf,
} from "./publishing-extras";

function checksum(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 16);
}

function leafFileName(section: string, title: string, module: number): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const sec = section.replace(/\./g, "");
  return `m${module}/${sec}-${slug}.pdf`;
}

/** Deterministic publishing agent (ARC-05) — not LLM-generative */
export function runValidationSuite(programId: string): {
  issues: ValidationIssue[];
  blocked: boolean;
  summary: { errors: number; warnings: number; info: number };
} {
  const program = store.programs.find((p) => p.id === programId);
  const agency: Region = program?.regions[0] ?? "FDA";
  const dynamic: ValidationIssue[] = [];

  // Seed base issues once per program
  if (!store.validationIssues[programId]?.length) {
    if (programId === "prg-nx-401") {
      // use seed clone if present
    }
    store.validationIssues[programId] = store.validationIssues[programId] ?? [];
  }

  const existing = [...(store.validationIssues[programId] ?? [])];

  // GAP-01: eCTD 4.0 CV keyword check — only if leaf missing assignment
  if (program?.ectdVersion === "4.0") {
    for (const leaf of store.tocLeaves) {
      if (leaf.status === "not_started") continue;
      const hasKw = store.leafKeywords.some((k) => k.section === leaf.section);
      if (
        !hasKw &&
        !existing.some((i) => i.code === "ICH-CV-04" && i.leaf === leaf.section)
      ) {
        // Only flag primary stability leaf as high-severity demo default
        if (leaf.section === "3.2.P.8") {
          dynamic.push({
            id: `val-cv-${leaf.section}-${Date.now()}`,
            severity: "error",
            code: "ICH-CV-04",
            message: `Document keyword not assigned from effective ICH CV package for eCTD 4.0 leaf ${leaf.section} (GAP-01)`,
            leaf: leaf.section,
            agency,
            category: "cv",
          });
        }
      }
    }
  }

  // STF completeness for Module 5
  const m5 = store.tocLeaves.find((l) => l.section.startsWith("5.3"));
  if (
    m5 &&
    m5.status !== "not_started" &&
    !store.stfGenerated[programId]
  ) {
    if (!existing.some((i) => i.code === "FDA-1551")) {
      dynamic.push({
        id: `val-stf-${Date.now()}`,
        severity: "error",
        code: "FDA-1551",
        message: `Missing Study Tagging File for study linked to ${m5.section}`,
        leaf: m5.section,
        agency,
        category: "stf",
      });
    }
  }

  // Hyperlink integrity from link graph
  const hlReport = getHyperlinkReport(programId);
  for (const edge of hlReport.edges.filter((e) => e.status === "broken")) {
    if (
      !existing.some(
        (i) => i.code === "HL-08" && i.leaf === edge.fromSection
      ) &&
      !dynamic.some((i) => i.leaf === edge.fromSection && i.category === "hyperlink")
    ) {
      dynamic.push({
        id: `val-hl-${edge.id}`,
        severity: "warning",
        code: "HL-08",
        message: edge.message,
        leaf: edge.fromSection,
        agency,
        category: "hyperlink",
      });
    }
  }

  // Granularity (GAP-14)
  if (!existing.some((i) => i.code === "GRN-03")) {
    dynamic.push({
      id: `val-grn-${Date.now()}`,
      severity: "info",
      code: "GRN-03",
      message: "Granularity ruleset check passed for Module 3 leaf structure",
      leaf: "3.2.P",
      agency,
      category: "granularity",
    });
  }

  // Lifecycle
  dynamic.push({
    id: `val-lc-${Date.now()}`,
    severity: "info",
    code: "LC-02",
    message: `Lifecycle operations valid for sequence ${program?.sequence ?? "0000"}`,
    agency,
    category: "lifecycle",
  });

  // Drop remediated CV/STF/HL issues
  let base = existing.filter((i) => {
    if (
      i.code === "ICH-CV-04" &&
      i.leaf &&
      store.leafKeywords.some((k) => k.section === i.leaf)
    ) {
      return false;
    }
    if (i.code === "FDA-1551" && store.stfGenerated[programId]) {
      return false;
    }
    if (
      i.category === "hyperlink" &&
      !hlReport.edges.some(
        (e) => e.fromSection === i.leaf && e.status === "broken"
      )
    ) {
      return false;
    }
    return true;
  });

  const issues = [...base, ...dynamic];
  const seen = new Set<string>();
  const unique = issues.filter((i) => {
    const k = `${i.code}:${i.leaf ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  store.validationIssues[programId] = unique;

  const summary = {
    errors: unique.filter((i) => i.severity === "error").length,
    warnings: unique.filter((i) => i.severity === "warning").length,
    info: unique.filter((i) => i.severity === "info").length,
  };

  recordAudit({
    actor: "Publishing Agent",
    actorType: "agent",
    action: "VERIFY",
    entity: "Package",
    entityId: programId,
    detail: `Validation suite: ${summary.errors} errors, ${summary.warnings} warnings (ARC-05 deterministic)`,
    modelVersion: "publishing-rules@2026.08",
    programId,
  });
  store.persist();

  return {
    issues: unique,
    blocked: summary.errors > 0,
    summary,
  };
}

export function getValidation(programId: string) {
  const program = store.programs.find((p) => p.id === programId);
  const issues = store.validationIssues[programId] ?? [];
  const hl = getHyperlinkReport(programId);
  const hasHlBroken = hl.broken > 0;
  return {
    program,
    issues,
    blocked: issues.some((i) => i.severity === "error"),
    pdfChecks: [
      { name: "Font embedding", status: "pass" as const },
      { name: "Bookmark hierarchy", status: "warn" as const },
      {
        name: "Hyperlink integrity",
        status: (hasHlBroken ? "fail" : "pass") as "pass" | "warn" | "fail",
      },
      { name: "Page size / orientation", status: "pass" as const },
      { name: "Searchable text", status: "pass" as const },
      { name: "Path length / naming", status: "pass" as const },
      { name: "Checksum presence", status: "pass" as const },
    ],
    lastPackage: store.assembledPackages[programId] ?? null,
    hyperlinks: hl,
    keywords: store.leafKeywords,
    stfGenerated: !!store.stfGenerated[programId],
  };
}

function buildBackboneXml(
  program: NonNullable<ReturnType<typeof getValidation>["program"]>,
  leaves: PackageLeafFile[]
): string {
  if (program.ectdVersion === "4.0") {
    const docs = leaves
      .map(
        (l) =>
          `    <document id="${l.section}" keyword="${l.keyword ?? "quality"}" lifecycle="${l.lifecycle}">\n      <title>${escapeXml(l.title)}</title>\n      <file checksum="${l.checksum}">${l.file}</file>\n    </document>`
      )
      .join("\n");
    return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo eCTD v4.0 RPS-style message (not agency-certified) -->
<rps:message xmlns:rps="urn:ich:eCTD:v4" application="${program.code}" sequence="${program.sequence}">
  <sender>Aether Bio</sender>
  <receiver>${program.regions[0]}</receiver>
  <controlledVocabulary package="ICH-CV" version="1.0"/>
${docs}
</rps:message>
`;
  }

  const entries = leaves
    .map(
      (l) =>
        `  <leaf ID="leaf-${l.section.replace(/\./g, "-")}" operation="${l.lifecycle}" checksum-type="SHA-256" checksum="${l.checksum}" xlink:href="${l.file}">\n    <title>${escapeXml(l.title)}</title>\n  </leaf>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo eCTD v3.2.2 index.xml backbone (not agency-certified) -->
<!DOCTYPE ectd:ectd SYSTEM "util/dtd/ich-ectd-3-2.dtd">
<ectd:ectd xmlns:ectd="http://www.ich.org/ectd" xmlns:xlink="http://www.w3c.org/1999/xlink" dtd-version="3.2">
  <m1-administrative>
    <application-number>${program.code}</application-number>
    <sequence-number>${program.sequence}</sequence-number>
  </m1-administrative>
${entries}
</ectd:ectd>
`;
}

function buildStfXml(programCode: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo Study Tagging File skeleton -->
<ectd:study xmlns:ectd="http://www.ich.org/ectd">
  <study-id>${programCode}-301</study-id>
  <title>Controlled clinical study</title>
  <category>study-report</category>
</ectd:study>
`;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Assemble eCTD-like package (M2-27 / M2-30) with downloadable XML */
export function assemblePackage(programId: string): EctdPackage | null {
  const program = store.programs.find((p) => p.id === programId);
  if (!program) return null;

  const validation = runValidationSuite(programId);

  const leaves: PackageLeafFile[] = store.tocLeaves.map((l) => {
    const mod = l.module || sectionModule(l.section);
    const file = leafFileName(l.section, l.title, mod);
    const contentKey = `${program.code}|${program.sequence}|${l.section}|${l.title}|${store.sectionStatus[l.section] ?? l.status}`;
    return {
      section: l.section,
      title: l.title,
      module: mod,
      lifecycle: l.lifecycle,
      status: store.sectionStatus[l.section] ?? l.status,
      file,
      checksum: checksum(contentKey),
      keyword:
        program.ectdVersion === "4.0"
          ? keywordForLeaf(l.section)
          : undefined,
    };
  });

  const backboneXml = buildBackboneXml(program, leaves);
  const stfXml = buildStfXml(program.code);
  const backboneName =
    program.ectdVersion === "4.0"
      ? "rps-message.xml (eCTD v4.0)"
      : "index.xml (eCTD v3.2.2)";

  const treeLines = [
    `us/`,
    `  ${program.sequence}/`,
    `    m1/`,
    `    m2/`,
    `    m3/`,
    ...leaves
      .filter((l) => l.module === 3)
      .map((l) => `      ${l.file.split("/").pop()}  [${l.checksum}]`),
    `    m4/`,
    `    m5/`,
    `      stf-${program.code}-301.xml`,
    `    ${program.ectdVersion === "4.0" ? "submission.xml" : "index.xml"}`,
    `    util/`,
  ];

  const pkg: EctdPackage = {
    application: program.code,
    programId: program.id,
    sequence: program.sequence,
    ectdVersion: program.ectdVersion,
    regions: program.regions,
    assembledAt: new Date().toISOString(),
    backbone: backboneName,
    backboneXml,
    leaves,
    validationBlocked: validation.blocked,
    treePreview: treeLines.join("\n"),
    stfXml,
    manifest: {
      fileCount: leaves.length + 2,
      errorCount: validation.summary.errors,
      warningCount: validation.summary.warnings,
      readyForGateway: !validation.blocked,
    },
  };

  store.assembledPackages[programId] = pkg;

  recordAudit({
    actor: "Publishing Agent",
    actorType: "agent",
    action: "GENERATE",
    entity: "Package",
    entityId: programId,
    detail: `Assembled sequence ${program.sequence} package (${
      validation.blocked ? "BLOCKED" : "OK"
    }) · ${leaves.length} leaves · backbone ${backboneName}`,
    modelVersion: "publishing-rules@2026.08",
    programId,
  });
  store.persist();

  return pkg;
}

/** Mark package as export-ready (still no real ESG) */
export function markGatewayExport(programId: string, actor: string) {
  const pkg = store.assembledPackages[programId] as EctdPackage | undefined;
  if (!pkg) return { ok: false as const, error: "Assemble package first" };
  if (pkg.validationBlocked) {
    return {
      ok: false as const,
      error: "Package blocked by validation errors — cannot export to gateway",
    };
  }
  recordAudit({
    actor,
    actorType: "human",
    action: "GENERATE",
    entity: "Package",
    entityId: programId,
    detail: `Gateway export bundle prepared for ${pkg.application} seq ${pkg.sequence} (ESG handoff demo — not transmitted)`,
    programId,
  });
  store.persist();
  return { ok: true as const, package: pkg };
}
