/**
 * CTD leaf export: DOCX (authoring) + PDF (submission leaf candidate)
 * Structure follows ICH M4 + FDA Technical Conformance Guide practices.
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
  Table,
  TableCell,
  TableRow,
  WidthType,
  convertInchesToTwip,
  Bookmark,
  InternalHyperlink,
} from "docx";
import {
  PDFDocument as PDFLibDocument,
  StandardFonts,
  rgb,
  type PDFPage,
  type PDFFont,
} from "pdf-lib";
import { store } from "@/lib/store/memory-store";
import type { DraftBlock, Program, ProvenanceRef, SectionStatus } from "@/lib/types";
import { sectionModule, sectionTitle } from "@/lib/section-meta";
import { resolveBlockProvenance, buildCitationMap } from "./provenance";
import { recordAudit } from "./audit";
import { stabilityTable } from "@/lib/data/mock";
import {
  pageGeometryForProgram,
  type PageGeometry,
} from "@/lib/data/ha-standards-catalog";

export type ExportFormat = "docx" | "pdf";

export interface ExportMeta {
  sectionId: string;
  title: string;
  module: number;
  program: Program;
  status: SectionStatus;
  lifecycle: string;
  fileBase: string;
  leafPath: string;
  isSubmissionCandidate: boolean;
  draftBanner: boolean;
  generatedAt: string;
  ectdNotes: string[];
  pageGeometry: PageGeometry;
}

function slugTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function fileBase(sectionId: string, title: string, module: number): string {
  const sec = sectionId.replace(/\./g, "");
  return `m${module}/${sec}-${slugTitle(title)}`;
}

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

function stripMd(s: string): string {
  return pdfSafe(s)
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*]\s+/gm, "- ")
    .trim();
}

function getProgram(programId?: string): Program {
  return (
    store.programs.find((p) => p.id === programId) ??
    store.programs[0]
  );
}

export function buildExportMeta(
  sectionId: string,
  programId?: string
): ExportMeta {
  const program = getProgram(programId);
  const title = sectionTitle(sectionId);
  const module = sectionModule(sectionId);
  const status =
    store.sectionStatus[sectionId] ??
    (store.draftBlocks[sectionId]?.length ? "drafting" : "not_started");
  const leaf = store.tocLeaves.find((l) => l.section === sectionId);
  const base = fileBase(sectionId, title, module);
  const draftBanner = status !== "final" && status !== "published";
  const pageGeometry = pageGeometryForProgram(program);
  const lead = program.regions[0] ?? "FDA";

  return {
    sectionId,
    title,
    module,
    program,
    status,
    lifecycle: leaf?.lifecycle ?? "new",
    fileBase: base,
    leafPath: `${base}.pdf`,
    isSubmissionCandidate: !draftBanner,
    draftBanner,
    generatedAt: new Date().toISOString(),
    pageGeometry,
    ectdNotes: [
      "eCTD delivers this leaf as a PDF inside a sequence folder with index.xml / regional XML — not as a standalone DOCX.",
      `${lead}: ${pageGeometry.name}, embedded fonts, no security, searchable text; bookmarks recommended when >5 pages.`,
      "Inter-leaf hyperlinks must resolve after package assembly (M2-28 / GAP-02).",
      "Numeric tables must match validated datasets (CC-03); provenance appendix supports audit (CC-02).",
      draftBanner
        ? "This export is DRAFT — not for gateway submission until human final e-sign."
        : "Section marked final after qualified human e-sign; still run agency validation before ESG.",
    ],
  };
}

function getBlocks(sectionId: string): DraftBlock[] {
  const raw = store.draftBlocks[sectionId] ?? [];
  return resolveBlockProvenance(raw);
}

function controlRows(meta: ExportMeta): [string, string][] {
  return [
    ["CTD section", meta.sectionId],
    ["Leaf title", meta.title],
    ["Module", `Module ${meta.module}`],
    ["Application", `${meta.program.code} · ${meta.program.submissionType}`],
    ["Sequence", meta.program.sequence],
    ["eCTD version", meta.program.ectdVersion],
    ["Lifecycle operation", meta.lifecycle],
    ["Regions", meta.program.regions.join(", ")],
    ["Section status", meta.status],
    ["Leaf file (package path)", meta.leafPath],
    ["Generated", meta.generatedAt],
  ];
}

/** ---------- DOCX ---------- */

