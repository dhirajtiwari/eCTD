/**
 * Real PDF technical checks on a generated leaf PDF, replacing hardcoded
 * pass/warn statuses. Inspects version, encryption, page size (region-aware),
 * page count, and font embedding using pdf-lib. Async; results cached in store.
 */
import { PDFDocument, PDFName, PDFDict } from "pdf-lib";
import { store } from "@/lib/store/memory-store";
import { exportSectionPdf } from "./export-document";
import { haForRegion } from "@/lib/data/ha-standards-catalog";

export type PdfCheck = {
  name: string;
  status: "pass" | "warn" | "fail";
  detail?: string;
};

const US_LETTER = { w: 612, h: 792 };
const A4 = { w: 595, h: 842 };

function near(value: number, target: number, tol = 3): boolean {
  return Math.abs(value - target) <= tol;
}

/** Inspect the primary content leaf PDF and cache region-aware technical checks. */
export async function runPdfTechnicalChecks(programId: string): Promise<PdfCheck[]> {
  const program = store.programs.find((p) => p.id === programId);
  const leaf = store.tocLeaves.find(
    (l) => (store.draftBlocks[l.section]?.length ?? 0) > 0
  );

  if (!program || !leaf) {
    const checks: PdfCheck[] = [
      { name: "Leaf PDF technical check", status: "warn", detail: "No content leaf to inspect yet." },
    ];
    store.pdfChecks[programId] = checks;
    return checks;
  }

  const wantA4 = haForRegion(program.regions[0])?.pageSize === "A4";
  const expected = wantA4 ? A4 : US_LETTER;
  const checks: PdfCheck[] = [];

  try {
    const { buffer } = await exportSectionPdf(leaf.section, programId);

    const header = buffer.subarray(0, 8).toString("latin1");
    const version = /%PDF-(\d\.\d)/.exec(header)?.[1];
    checks.push({
      name: "PDF version",
      status: version && version >= "1.4" && version <= "1.7" ? "pass" : "warn",
      detail: version ? `PDF ${version}` : "version header not found",
    });

    let encrypted = false;
    let pdf: PDFDocument;
    try {
      pdf = await PDFDocument.load(buffer);
    } catch (e) {
      if (e instanceof Error && /encrypt/i.test(e.message)) {
        encrypted = true;
        pdf = await PDFDocument.load(buffer, { ignoreEncryption: true });
      } else {
        throw e;
      }
    }
    checks.push({
      name: "Encryption / security",
      status: encrypted ? "fail" : "pass",
      detail: encrypted ? "PDF is encrypted (not permitted)" : "No password/encryption",
    });

    const pages = pdf.getPages();
    checks.push({
      name: "Page count",
      status: pages.length > 0 ? "pass" : "fail",
      detail: `${pages.length} page(s)`,
    });

    const { width, height } = pages[0]?.getSize() ?? { width: 0, height: 0 };
    const sizeOk = near(width, expected.w) && near(height, expected.h);
    checks.push({
      name: "Page size / orientation",
      status: sizeOk ? "pass" : "warn",
      detail: `${Math.round(width)}x${Math.round(height)}pt (expected ${
        wantA4 ? "A4" : "US Letter"
      } for ${program.regions[0]})`,
    });

    // Standard-14 fonts are not embedded; flag for PDF/A readiness.
    const embedded = /\/FontFile[123]?\b/.test(buffer.toString("latin1"));
    checks.push({
      name: "Font embedding",
      status: embedded ? "pass" : "warn",
      detail: embedded
        ? "Embedded font program present"
        : "Standard-14 fonts (not embedded) — embed a Unicode font for PDF/A",
    });

    let hasFont = false;
    try {
      const res = pages[0]?.node.Resources();
      hasFont = res instanceof PDFDict && !!res.get(PDFName.of("Font"));
    } catch {
      hasFont = false;
    }
    checks.push({
      name: "Searchable text",
      status: hasFont ? "pass" : "warn",
      detail: hasFont ? "Text layer present (fonts in page resources)" : "No fonts in page resources",
    });
  } catch (e) {
    checks.push({
      name: "Leaf PDF technical check",
      status: "fail",
      detail: `Could not inspect leaf PDF: ${e instanceof Error ? e.message : String(e)}`,
    });
  }

  store.pdfChecks[programId] = checks;
  store.persist();
  return checks;
}
