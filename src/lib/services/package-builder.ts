/**
 * eCTD package builder:
 * - Multi-leaf dossier TOC PDF
 * - Inter-leaf hyperlink index wired into leaf PDFs + package util/
 * - ZIP with real PDF leaves + backbone XML (M2-27 / M2-30 / GAP-02)
 */
import JSZip from "jszip";
import {
  PDFDocument as PDFLibDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { createHash } from "crypto";
import { store } from "@/lib/store/memory-store";
import type {
  EctdPackage,
  HyperlinkEdge,
  PackageLeafFile,
  Program,
} from "@/lib/types";
import { sectionModule, sectionTitle } from "@/lib/section-meta";
import { getHyperlinkReport, keywordForLeaf } from "./publishing-extras";
import { exportSectionPdf } from "./export-document";
import { recordAudit } from "./audit";
import { assemblePackage, buildBackboneXml } from "./validation";
import { regionalPayloads } from "./regional-xml";
import { runSchemaValidation } from "./schema-validation";
import { runPdfTechnicalChecks } from "./pdf-validation";
import { pageGeometryForProgram } from "@/lib/data/ha-standards-catalog";
import {
  ICH_ECTD_3_2_DTD,
  ECTD_2_0_XSL,
  UTIL_README,
} from "@/lib/data/ectd-util-assets";

/** eCTD v3.2.2 mandates MD5 file checksums; v4.0 uses SHA-256. Full-length hex. */
function fileChecksum(ectdVersion: string, buf: Buffer): string {
  return createHash(ectdVersion === "4.0" ? "sha256" : "md5")
    .update(buf)
    .digest("hex");
}

function leafRelativePath(section: string, title: string): string {
  const mod = sectionModule(section);
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const sec = section.replace(/\./g, "");
  return `m${mod}/${sec}-${slug}.pdf`;
}

/**
 * EMA-AI-2 / FDA-AI-1 transparency — machine-readable disclosure of AI assistance
 * per section: which model/CoU produced content and its credibility state at generate time.
 */
function buildAiDisclosure(program: Program) {
  const events = store.generationEvents.filter((e) => e.programId === program.id);
  const bySection = new Map<string, (typeof events)[number]>();
  for (const e of events) {
    const prior = bySection.get(e.sectionId);
    if (!prior || e.timestamp > prior.timestamp) bySection.set(e.sectionId, e);
  }
  const couName = (couId: string) =>
    store.couRegistry.find((c) => c.id === couId)?.displayName ?? couId;
  return {
    application: program.code,
    programId: program.id,
    sequence: program.sequence,
    generatedAt: new Date().toISOString(),
    statement:
      "Sections below were drafted with AI assistance under a defined Context of Use; " +
      "all content is subject to human review and signatory e-signature before final (M2-25/CC-07).",
    framework: "FDA-2024-D-4689 (draft) · EMA/CHMP/CVMP/83833/2023",
    aiAssistedSections: [...bySection.values()].map((e) => ({
      section: e.sectionId,
      modelId: e.modelId,
      modelVersion: e.modelVersion,
      contextOfUse: couName(e.couId),
      riskClass: e.riskClass,
      credibility: e.credibilitySnapshot,
      criticPassed: e.criticPassed,
      humanApprovalRequired: true,
      finalStatus: store.sectionStatus[e.sectionId] ?? "drafting",
    })),
  };
}


function relativeLink(fromSection: string, toSection: string, anchor?: string): string {
  const fromMod = sectionModule(fromSection);
  const toTitle = sectionTitle(toSection);
  const toPath = leafRelativePath(toSection, toTitle);
  // same module: file only; cross-module: ../mX/...
  const toMod = sectionModule(toSection);
  let href =
    fromMod === toMod
      ? toPath.split("/").pop()!
      : `../${toPath}`;
  if (anchor) href += `#${anchor}`;
  return href;
}

/** Resolve all hyperlinks; mark ok when target leaf exists in TOC */
export function wireHyperlinks(programId: string): {
  edges: HyperlinkEdge[];
  repaired: number;
} {
  const report = getHyperlinkReport(programId);
  const toc = new Set(store.tocLeaves.map((l) => l.section));
  let repaired = 0;
  const edges = report.edges.map((e) => {
    if (!toc.has(e.toSection)) {
      return {
        ...e,
        status: "broken" as const,
        message: `Target leaf ${e.toSection} missing from content plan`,
        relativeHref: undefined,
      };
    }
    const href = relativeLink(e.fromSection, e.toSection, e.anchor);
    if (e.status === "broken" || e.status === "unverified") {
      repaired += 1;
      return {
        ...e,
        status: "ok" as const,
        message: `Wired relative href ${href}`,
        relativeHref: href,
      };
    }
    return { ...e, relativeHref: href, message: e.message || "Link verified" };
  });
  store.hyperlinks[programId] = edges;
  store.persist();
  return { edges, repaired };
}

type DrawCtx = {
  pdf: PDFLibDocument;
  page: PDFPage;
  font: PDFFont;
  fontBold: PDFFont;
  y: number;
  left: number;
  width: number;
  bottom: number;
  pageWidth: number;
  pageHeight: number;
  headerY: number;
};

function newPage(ctx: DrawCtx, header: string) {
  ctx.page = ctx.pdf.addPage([ctx.pageWidth, ctx.pageHeight]);
  ctx.y = ctx.pageHeight - 72;
  ctx.page.drawText(pdfSafe(header).slice(0, 110), {
    x: ctx.left,
    y: ctx.headerY,
    size: 8,
    font: ctx.font,
    color: rgb(0.36, 0.42, 0.52),
    maxWidth: ctx.width,
  });
}

function ensure(ctx: DrawCtx, need: number, header: string) {
  if (ctx.y - need < ctx.bottom) newPage(ctx, header);
}

/** pdf-lib StandardFonts use WinAnsi — strip unsupported glyphs */
function pdfSafe(text: string): string {
  return text
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u2022\u00B7]/g, "-")
    .replace(/[\u2190-\u2193]/g, "->")
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, "?");
}