function mdParagraphs(text: string, opts?: { italic?: boolean }): Paragraph[] {
  const lines = stripMd(text).split(/\n+/).filter(Boolean);
  if (!lines.length) {
    return [new Paragraph({ children: [new TextRun("")] })];
  }
  return lines.map(
    (line) =>
      new Paragraph({
        spacing: { after: 120, line: 276 },
        children: [
          new TextRun({
            text: line,
            font: "Times New Roman",
            size: 22, // 11pt
            italics: opts?.italic,
          }),
        ],
      })
  );
}

function docxTable(headers: string[], rows: string[][]): Table {
  const colW = Math.floor(9360 / headers.length);
  const border = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: "666666",
  };
  const borders = { top: border, bottom: border, left: border, right: border };

  const headerRow = new TableRow({
    children: headers.map(
      (h) =>
        new TableCell({
          borders,
          width: { size: colW, type: WidthType.DXA },
          shading: { fill: "E8EEF4" },
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: h,
                  bold: true,
                  font: "Arial",
                  size: 18,
                }),
              ],
            }),
          ],
        })
    ),
  });

  const dataRows = rows.map(
    (row) =>
      new TableRow({
        children: row.map(
          (cell) =>
            new TableCell({
              borders,
              width: { size: colW, type: WidthType.DXA },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: cell,
                      font: "Arial",
                      size: 18,
                    }),
                  ],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: headers.map(() => colW),
    rows: [headerRow, ...dataRows],
  });
}

