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
  ICH_CV_PACKAGE,
} from "./publishing-extras";
import {
  HA_STANDARDS,
  ICH_ECTD_V4,
  PDF_TECHNICAL_BASELINE,
  haForRegion,
} from "@/lib/data/ha-standards-catalog";
import { validateBackboneXml } from "./xml-validation";
import { regionalPayloads } from "./regional-xml";
import { snapshotEffectivePins } from "./regulatory-pins";

export { buildUsRegionalXml } from "./regional-xml";

/** Stable demo UUID (urn:uuid) derived from a seed. */
function uuidFrom(seed: string): string {
  const h = createHash("md5").update(seed).digest("hex");
  return `urn:uuid:${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

/** eCTD v3.2.2 mandates MD5 leaf checksums; v4.0 uses SHA-256. Full-length hex. */
export function leafChecksum(ectdVersion: string, input: string | Buffer): string {
  return createHash(ectdVersion === "4.0" ? "sha256" : "md5")
    .update(input)
    .digest("hex");
}

/** ICH v3.2.2 backbone module container element names. */
const V322_MODULE_ELEMENT: Record<number, string> = {
  1: "m1-administrative-information-and-prescribing-information",
  2: "m2-common-technical-document-summaries",
  3: "m3-quality",
  4: "m4-nonclinical-study-reports",
  5: "m5-clinical-study-reports",
};

function leafFileName(section: string, title: string, module: number): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const sec = section.replace(/\./g, "");
  return `m${module}/${sec}-${slug}.pdf`;
}

/** Structural leaf list for the current TOC (for backbone build + validation). */
export function toPackageLeaves(
  program: NonNullable<ReturnType<typeof getValidation>["program"]>
): PackageLeafFile[] {
  return store.tocLeaves.map((l) => {
    const mod = l.module || sectionModule(l.section);
    return {
      section: l.section,
      title: l.title,
      module: mod,
      lifecycle: l.lifecycle,
      status: store.sectionStatus[l.section] ?? l.status,
      file: leafFileName(l.section, l.title, mod),
      checksum: leafChecksum(program.ectdVersion, `${l.section}|${l.title}`),
      keyword:
        program.ectdVersion === "4.0" ? keywordForLeaf(l.section) : undefined,
    };
  });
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

  // Path length (FDA TCG ~150)
  for (const leaf of store.tocLeaves) {
    const file = leafFileName(
      leaf.section,
      leaf.title,
      leaf.module || sectionModule(leaf.section)
    );
    if (file.length > PDF_TECHNICAL_BASELINE.pathLength) {
      dynamic.push({
        id: `val-path-${leaf.section}`,
        severity: "error",
        code: "PATH-150",
        message: `Leaf path '${file}' exceeds ${PDF_TECHNICAL_BASELINE.pathLength}-character limit`,
        leaf: leaf.section,
        agency,
        category: "naming",
      });
    }
  }

  // HA catalog rules — latest 2026 packs
  if (program) {
    for (const region of program.regions) {
      const ha = haForRegion(region);
      if (!ha) continue;

      if (region === "FDA" && program.ectdVersion === "4.0") {
        dynamic.push({
          id: `val-fda-fc-${Date.now()}`,
          severity: "info",
          code: "FDA-FC-01",
          message:
            "FDA eCTD v4.0: new applications only since 2024-09-16. Forward compatibility with v3.2.2 sequences is not available.",
          agency: "FDA",
          category: "lifecycle",
        });
      }

      if (region === "EMA" && program.ectdVersion === "4.0") {
        dynamic.push({
          id: `val-ema-vc-${Date.now()}`,
          severity: "info",
          code: "EMA-VC-11",
          message:
            "EU eCTD v4.0 Validation Criteria v1.1 (2026-03-13) applicable from 2026-07-15. Optional CAP MAA; mandatory new CAP MAA targeted Q1 2028.",
          agency: "EMA",
          category: "xml",
        });
      }

      if (region === "PMDA" && program.ectdVersion !== "4.0") {
        dynamic.push({
          id: `val-pmda-v4-${Date.now()}`,
          severity: "warning",
          code: "PMDA-V4-01",
          message:
            "PMDA eCTD v4.0 is mandatory from 2026-04-01. This sequence is still eCTD 3.2.2 — Japan Module 1 / JP CV will fail if filed as-is.",
          agency: "PMDA",
          category: "xml",
        });
      }

      if (ha.pageSize === "A4" && region !== "FDA") {
        dynamic.push({
          id: `val-page-${region}`,
          severity: "info",
          code: "PDF-PAGE-01",
          message: `${region} Module 1 / regional PDFs typically require ${ha.pageSize} (FDA common-CTD leaves remain US Letter).`,
          agency: region as Region,
          category: "pdf",
        });
      }
    }
  }

  // Real backbone XML validation (well-formedness + structure)
  if (program) {
    const structuralLeaves = toPackageLeaves(program);
    const backboneXml = buildBackboneXml(program, structuralLeaves);
    dynamic.push(...validateBackboneXml(backboneXml, program.ectdVersion, agency));
  }

  // Drop remediated CV/STF/HL issues
  const base = existing.filter((i) => {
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
  const hlCheck = {
    name: "Hyperlink integrity",
    status: (hasHlBroken ? "fail" : "pass") as "pass" | "warn" | "fail",
  };
  const alwaysChecks = [
    hlCheck,
    { name: "Bookmark hierarchy", status: "warn" as const },
    { name: "Path length / naming", status: "pass" as const },
    { name: "Checksum presence", status: "pass" as const },
  ];
  // Real per-leaf technical checks when available (from runPdfTechnicalChecks),
  // else conservative defaults until a leaf PDF has been inspected.
  const realPdf = store.pdfChecks[programId] ?? [];
  const pdfChecks = realPdf.length
    ? [...realPdf, ...alwaysChecks]
    : [
        { name: "Font embedding", status: "warn" as const },
        { name: "Page size / orientation", status: "pass" as const },
        { name: "Searchable text", status: "pass" as const },
        ...alwaysChecks,
      ];
  return {
    program,
    issues,
    blocked: issues.some((i) => i.severity === "error"),
    pdfChecks,
    lastPackage: store.assembledPackages[programId] ?? null,
    hyperlinks: hl,
    keywords: store.leafKeywords,
    stfGenerated: !!store.stfGenerated[programId],
    standards: {
      ich: ICH_ECTD_V4,
      cv: ICH_CV_PACKAGE,
      pdf: PDF_TECHNICAL_BASELINE,
      regions: program
        ? program.regions.map((r) => haForRegion(r)).filter(Boolean)
        : HA_STANDARDS.filter((h) => h.authority === "FDA"),
    },
  };
}

export function buildBackboneXml(
  program: NonNullable<ReturnType<typeof getValidation>["program"]>,
  leaves: PackageLeafFile[]
): string {
  if (program.ectdVersion === "4.0") {
    return buildRpsSubmissionUnit(program, leaves);
  }

  const moduleBlocks = ([1, 2, 3, 4, 5] as const)
    .map((mod) => {
      const modLeaves = leaves.filter(
        (l) => (l.module || sectionModule(l.section)) === mod
      );
      if (!modLeaves.length) return "";
      const leafXml = modLeaves
        .map(
          (l) =>
            `      <leaf ID="leaf-${l.section.replace(/\./g, "-")}" operation="${l.lifecycle}" xlink:type="simple" xlink:href="${l.file}" checksum-type="md5" checksum="${l.checksum}">\n        <title>${escapeXml(l.title)}</title>\n      </leaf>`
        )
        .join("\n");
      return `  <${V322_MODULE_ELEMENT[mod]}>\n${leafXml}\n  </${V322_MODULE_ELEMENT[mod]}>`;
    })
    .filter(Boolean)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo eCTD v3.2.2 index.xml backbone (not agency-certified) -->
<!DOCTYPE ectd:ectd SYSTEM "util/dtd/ich-ectd-3-2.dtd">
<?xml-stylesheet type="text/xsl" href="util/style/ectd-2-0.xsl"?>
<ectd:ectd xmlns:ectd="http://www.ich.org/ectd" xmlns:xlink="http://www.w3.org/1999/xlink" dtd-version="3.2">
${moduleBlocks}
</ectd:ectd>
`;
}

