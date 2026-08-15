/**
 * Page-segmented source bodies for provenance highlighting.
 * Offsets are absolute into the joined fullText of each document.
 */
import type { SourceDocument, SourcePage } from "@/lib/types";

function pagesFrom(
  segments: { page: number; text: string }[]
): { pagesContent: SourcePage[]; fullText: string; excerpt: string } {
  let offset = 0;
  const pagesContent: SourcePage[] = [];
  const parts: string[] = [];
  for (const seg of segments) {
    const text = seg.text.trimEnd();
    pagesContent.push({ page: seg.page, text, charOffset: offset });
    parts.push(text);
    offset += text.length + 2; // account for \n\n join
  }
  const fullText = parts.join("\n\n");
  const excerpt = parts.slice(0, 2).join("\n\n").slice(0, 480);
  return { pagesContent, fullText, excerpt };
}

/** Enriched page content keyed by source id */
export const SOURCE_PAGES: Record<
  string,
  { pagesContent: SourcePage[]; fullText: string; excerpt: string }
> = {
  "R-2291": pagesFrom([
    {
      page: 1,
      text: `STABILITY REPORT R-2291
Drug Product: nexoratinib 50 mg film-coated tablets
Primary batches: DP-2301, DP-2302, DP-2303
Protocol: STP-DP-019 v3.0
Report version: 2.1 · Effective 12-Jun-2026`,
    },
    {
      page: 3,
      text: `§2.1 Study design
Batches were packaged in the commercial HDPE bottle with child-resistant closure and desiccant and placed on stability under long-term (25 °C/60% RH) and accelerated (40 °C/75% RH) conditions in accordance with ICH Q1A(R2).`,
    },
    {
      page: 4,
      text: `§2.1 Storage and sampling
Long-term storage: 25 °C ± 2 °C / 60% RH ± 5% RH.
Accelerated storage: 40 °C ± 2 °C / 75% RH ± 5% RH.
Pull points include 0, 3, 6, 9, 12, and 18 months (long-term) and 0, 3, 6 months (accelerated).`,
    },
    {
      page: 14,
      text: `§4.2 Long-term results (25 °C/60% RH)

At the 18-month time point, assay values for batches DP-2301, DP-2302, and DP-2303 were 99.2%, 98.7%, and 99.5% of label claim, respectively. Individual degradation product DP-A was not more than 0.15% in any unit tested. Dissolution (Q=80% in 30 min) was met for all 12 units per batch.

Through 18 months of long-term storage, assay remained within 95.0–105.0% of label claim, degradation product DP-A remained ≤0.2%, and dissolution met Q = 80% in 30 minutes for all tested units.`,
    },
    {
      page: 15,
      text: `§4.3 Shelf-life discussion
The data support continued monitoring to 24 months; a shelf-life claim of 24 months would require the 24-month pull currently scheduled for Oct 2026. No assignment of a 24-month shelf life is made in this report based on currently available long-term data.`,
    },
    {
      page: 22,
      text: `§5 Accelerated results (40 °C/75% RH)
At 6 months accelerated, assay remained within specification for all three primary batches. Impurity DP-A did not exceed 0.19%. Dissolution acceptance criteria were met.`,
    },
  ]),
  "STP-DP-019": pagesFrom([
    {
      page: 1,
      text: `STABILITY PROTOCOL STP-DP-019
Version 3.0 · Effective 01-Nov-2025
Product: nexoratinib 50 mg film-coated tablets`,
    },
    {
      page: 3,
      text: `2.1 Storage conditions
Long-term: 25 °C ± 2 °C / 60% RH ± 5% RH
Accelerated: 40 °C ± 2 °C / 75% RH ± 5% RH

Testing is conducted in accordance with ICH Q1A(R2).`,
    },
    {
      page: 4,
      text: `2.2 Container-closure
Commercial HDPE bottle, 30-count, CRC, 1 g silica gel desiccant.

2.3 Test attributes
Assay, degradation products (including DP-A), dissolution, appearance, water content.`,
    },
  ]),
  "LIMS-STAB-4421": pagesFrom([
    {
      page: 1,
      text: `LIMS Export STAB-2026-Q2
Dataset ID: STAB_LT_18M
Programmatic table source. Values rendered via numeric pipeline (CC-03) — not LLM-generated.
Columns: Batch, Timepoint, Condition, Assay%, DP-A%, Dissolution.
DP-2301 | 18 mo | 25°C/60%RH | 99.2 | 0.12 | Pass
DP-2302 | 18 mo | 25°C/60%RH | 98.7 | 0.14 | Pass
DP-2303 | 18 mo | 25°C/60%RH | 99.5 | 0.11 | Pass`,
    },
  ]),
  "PH-88": pagesFrom([
    {
      page: 1,
      text: `PHOTOSTABILITY REPORT PH-88
Version 1.2 · Effective 20-May-2026
Product: nexoratinib 50 mg film-coated tablets`,
    },
    {
      page: 7,
      text: `ICH Q1B confirmatory photostability. No significant change in appearance, assay, or impurity profile under confirmatory conditions. Results support the proposed secondary packaging configuration.

Photostability testing per ICH Q1B confirmed no significant change in appearance, assay, or impurity profile under confirmatory conditions.`,
    },
  ]),
  "SPEC-DP-50": pagesFrom([
    {
      page: 1,
      text: `DRUG PRODUCT SPECIFICATION SPEC-DP-50
Version 4.0 · Effective 01-Apr-2026`,
    },
    {
      page: 2,
      text: `Assay: 95.0–105.0% LC. DP-A NMT 0.2%. Dissolution Q=80% in 30 min. Appearance: white to off-white film-coated tablet.

Numeric acceptance criteria must match Module 3 tables exactly; narrative must not introduce alternate limits.`,
    },
  ]),
  "CSR-301": pagesFrom([
    {
      page: 1,
      text: `CLINICAL STUDY REPORT — SYNOPSIS
Study NX-401-301 · Version 1.0 · 15-Jul-2026`,
    },
    {
      page: 4,
      text: `Study NX-401-301: Phase 3, randomized, double-blind. Primary endpoint met (PFS HR 0.72, 95% CI 0.58–0.89). Dose regimen: nexoratinib 150 mg BID with food. Safety: TEAEs consistent with class; no new signals.`,
    },
    {
      page: 8,
      text: `Efficacy: median PFS 11.2 months (nexoratinib) versus 7.8 months (control). Secondary endpoints were supportive of the primary analysis.`,
    },
  ]),
  "ADaM-PFS": pagesFrom([
    {
      page: 1,
      text: `ADaM ADTTE PFS Output
Programmatic efficacy table source (CC-03). PFS median 11.2 vs 7.8 months; HR 0.72.`,
    },
  ]),
  "TOX-RPT-12": pagesFrom([
    {
      page: 1,
      text: `26-WEEK TOXICOLOGY REPORT
Version 2.0 · Effective 01-Dec-2025`,
    },
    {
      page: 12,
      text: `Repeat-dose toxicity in rat and dog. NOAEL supports proposed clinical exposure margins. No unexpected target organs.`,
    },
  ]),
  "RIM-APP-NX": pagesFrom([
    {
      page: 1,
      text: `RIM Application Record NX-401
Application type: NDA 505(b)(1). Sequence 0001 original. Regions: FDA, EMA, MHRA. Contact: Sarah Chen.`,
    },
  ]),
  "COV-TMP-01": pagesFrom([
    {
      page: 1,
      text: `Cover Letter Template — Original NDA
Standard original NDA cover letter structure: application identification, contents of sequence, proposed proprietary name, orphan status if applicable.`,
    },
  ]),
  "M3-QOS-SRC": pagesFrom([
    {
      page: 1,
      text: `Module 3 Cross-Reference Index
QOS must summarize only claims present in Module 3 leaves 3.2.S and 3.2.P. No new numeric claims in 2.3.`,
    },
  ]),
};

/** Merge page content into a source document */
export function enrichSource(doc: SourceDocument): SourceDocument {
  const extra = SOURCE_PAGES[doc.id];
  if (!extra) {
    return {
      ...doc,
      fullText: doc.fullText ?? doc.excerpt,
      pagesContent:
        doc.pagesContent ??
        [
          {
            page: 1,
            text: doc.excerpt,
            charOffset: 0,
          },
        ],
    };
  }
  return {
    ...doc,
    excerpt: extra.excerpt || doc.excerpt,
    fullText: extra.fullText,
    pagesContent: extra.pagesContent,
    pages: Math.max(doc.pages, extra.pagesContent.length ? extra.pagesContent[extra.pagesContent.length - 1].page : doc.pages),
  };
}