function wrap(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const words = pdfSafe(text).replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(t, size) > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function para(
  ctx: DrawCtx,
  text: string,
  opts: {
    size?: number;
    bold?: boolean;
    color?: ReturnType<typeof rgb>;
    header: string;
  }
) {
  const size = opts.size ?? 10;
  const font = opts.bold ? ctx.fontBold : ctx.font;
  const color = opts.color ?? rgb(0.07, 0.13, 0.23);
  for (const ln of wrap(text, font, size, ctx.width)) {
    ensure(ctx, size + 4, opts.header);
    ctx.page.drawText(ln, {
      x: ctx.left,
      y: ctx.y,
      size,
      font,
      color,
      maxWidth: ctx.width,
    });
    ctx.y -= size + 3;
  }
  ctx.y -= 3;
}

/**
 * Multi-leaf dossier TOC PDF - portfolio view of all CTD leaves,
 * hyperlink matrix, readiness, and package paths.
 */
export async function exportDossierTocPdf(programId: string): Promise<{
  buffer: Buffer;
  filename: string;
  program: Program;
}> {
  const program = store.programs.find((p) => p.id === programId);
  if (!program) throw new Error("Program not found");

  const { edges } = wireHyperlinks(programId);
  const header = `${program.code} · Seq ${program.sequence} · Comprehensive TOC`;

  const pdf = await PDFLibDocument.create();
  pdf.setTitle(`${program.code} Comprehensive Table of Contents`);
  pdf.setAuthor(program.code);
  pdf.setSubject("ICH CTD comprehensive TOC + hyperlink matrix");
  pdf.setCreator("Aether eCTD Platform");

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const geom = pageGeometryForProgram(program);

  const ctx: DrawCtx = {
    pdf,
    page: pdf.addPage([geom.width, geom.height]),
    font,
    fontBold,
    y: geom.height - 72,
    left: 72,
    width: geom.width - 144,
    bottom: 72,
    pageWidth: geom.width,
    pageHeight: geom.height,
    headerY: geom.height - 32,
  };
  ctx.page.drawText(header.slice(0, 110), {
    x: 72,
    y: ctx.headerY,
    size: 8,
    font,
    color: rgb(0.36, 0.42, 0.52),
  });

  para(ctx, `${program.code} - Comprehensive Table of Contents`, {
    size: 14,
    bold: true,
    header,
  });
  para(
    ctx,
    `${program.name} · ${program.pathway} · eCTD ${program.ectdVersion} · Regions: ${program.regions.join(", ")}`,
    { size: 9, header }
  );
  para(
    ctx,
    "Mirrors ICH Comprehensive TOC hierarchy with per-leaf status, lifecycle, package path, and cross-leaf hyperlinks (FDA Technical Conformance / M2-02).",
    { size: 9, color: rgb(0.36, 0.42, 0.52), header }
  );

  para(ctx, "1. Module / leaf inventory", { size: 12, bold: true, header });

  for (const mod of [1, 2, 3, 4, 5] as const) {
    const leaves = store.tocLeaves.filter((l) => l.module === mod);
    if (!leaves.length) continue;
    para(ctx, `Module ${mod}`, { size: 11, bold: true, header });
    for (const leaf of leaves) {
      const status = store.sectionStatus[leaf.section] ?? leaf.status;
      const path = leafRelativePath(leaf.section, leaf.title);
      const hasDraft = (store.draftBlocks[leaf.section]?.length ?? 0) > 0;
      para(
        ctx,
        `${leaf.section}  ${leaf.title}  ·  ${status}  ·  ${leaf.lifecycle}  ·  ${path}${
          hasDraft ? "  ·  content:yes" : "  ·  content:empty"
        }`,
        { size: 8, header }
      );
    }
  }

  para(ctx, "2. Inter-leaf hyperlink matrix", { size: 12, bold: true, header });
  para(
    ctx,
    "Relative paths are package-relative (same as eCTD folder layout). Broken links must be repaired before gateway submit (FDA validation medium severity).",
    { size: 8, color: rgb(0.36, 0.42, 0.52), header }
  );
  for (const e of edges) {
    const href =
      e.relativeHref ?? relativeLink(e.fromSection, e.toSection, e.anchor);
    para(
      ctx,
      `${e.fromSection}  ->  ${e.toSection}#${e.anchor}  [${e.status}]  ${href}`,
      {
        size: 8,
        color:
          e.status === "broken"
            ? rgb(0.71, 0.3, 0.24)
            : e.status === "ok"
              ? rgb(0.18, 0.48, 0.43)
              : rgb(0.79, 0.53, 0.16),
        header,
      }
    );
    if (e.message) {
      para(ctx, `   ${e.message}`, { size: 7, header });
    }
  }

  para(ctx, "3. Package folder preview", { size: 12, bold: true, header });
  const preview = [
    `${program.code}/`,
    `  ${program.sequence}/`,
    `    index.xml | submission.xml`,
    `    util/dossier-toc.pdf`,
    `    util/hyperlinks.json`,
    `    m1/ ... m5/  (PDF leaves)`,
  ];
  for (const line of preview) {
    para(ctx, line, { size: 8, header });
  }

  para(ctx, "4. Compliance notes", { size: 12, bold: true, header });
  for (const n of [
    "This TOC is a working/dossier-control PDF - not a substitute for leaf PDFs in m1-m5.",
    `Each content leaf should be exported as PDF with ${pageGeometryForProgram(program).name}, searchable text, no security.`,
    "Inter-leaf hyperlinks must resolve after ZIP assembly; re-run validation (M2-28/M2-29).",
    "DRAFT leaves remain non-submission until human e-sign (CC-07).",
  ]) {
    para(ctx, `- ${n}`, { size: 9, header });
  }

  const pages = pdf.getPages();
  pages.forEach((page, i) => {
    page.drawText(
      `util/dossier-toc.pdf  ·  Page ${i + 1} of ${pages.length}`,
      {
        x: 72,
        y: 40,
        size: 8,
        font,
        color: rgb(0.36, 0.42, 0.52),
      }
    );
  });

  const buffer = Buffer.from(await pdf.save());
  recordAudit({
    actor: "Export Service",
    actorType: "system",
    action: "GENERATE",
    entity: "Package",
    entityId: programId,
    detail: `Dossier TOC PDF generated · ${store.tocLeaves.length} leaves · ${edges.length} hyperlinks`,
    programId,
  });

  return {
    buffer,
    filename: `${program.code}-seq${program.sequence}-dossier-toc.pdf`,
    program,
  };
}

/**
 * Build a downloadable eCTD-style ZIP with:
 * - backbone XML
 * - STF (if applicable)
 * - PDF for every leaf that has draft content (placeholder stub PDF if empty)
 * - util/dossier-toc.pdf
 * - util/hyperlinks.json (wired relative hrefs)
 * - util/manifest.json
 */
export async function buildEctdZip(programId: string): Promise<{
  buffer: Buffer;
  filename: string;
  package: EctdPackage;
  leafCount: number;
  pdfCount: number;
}> {
  const program = store.programs.find((p) => p.id === programId);
  if (!program) throw new Error("Program not found");

  // Wire hyperlinks first
  const { edges } = wireHyperlinks(programId);

  // Assemble metadata package
  const pkg = assemblePackage(programId);
  if (!pkg) throw new Error("Assemble failed");
  // Schema-validate the backbone (libxml2/WASM) before packaging.
  await runSchemaValidation(programId);
  // Real per-leaf PDF technical checks.
  await runPdfTechnicalChecks(programId);

  const zip = new JSZip();
  const root = `${program.code}/seq${program.sequence}`;

  // Backbone
  const backboneFile =
    program.ectdVersion === "4.0" ? "submission.xml" : "index.xml";
  zip.file(`${root}/${backboneFile}`, pkg.backboneXml);

  if (pkg.stfXml) {
    zip.file(`${root}/m5/stf-${program.code}-301.xml`, pkg.stfXml);
  }

  // Dossier TOC
  const toc = await exportDossierTocPdf(programId);
  zip.file(`${root}/util/dossier-toc.pdf`, toc.buffer);

  // Hyperlink index with relative paths
  const hlPayload = {
    programId,
    application: program.code,
    sequence: program.sequence,
    generatedAt: new Date().toISOString(),
    edges: edges.map((e) => ({
      ...e,
      relativeHref:
        e.relativeHref ?? relativeLink(e.fromSection, e.toSection, e.anchor),
      fromFile: leafRelativePath(e.fromSection, sectionTitle(e.fromSection)),
      toFile: leafRelativePath(e.toSection, sectionTitle(e.toSection)),
    })),
  };
  zip.file(
    `${root}/util/hyperlinks.json`,
    JSON.stringify(hlPayload, null, 2)
  );

  // Generate leaf PDFs
  let pdfCount = 0;
  const leafChecksums: { section: string; file: string; checksum: string; hasContent: boolean }[] = [];

  for (const leaf of store.tocLeaves) {
    const path = leafRelativePath(leaf.section, leaf.title);
    const hasContent = (store.draftBlocks[leaf.section]?.length ?? 0) > 0;
    let pdfBuf: Buffer;
    if (hasContent) {
      try {
        const exported = await exportSectionPdf(leaf.section, programId);
        pdfBuf = exported.buffer;
        // Append cross-ref page with wired links
        pdfBuf = await appendCrossRefPage(pdfBuf, leaf.section, edges, program);
      } catch {
        pdfBuf = await makeStubLeafPdf(program, leaf.section, leaf.title, "export-error");
      }
      pdfCount += 1;
    } else {
      pdfBuf = await makeStubLeafPdf(program, leaf.section, leaf.title, "empty");
    }
    zip.file(`${root}/${path}`, pdfBuf);
    leafChecksums.push({
      section: leaf.section,
      file: path,
      checksum: fileChecksum(program.ectdVersion, pdfBuf),
      hasContent,
    });
  }

  // Rebuild backbone from REAL leaf-file checksums so index.xml matches the
  // packaged PDFs (eCTD conformance: leaf checksum == hash of referenced file).
  const backboneLeaves: PackageLeafFile[] = store.tocLeaves.map((l) => {
    const mod = l.module || sectionModule(l.section);
    const c = leafChecksums.find((x) => x.section === l.section);
    return {
      section: l.section,
      title: l.title,
      module: mod,
      lifecycle: l.lifecycle,
      status: store.sectionStatus[l.section] ?? l.status,
      file: c?.file ?? leafRelativePath(l.section, l.title),
      checksum: c?.checksum ?? "",
      keyword:
        program.ectdVersion === "4.0" ? keywordForLeaf(l.section) : undefined,
    };
  });
  const realBackboneXml = buildBackboneXml(program, backboneLeaves);
  zip.file(`${root}/${backboneFile}`, realBackboneXml);
  if (program.ectdVersion !== "4.0") {
    const indexMd5 = createHash("md5").update(realBackboneXml).digest("hex");
    zip.file(`${root}/index-md5.txt`, `${indexMd5}\n`);
    // Ship the DTD + stylesheet the index.xml references so they resolve.
    zip.file(`${root}/util/dtd/ich-ectd-3-2.dtd`, ICH_ECTD_3_2_DTD);
    zip.file(`${root}/util/style/ectd-2-0.xsl`, ECTD_2_0_XSL);
  }
  zip.file(`${root}/util/readme-util.txt`, UTIL_README);

  const m1Leaves = backboneLeaves.filter((l) => l.module === 1);
  const regionals = regionalPayloads(program, m1Leaves);
  for (const r of regionals) {
    zip.file(`${root}/${r.xmlPath}`, r.xml);
    if (r.dtd && r.dtdPath) {
      zip.file(`${root}/${r.dtdPath}`, r.dtd);
    }
  }

  // Verify every path referenced by the backbone resolves inside the package.
  const zipPaths = new Set(Object.keys(zip.files));
  const referenced = backboneLeaves.map((l) => `${root}/${l.file}`);
  if (program.ectdVersion !== "4.0") {
    referenced.push(
      `${root}/util/dtd/ich-ectd-3-2.dtd`,
      `${root}/util/style/ectd-2-0.xsl`
    );
  }
  for (const r of regionals) {
    if (r.dtdPath) referenced.push(`${root}/${r.dtdPath}`);
  }
  const unresolved = referenced.filter((p) => !zipPaths.has(p));

  // Manifest
  const manifest = {
    application: program.code,
    programId: program.id,
    sequence: program.sequence,
    ectdVersion: program.ectdVersion,
    assembledAt: new Date().toISOString(),
    backbone: backboneFile,
    validationBlocked: pkg.validationBlocked,
    leaves: leafChecksums,
    hyperlinks: {
      total: edges.length,
      ok: edges.filter((e) => e.status === "ok").length,
      broken: edges.filter((e) => e.status === "broken").length,
    },
    referencesResolved: unresolved.length === 0,
    unresolvedReferences: unresolved.map((p) => p.slice(root.length + 1)),
    notes: [
      "Demo package - not agency-certified.",
      `PDF leaves use ${pageGeometryForProgram(program).name} + standard fonts.`,
      "Inter-leaf hrefs listed in util/hyperlinks.json; PDF cross-ref pages list relative paths.",
      "Replace stub/empty leaves before real gateway submit.",
    ],
  };
  zip.file(`${root}/util/manifest.json`, JSON.stringify(manifest, null, 2));
  zip.file(
    `${root}/util/ai-disclosure.json`,
    JSON.stringify(buildAiDisclosure(program), null, 2)
  );
  zip.file(
    `${root}/util/readme.txt`,
    `Aether eCTD package (demo)
Application: ${program.code}
Sequence: ${program.sequence}
eCTD: ${program.ectdVersion}

Structure follows ICH modules m1-m5 with index/submission XML.
Open util/dossier-toc.pdf for comprehensive TOC + hyperlink matrix.
Open util/hyperlinks.json for machine-readable inter-leaf links.

Gateway submission requires full agency validation - this ZIP is a structural preview.
`
  );

  // Enrich package record
  const enhanced: EctdPackage = {
    ...pkg,
    leaves: pkg.leaves.map((l) => {
      const c = leafChecksums.find((x) => x.section === l.section);
      return c
        ? { ...l, checksum: c.checksum, file: c.file }
        : l;
    }),
    treePreview: [
      `${program.code}/`,
      `  seq${program.sequence}/`,
      `    ${backboneFile}`,
      ...regionals.map((r) => `    ${r.xmlPath}`),
      `    util/dossier-toc.pdf`,
      `    util/hyperlinks.json`,
      `    util/manifest.json`,
      ...leafChecksums.map(
        (l) =>
          `    ${l.file}  [${l.checksum}]${l.hasContent ? "" : " (stub)"}`
      ),
      pkg.stfXml ? `    m5/stf-${program.code}-301.xml` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    manifest: {
      ...pkg.manifest,
      fileCount: leafChecksums.length + 5,
      readyForGateway: !pkg.validationBlocked,
    },
    hyperlinkIndex: edges,
    dossierTocPath: "util/dossier-toc.pdf",
  };
  store.assembledPackages[programId] = enhanced;
  store.persist();

  const buffer = Buffer.from(
    await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" })
  );

  recordAudit({
    actor: "Publishing Agent",
    actorType: "agent",
    action: "GENERATE",
    entity: "Package",
    entityId: programId,
    detail: `eCTD ZIP built · ${pdfCount} content PDFs · ${leafChecksums.length} leaves · hyperlinks wired`,
    modelVersion: "package-builder@2026.08",
    programId,
  });

  return {
    buffer,
    filename: `${program.code}-seq${program.sequence}-ectd-package.zip`,
    package: enhanced,
    leafCount: leafChecksums.length,
    pdfCount,
  };
}

async function makeStubLeafPdf(
  program: Program,
  section: string,
  title: string,
  reason: "empty" | "export-error"
): Promise<Buffer> {
  const pdf = await PDFLibDocument.create();
  const geom = pageGeometryForProgram(program);
  const page = pdf.addPage([geom.width, geom.height]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawText(`${section}  ${title}`, {
    x: 72,
    y: geom.height - 72,
    size: 14,
    font: bold,
    color: rgb(0.07, 0.13, 0.23),
  });
  page.drawText(
    reason === "empty"
      ? "STUB LEAF - no draft content in data room. Generate draft before final packaging."
      : "STUB LEAF - export error; regenerate from Drafting workspace.",
    {
      x: 72,
      y: geom.height - 102,
      size: 10,
      font,
      color: rgb(0.71, 0.3, 0.24),
      maxWidth: geom.width - 144,
    }
  );
  page.drawText(
    `${program.code} · seq ${program.sequence} · ${leafRelativePath(section, title)}`,
    { x: 72, y: 40, size: 8, font, color: rgb(0.36, 0.42, 0.52) }
  );
  return Buffer.from(await pdf.save());
}

/** Append a cross-reference page listing outgoing/incoming package-relative links */
async function appendCrossRefPage(
  pdfBytes: Buffer,
  sectionId: string,
  edges: HyperlinkEdge[],
  program: Program
): Promise<Buffer> {
  const pdf = await PDFLibDocument.load(pdfBytes);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const geom = pageGeometryForProgram(program);
  const page = pdf.addPage([geom.width, geom.height]);
  let y = geom.height - 72;
  page.drawText("Cross-references (inter-leaf package links)", {
    x: 72,
    y,
    size: 12,
    font: bold,
    color: rgb(0.07, 0.13, 0.23),
  });
  y -= 20;
  page.drawText(
    "Relative paths for eCTD folder layout. Reviewers navigate via these after package extract.",
    { x: 72, y, size: 8, font, color: rgb(0.36, 0.42, 0.52), maxWidth: geom.width - 144 }
  );
  y -= 24;

  const outgoing = edges.filter((e) => e.fromSection === sectionId);
  const incoming = edges.filter((e) => e.toSection === sectionId);

  page.drawText("Outgoing links", {
    x: 72,
    y,
    size: 10,
    font: bold,
    color: rgb(0.07, 0.13, 0.23),
  });
  y -= 14;
  if (!outgoing.length) {
    page.drawText("(none registered)", {
      x: 72,
      y,
      size: 9,
      font,
      color: rgb(0.36, 0.42, 0.52),
    });
    y -= 14;
  }
  for (const e of outgoing) {
    const href =
      e.relativeHref ?? relativeLink(e.fromSection, e.toSection, e.anchor);
    const line = `-> ${e.toSection}  ${href}  [${e.status}]`;
    page.drawText(line.slice(0, 95), {
      x: 72,
      y,
      size: 8,
      font,
      color:
        e.status === "ok"
          ? rgb(0.18, 0.48, 0.43)
          : rgb(0.71, 0.3, 0.24),
    });
    y -= 12;
    if (y < 72) break;
  }

  y -= 10;
  page.drawText("Incoming links", {
    x: 72,
    y,
    size: 10,
    font: bold,
    color: rgb(0.07, 0.13, 0.23),
  });
  y -= 14;
  if (!incoming.length) {
    page.drawText("(none registered)", {
      x: 72,
      y,
      size: 9,
      font,
      color: rgb(0.36, 0.42, 0.52),
    });
    y -= 14;
  }
  for (const e of incoming) {
    const line = `<- ${e.fromSection}  anchor:${e.anchor}  [${e.status}]`;
    page.drawText(line.slice(0, 95), {
      x: 72,
      y,
      size: 8,
      font,
      color: rgb(0.07, 0.13, 0.23),
    });
    y -= 12;
    if (y < 72) break;
  }

  page.drawText(
    `${program.code} · ${sectionId} · cross-ref · ${leafRelativePath(sectionId, sectionTitle(sectionId))}`,
    { x: 72, y: 40, size: 8, font, color: rgb(0.36, 0.42, 0.52) }
  );

  return Buffer.from(await pdf.save());
}

// re-export helpers used by UI
export { leafRelativePath, relativeLink };