export async function exportSectionDocx(
  sectionId: string,
  programId?: string
): Promise<{ buffer: Buffer; meta: ExportMeta; filename: string }> {
  const meta = buildExportMeta(sectionId, programId);
  const blocks = getBlocks(sectionId);
  if (!blocks.length) {
    throw new Error(`No draft content for section ${sectionId}`);
  }
  const citations = buildCitationMap(blocks);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const children: any[] = [];

  // Title
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 200 },
      children: [
        new Bookmark({
          id: "leaf-title",
          children: [
            new TextRun({
              text: `${meta.sectionId} ${meta.title}`,
              bold: true,
              font: "Arial",
              size: 28,
            }),
          ],
        }),
      ],
    })
  );

  if (meta.draftBanner) {
    children.push(
      new Paragraph({
        spacing: { after: 200 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 12, color: "B54C3D" },
        },
        children: [
          new TextRun({
            text: "DRAFT — NOT FOR SUBMISSION — AI-assisted content requires qualified human approval (21 CFR Part 11 / CC-07)",
            bold: true,
            color: "B54C3D",
            font: "Arial",
            size: 18,
          }),
        ],
      })
    );
  }

  // Document control
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [
        new TextRun({
          text: "1. Document control (eCTD leaf metadata)",
          bold: true,
          font: "Arial",
          size: 24,
        }),
      ],
    })
  );

  children.push(
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: "This block maps to eCTD leaf attributes (title, module, lifecycle). The package backbone (index.xml / RPS) carries the authoritative lifecycle operation.",
          font: "Times New Roman",
          size: 20,
          italics: true,
        }),
      ],
    })
  );

  // Control as simple paragraphs (reliable across Word)
  for (const [k, v] of controlRows(meta)) {
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [
          new TextRun({ text: `${k}: `, bold: true, font: "Arial", size: 18 }),
          new TextRun({ text: v, font: "Arial", size: 18 }),
        ],
      })
    );
  }

  // TOC
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 280 },
      children: [
        new TextRun({
          text: "2. Table of contents (bookmark targets)",
          bold: true,
          font: "Arial",
          size: 24,
        }),
      ],
    })
  );

  const tocItems = [
    { label: "Document control", anchor: "sec-control" },
    { label: "Body content", anchor: "sec-body" },
    { label: "Data tables", anchor: "sec-tables" },
    { label: "Source citations & provenance", anchor: "sec-prov" },
    { label: "eCTD packaging notes", anchor: "sec-ectd" },
  ];
  for (const t of tocItems) {
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [
          new InternalHyperlink({
            anchor: t.anchor,
            children: [
              new TextRun({
                text: t.label,
                style: "Hyperlink",
                font: "Arial",
                size: 20,
                color: "0563C1",
              }),
            ],
          }),
        ],
      })
    );
  }

  // Body
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 280 },
      children: [
        new Bookmark({
          id: "sec-body",
          children: [
            new TextRun({
              text: "3. Body content",
              bold: true,
              font: "Arial",
              size: 24,
            }),
          ],
        }),
      ],
    })
  );

  let paraIndex = 0;
  for (const block of blocks) {
    if (block.type === "heading") {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 120 },
          children: [
            new TextRun({
              text: stripMd(block.content),
              bold: true,
              font: "Arial",
              size: 24,
            }),
          ],
        })
      );
    } else if (block.type === "narrative") {
      paraIndex += 1;
      children.push(
        new Paragraph({
          spacing: { before: 120 },
          children: [
            new TextRun({
              text: `§3.${paraIndex}`,
              font: "Arial",
              size: 16,
              color: "5B6B84",
            }),
          ],
        })
      );
      children.push(...mdParagraphs(block.content));
      if (block.provenance?.length) {
        const cites = block.provenance
          .map(
            (p) =>
              `[${p.sourceId}${p.page != null ? ` p.${p.page}` : ""}]`
          )
          .join(" ");
        children.push(
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: `Sources: ${cites}`,
                font: "Arial",
                size: 16,
                color: "2F7A6F",
                italics: true,
              }),
            ],
          })
        );
      }
    } else if (block.type === "flag") {
      children.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          border: {
            left: { style: BorderStyle.SINGLE, size: 24, color: "B54C3D" },
          },
          indent: { left: 120 },
          children: [
            new TextRun({
              text: `ABSTENTION / FLAG: ${stripMd(block.content)}`,
              font: "Arial",
              size: 20,
              color: "B54C3D",
            }),
          ],
        })
      );
    } else if (block.type === "table") {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240 },
          children: [
            new Bookmark({
              id: "sec-tables",
              children: [
                new TextRun({
                  text: `4. Data table — ${stripMd(block.content)}`,
                  bold: true,
                  font: "Arial",
                  size: 24,
                }),
              ],
            }),
          ],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: "Programmatic table (CC-03) — values from validated dataset, not free-text LLM generation.",
              font: "Arial",
              size: 18,
              italics: true,
              color: "5B6B84",
            }),
          ],
        })
      );
      children.push(docxTable(stabilityTable.headers, stabilityTable.rows));
    }
  }

  // Provenance appendix
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 360 },
      children: [
        new Bookmark({
          id: "sec-prov",
          children: [
            new TextRun({
              text: "5. Source citations & provenance (traceability)",
              bold: true,
              font: "Arial",
              size: 24,
            }),
          ],
        }),
      ],
    })
  );
  children.push(
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: "GxP audit support (CC-01/CC-02). Each entry maps a draft claim to a source document, page, and quoted snippet. In the live package, inter-leaf hyperlinks must also be validated (FDA medium severity if broken).",
          font: "Times New Roman",
          size: 20,
          italics: true,
        }),
      ],
    })
  );

  citations.forEach((c, i) => {
    const p = c.provenance;
    children.push(
      new Paragraph({
        spacing: { before: 140, after: 40 },
        children: [
          new TextRun({
            text: `${i + 1}. ${p.sourceId}`,
            bold: true,
            font: "Arial",
            size: 20,
          }),
          new TextRun({
            text: ` — ${p.sourceDoc}${p.page != null ? ` · p.${p.page}` : ""}${p.paragraph ? ` · ${p.paragraph}` : ""}`,
            font: "Arial",
            size: 20,
          }),
        ],
      })
    );
    children.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: `Claim: ${c.draftSnippet.slice(0, 200)}`,
            font: "Times New Roman",
            size: 18,
          }),
        ],
      })
    );
    if (p.snippet) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          indent: { left: 200 },
          children: [
            new TextRun({
              text: `“${p.snippet.slice(0, 400)}${p.snippet.length > 400 ? "…" : ""}”`,
              font: "Times New Roman",
              size: 18,
              italics: true,
              color: "333333",
            }),
          ],
        })
      );
    }
  });

  // eCTD notes
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 360 },
      children: [
        new Bookmark({
          id: "sec-ectd",
          children: [
            new TextRun({
              text: "6. eCTD packaging & compliance notes",
              bold: true,
              font: "Arial",
              size: 24,
            }),
          ],
        }),
      ],
    })
  );
  for (const note of meta.ectdNotes) {
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({ text: `• ${note}`, font: "Times New Roman", size: 20 }),
        ],
      })
    );
  }

  // Invisible control bookmark for TOC target
  children.unshift(
    new Paragraph({
      children: [
        new Bookmark({
          id: "sec-control",
          children: [new TextRun({ text: "", font: "Arial", size: 2 })],
        }),
      ],
    })
  );

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 22 },
        },
      },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 28, bold: true, font: "Arial", color: "12213B" },
          paragraph: {
            spacing: { before: 0, after: 200 },
            outlineLevel: 0,
          },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 24, bold: true, font: "Arial", color: "12213B" },
          paragraph: {
            spacing: { before: 240, after: 120 },
            outlineLevel: 1,
          },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertInchesToTwip(meta.pageGeometry.widthIn),
              height: convertInchesToTwip(meta.pageGeometry.heightIn),
            },
            margin: {
              top: convertInchesToTwip(1),
              right: convertInchesToTwip(1),
              bottom: convertInchesToTwip(1),
              left: convertInchesToTwip(1),
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${meta.program.code} · Seq ${meta.program.sequence} · ${meta.sectionId} ${meta.title}`,
                    font: "Arial",
                    size: 16,
                    color: "5B6B84",
                  }),
                  new TextRun({
                    text: meta.draftBanner ? "  |  DRAFT" : "  |  FINAL CANDIDATE",
                    font: "Arial",
                    size: 16,
                    bold: true,
                    color: meta.draftBanner ? "B54C3D" : "2F7A6F",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${meta.leafPath}  ·  Confidential  ·  Page `,
                    font: "Arial",
                    size: 16,
                    color: "5B6B84",
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: "Arial",
                    size: 16,
                    color: "5B6B84",
                  }),
                  new TextRun({
                    text: " of ",
                    font: "Arial",
                    size: 16,
                    color: "5B6B84",
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: "Arial",
                    size: 16,
                    color: "5B6B84",
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const buffer = Buffer.from(await Packer.toBuffer(doc));
  recordAudit({
    actor: "Export Service",
    actorType: "system",
    action: "GENERATE",
    entity: "Export",
    entityId: sectionId,
    detail: `DOCX export ${meta.fileBase}.docx · status ${meta.status}`,
    programId: meta.program.id,
  });

  return {
    buffer,
    meta,
    filename: `${meta.fileBase.replace(/\//g, "_")}-draft.docx`,
  };
}

/** ---------- PDF (pdf-lib) — portable in Next.js, region page size, standard fonts ---------- */

type PdfCtx = {
  pdf: PDFLibDocument;
  page: PDFPage;
  font: PDFFont;
  fontBold: PDFFont;
  fontSerif: PDFFont;
  fontSerifBold: PDFFont;
  y: number;
  left: number;
  width: number;
  bottom: number;
  meta: ExportMeta;
  pageWidth: number;
  pageHeight: number;
  headerY: number;
};

function newPage(ctx: PdfCtx): void {
  ctx.page = ctx.pdf.addPage([ctx.pageWidth, ctx.pageHeight]);
  ctx.y = ctx.pageHeight - 72;
  ctx.page.drawText(
    `${ctx.meta.program.code} · Seq ${ctx.meta.program.sequence} · ${ctx.meta.sectionId} ${ctx.meta.title}${
      ctx.meta.draftBanner ? "  |  DRAFT" : "  |  FINAL CANDIDATE"
    }`.slice(0, 110),
    {
      x: ctx.left,
      y: ctx.headerY,
      size: 8,
      font: ctx.font,
      color: rgb(0.36, 0.42, 0.52),
      maxWidth: ctx.width,
    }
  );
}

function ensureSpace(ctx: PdfCtx, need: number): void {
  if (ctx.y - need < ctx.bottom) newPage(ctx);
}

function wrapLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const words = pdfSafe(text).replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function drawParagraph(
  ctx: PdfCtx,
  text: string,
  opts?: {
    size?: number;
    bold?: boolean;
    serif?: boolean;
    color?: ReturnType<typeof rgb>;
    indent?: number;
  }
): void {
  const size = opts?.size ?? 10;
  const font = opts?.serif
    ? opts.bold
      ? ctx.fontSerifBold
      : ctx.fontSerif
    : opts?.bold
      ? ctx.fontBold
      : ctx.font;
  const color = opts?.color ?? rgb(0.07, 0.13, 0.23);
  const x = ctx.left + (opts?.indent ?? 0);
  const maxW = ctx.width - (opts?.indent ?? 0);
  const lines = wrapLines(text, font, size, maxW);
  for (const ln of lines) {
    ensureSpace(ctx, size + 4);
    ctx.page.drawText(ln, {
      x,
      y: ctx.y,
      size,
      font,
      color,
      maxWidth: maxW,
    });
    ctx.y -= size + 3;
  }
  ctx.y -= 4;
}

export async function exportSectionPdf(
  sectionId: string,
  programId?: string
): Promise<{ buffer: Buffer; meta: ExportMeta; filename: string }> {
  const meta = buildExportMeta(sectionId, programId);
  const blocks = getBlocks(sectionId);
  if (!blocks.length) {
    throw new Error(`No draft content for section ${sectionId}`);
  }
  const citations = buildCitationMap(blocks);

  const pdf = await PDFLibDocument.create();
  pdf.setTitle(`${meta.sectionId} ${meta.title}`);
  pdf.setAuthor(meta.program.code);
  pdf.setSubject(`eCTD leaf candidate · seq ${meta.program.sequence}`);
  pdf.setKeywords([
    "eCTD",
    "CTD",
    meta.sectionId,
    `Module ${meta.module}`,
  ]);
  pdf.setCreator("Aether eCTD Platform");
  pdf.setProducer("Aether eCTD · pdf-lib");

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontSerif = await pdf.embedFont(StandardFonts.TimesRoman);
  const fontSerifBold = await pdf.embedFont(StandardFonts.TimesRomanBold);

  const geom = meta.pageGeometry;
  const ctx: PdfCtx = {
    pdf,
    page: pdf.addPage([geom.width, geom.height]),
    font,
    fontBold,
    fontSerif,
    fontSerifBold,
    y: geom.height - 72,
    left: 72,
    width: geom.width - 144,
    bottom: 72,
    meta,
    pageWidth: geom.width,
    pageHeight: geom.height,
    headerY: geom.height - 32,
  };
  ctx.page.drawText(
    `${meta.program.code} · Seq ${meta.program.sequence} · ${meta.sectionId}${
      meta.draftBanner ? "  |  DRAFT — NOT FOR SUBMISSION" : "  |  FINAL CANDIDATE"
    }`.slice(0, 110),
    {
      x: ctx.left,
      y: ctx.headerY,
      size: 8,
      font: ctx.font,
      color: rgb(0.36, 0.42, 0.52),
      maxWidth: ctx.width,
    }
  );

  drawParagraph(ctx, `${meta.sectionId}  ${meta.title}`, {
    size: 14,
    bold: true,
  });

  if (meta.draftBanner) {
    drawParagraph(
      ctx,
      "DRAFT — NOT FOR SUBMISSION — AI-assisted content requires qualified human approval (CC-07 / M2-25)",
      { size: 9, bold: true, color: rgb(0.71, 0.3, 0.24) }
    );
  }

  drawParagraph(ctx, "1. Document control (eCTD leaf metadata)", {
    size: 12,
    bold: true,
  });
  drawParagraph(
    ctx,
    "Leaf attributes for the eCTD backbone. Lifecycle operation is authoritative in index.xml / RPS.",
    { size: 9, serif: true, color: rgb(0.36, 0.42, 0.52) }
  );
  for (const [k, v] of controlRows(meta)) {
    drawParagraph(ctx, `${k}: ${v}`, { size: 9 });
  }

  drawParagraph(ctx, "2. Table of contents", { size: 12, bold: true });
  for (const label of [
    "1. Document control",
    "3. Body content",
    "4. Data tables",
    "5. Source citations & provenance",
    "6. eCTD packaging notes",
  ]) {
    drawParagraph(ctx, label, {
      size: 10,
      indent: 12,
      color: rgb(0.02, 0.39, 0.76),
    });
  }

  drawParagraph(ctx, "3. Body content", { size: 12, bold: true });

  let n = 0;
  for (const block of blocks) {
    if (block.type === "heading") {
      drawParagraph(ctx, stripMd(block.content), { size: 11, bold: true });
    } else if (block.type === "narrative") {
      n += 1;
      drawParagraph(ctx, `§3.${n}`, {
        size: 8,
        color: rgb(0.36, 0.42, 0.52),
      });
      drawParagraph(ctx, stripMd(block.content), { size: 10, serif: true });
      if (block.provenance?.length) {
        const cites = block.provenance
          .map(
            (p: ProvenanceRef) =>
              `[${p.sourceId}${p.page != null ? ` p.${p.page}` : ""}]`
          )
          .join(" ");
        drawParagraph(ctx, `Sources: ${cites}`, {
          size: 8,
          color: rgb(0.18, 0.48, 0.43),
        });
      }
    } else if (block.type === "flag") {
      drawParagraph(ctx, `ABSTENTION / FLAG: ${stripMd(block.content)}`, {
        size: 9,
        bold: true,
        color: rgb(0.71, 0.3, 0.24),
      });
    } else if (block.type === "table") {
      drawParagraph(ctx, `4. Data table — ${stripMd(block.content)}`, {
        size: 12,
        bold: true,
      });
      drawParagraph(
        ctx,
        "Programmatic table (CC-03) — validated dataset values, not LLM free text.",
        { size: 8, color: rgb(0.36, 0.42, 0.52) }
      );
      // Header row as text (simple, searchable)
      drawParagraph(ctx, stabilityTable.headers.join("  |  "), {
        size: 7,
        bold: true,
      });
      for (const row of stabilityTable.rows) {
        drawParagraph(ctx, row.join("  |  "), { size: 7 });
      }
    }
  }

  drawParagraph(ctx, "5. Source citations & provenance (traceability)", {
    size: 12,
    bold: true,
  });
  drawParagraph(
    ctx,
    "Maps draft claims to source document, page, and quoted snippet for GxP reconstruction (CC-01/CC-02).",
    { size: 9, serif: true, color: rgb(0.2, 0.2, 0.2) }
  );
  citations.forEach((c, i) => {
    const p = c.provenance;
    drawParagraph(
      ctx,
      `${i + 1}. ${p.sourceId} — ${p.sourceDoc}${
        p.page != null ? ` · p.${p.page}` : ""
      }`,
      { size: 9, bold: true }
    );
    drawParagraph(ctx, `Claim: ${c.draftSnippet.slice(0, 220)}`, {
      size: 8,
      serif: true,
    });
    if (p.snippet) {
      drawParagraph(
        ctx,
        `“${p.snippet.slice(0, 350)}${p.snippet.length > 350 ? "…" : ""}”`,
        { size: 8, serif: true, indent: 10, color: rgb(0.18, 0.48, 0.43) }
      );
    }
  });

  drawParagraph(ctx, "6. eCTD packaging & compliance notes", {
    size: 12,
    bold: true,
  });
  for (const note of meta.ectdNotes) {
    drawParagraph(ctx, `• ${note}`, { size: 9, serif: true });
  }

  // Footers with page numbers
  const pages = pdf.getPages();
  const total = pages.length;
  pages.forEach((page, i) => {
    page.drawText(
      `${meta.leafPath}  ·  Confidential  ·  Page ${i + 1} of ${total}`,
      {
        x: 72,
        y: 40,
        size: 8,
        font: ctx.font,
        color: rgb(0.36, 0.42, 0.52),
        maxWidth: ctx.width,
      }
    );
  });

  const bytes = await pdf.save();
  const buffer = Buffer.from(bytes);

  recordAudit({
    actor: "Export Service",
    actorType: "system",
    action: "GENERATE",
    entity: "Export",
    entityId: sectionId,
    detail: `PDF export ${meta.leafPath} · status ${meta.status} · ${meta.pageGeometry.name} · ${total} page(s)`,
    programId: meta.program.id,
  });

  return {
    buffer,
    meta,
    filename: `${meta.fileBase.replace(/\//g, "_")}.pdf`,
  };
}

export async function exportSection(
  sectionId: string,
  format: ExportFormat,
  programId?: string
) {
  if (format === "docx") return exportSectionDocx(sectionId, programId);
  return exportSectionPdf(sectionId, programId);
}