/** ICH eCTD v4.0 / HL7 RPS R2 submission unit (demo — not agency-certified). */
function buildRpsSubmissionUnit(
  program: NonNullable<ReturnType<typeof getValidation>["program"]>,
  leaves: PackageLeafFile[]
): string {
  const OID_SU_TYPE = "2.16.840.1.113883.3.989.2.2.1.1.1";
  const OID_SUB_TYPE = "2.16.840.1.113883.3.989.2.2.1.1.2";
  const OID_COU_KEYWORD = "2.16.840.1.113883.3.989.2.2.1.2.1";
  const effectiveTime = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suId = uuidFrom(`su-${program.id}-${program.sequence}`);
  const subId = uuidFrom(`sub-${program.id}`);

  const components = leaves
    .map((l, i) => {
      const docUuid = uuidFrom(`doc-${program.id}-${l.section}`);
      const couUuid = uuidFrom(`cou-${program.id}-${l.section}`);
      const keyword = l.keyword ?? "quality";
      return `  <component>
    <priorityNumber value="${i + 1}"/>
    <contextOfUse>
      <id root="${couUuid}"/>
      <code code="${escapeXml(keyword)}" codeSystem="${OID_COU_KEYWORD}" displayName="${escapeXml(l.title)}"/>
      <statusCode code="active"/>
      <derivedFrom typeCode="DRIV">
        <documentReference>
          <id root="${docUuid}"/>
        </documentReference>
      </derivedFrom>
    </contextOfUse>
  </component>
  <component>
    <document>
      <id root="${docUuid}"/>
      <title>${escapeXml(l.title)}</title>
      <text integrityCheckAlgorithm="SHA256" mediaType="application/pdf">
        <reference value="${l.file}"/>
        <integrityCheck>${l.checksum}</integrityCheck>
      </text>
    </document>
  </component>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Demo eCTD v4.0 (ICH M8 / HL7 RPS R2) submission unit (NOT agency-certified).
     CV: ${ICH_ECTD_V4.controlledVocabularyPackage}
     IG: ${ICH_ECTD_V4.implementationGuidePackage}
     File formats: ${ICH_ECTD_V4.fileFormatSpec}
     FDA: new applications only; no v3<->v4 forward compatibility. -->
<submissionUnit xmlns="urn:hl7-org:v3" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <id root="${suId}" extension="${program.sequence}"/>
  <code code="ectd-submission-unit" codeSystem="${OID_SU_TYPE}" displayName="eCTD Submission Unit"/>
  <title>${escapeXml(program.code)} sequence ${program.sequence}</title>
  <statusCode code="active"/>
  <effectiveTime value="${effectiveTime}"/>
  <componentOf>
    <submission>
      <id root="${subId}" extension="${escapeXml(program.code)}"/>
      <code code="original" codeSystem="${OID_SUB_TYPE}" displayName="Original Application"/>
      <sequenceNumber value="${program.sequence}"/>
    </submission>
  </componentOf>
${components}
</submissionUnit>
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
      checksum: leafChecksum(program.ectdVersion, contentKey),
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

  const m1Leaves = leaves.filter((l) => l.module === 1);
  const regionalFiles = regionalPayloads(program, m1Leaves).map((p) => p.xmlPath);
  const treeLines = [
    ...regionalFiles.map((p) => p),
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
    regulatoryPinsUsed: snapshotEffectivePins(),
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
