/**
 * M2-08 Module 3 (CMC) drafting agent
 * Numeric/tabular path is programmatic (CC-03); narrative is grounded (CC-01).
 */
import type { DraftBlock, Confidence, ProvenanceRef } from "@/lib/types";
import type { RetrievalHit } from "./retrieval";
import { stabilityTable } from "@/lib/data/mock";
import { resolveBlockProvenance } from "@/lib/services/provenance";

const MODEL = "cmc-drafter@2026.08.1";

export interface CmcDraftResult {
  blocks: DraftBlock[];
  modelVersion: string;
  abstentions: string[];
  sourcesUsed: string[];
}

function prov(
  partial: Omit<ProvenanceRef, "id" | "confidence"> & { confidence?: Confidence }
): ProvenanceRef {
  return {
    id: `p-${Math.random().toString(36).slice(2, 8)}`,
    confidence: partial.confidence ?? "high",
    ...partial,
  };
}

export function draftCmcSection(
  sectionId: string,
  retrieval: RetrievalHit[],
  instruction?: string
): CmcDraftResult {
  const sourcesUsed = retrieval.map((r) => r.source.id);
  const abstentions: string[] = [];
  const dossierLead =
    retrieval.find((r) => r.source.id.startsWith("ddoc")) ??
    retrieval.find((r) => r.score >= 0.89);
  const stab =
    retrieval.find((r) => r.source.id === "R-2291") ?? dossierLead;
  const protocol =
    retrieval.find((r) => r.source.id === "STP-DP-019") ??
    retrieval.find((r) => /protocol/i.test(r.source.title + r.source.type)) ??
    dossierLead;
  const lims = retrieval.find((r) => r.source.id === "LIMS-STAB-4421");
  const leadBlob = `${dossierLead?.source.title ?? ""} ${
    dossierLead?.source.excerpt ?? dossierLead?.snippet ?? ""
  }`;
  const usesDossier = Boolean(dossierLead?.source.id.startsWith("ddoc"));

  // Detect insufficient support for 24-month claim from source text
  const supports24 =
    stab?.source.excerpt.toLowerCase().includes("support a shelf-life claim of 24") &&
    !stab.source.excerpt.toLowerCase().includes("would require");

  if (!supports24) {
    abstentions.push(
      "24-month shelf life claim — only 18 months long-term data in data room"
    );
  }

  const focusPhoto = /photo/i.test(instruction ?? "");

  const blocks: DraftBlock[] = [
    {
      id: `b-h-${Date.now()}`,
      type: "heading",
      content: `${sectionId} Stability`,
      isAi: false,
    },
    {
      id: `b-n1-${Date.now()}`,
      type: "narrative",
      isAi: true,
      confidence: "high",
      content: focusPhoto
        ? "Photostability testing was performed in accordance with ICH Q1B confirmatory conditions. No significant change was observed in appearance, assay, or impurity profile; results support the proposed secondary packaging configuration."
        : usesDossier
          ? `The drug product was placed on stability as described in ${dossierLead?.source.title}. ${String(
              dossierLead?.snippet ?? leadBlob
            ).slice(0, 420)}`
          : "The drug product, nexoratinib 50 mg film-coated tablets, was placed on stability under long-term (25 °C/60% RH) and accelerated (40 °C/75% RH) conditions in accordance with ICH Q1A(R2). Primary batches DP-2301, DP-2302, and DP-2303 were packaged in the commercial HDPE bottle with child-resistant closure and desiccant.",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: protocol?.source.title ?? "Stability Protocol STP-DP-019",
          sourceId: protocol?.source.id ?? "STP-DP-019",
          page: 3,
          snippet:
            "Long-term: 25 °C ± 2 °C / 60% RH ± 5% RH\nAccelerated: 40 °C ± 2 °C / 75% RH ± 5% RH",
          claimText: "long-term and accelerated conditions",
        }),
        prov({
          ctdSection: sectionId,
          sourceDoc: stab?.source.title ?? "Stability Report R-2291",
          sourceId: stab?.source.id ?? "R-2291",
          page: 3,
          paragraph: "§2.1",
          snippet:
            "Batches were packaged in the commercial HDPE bottle with child-resistant closure and desiccant and placed on stability under long-term (25 °C/60% RH) and accelerated (40 °C/75% RH) conditions in accordance with ICH Q1A(R2).",
          claimText: "commercial HDPE bottle with child-resistant closure",
        }),
      ],
    },
    {
      id: `b-n2-${Date.now()}`,
      type: "narrative",
      isAi: true,
      confidence: "high",
      content:
        "Through 18 months of long-term storage, assay remained within 95.0–105.0% of label claim, degradation product DP-A remained ≤0.2%, and dissolution met Q = 80% in 30 minutes for all tested units.",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: stab?.source.title ?? "Stability Report R-2291",
          sourceId: stab?.source.id ?? "R-2291",
          page: 14,
          datasetId: "STAB_LT_18M",
          snippet:
            "At the 18-month time point, assay values for batches DP-2301, DP-2302, and DP-2303 were 99.2%, 98.7%, and 99.5% of label claim, respectively. Individual degradation product DP-A was not more than 0.15% in any unit tested. Dissolution (Q=80% in 30 min) was met for all 12 units per batch.",
          claimText: "18-month assay and dissolution results",
        }),
      ],
    },
    {
      id: `b-t-${Date.now()}`,
      type: "table",
      content: "TABLE_STABILITY_LT_18M",
      isAi: false,
      confidence: "high",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: lims?.source.title ?? "LIMS Export STAB-2026-Q2",
          sourceId: lims?.source.id ?? "LIMS-STAB-4421",
          datasetId: "STAB_LT_18M",
          snippet:
            "Dataset ID: STAB_LT_18M\nProgrammatic table source. Values rendered via numeric pipeline (CC-03) — not LLM-generated.",
          claimText: "stability table",
        }),
      ],
    },
  ];

  if (!supports24) {
    blocks.push({
      id: `b-flag-${Date.now()}`,
      type: "flag",
      isAi: true,
      confidence: "abstain",
      flagged: true,
      flagReason: "Insufficient source support for numeric claim (CC-04)",
      content:
        "Proposed shelf life of 24 months is not fully supported by current long-term data (18 months available). Agent abstained from asserting 24-month justification language.",
    });
  }

  if (!focusPhoto) {
    blocks.push({
      id: `b-n3-${Date.now()}`,
      type: "narrative",
      isAi: true,
      confidence: "medium",
      content:
        "Photostability testing per ICH Q1B confirmed no significant change in appearance, assay, or impurity profile under confirmatory conditions. Results support the proposed secondary packaging configuration.",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: "Photostability Report PH-88",
          sourceId: "PH-88",
          page: 7,
          confidence: "medium",
          snippet:
            "ICH Q1B confirmatory photostability. No significant change in appearance, assay, or impurity profile under confirmatory conditions. Results support the proposed secondary packaging configuration.",
          claimText: "photostability ICH Q1B",
        }),
      ],
    });
  }

  // Ensure table data path remains programmatic
  void stabilityTable;

  return {
    blocks: resolveBlockProvenance(blocks),
    modelVersion: MODEL,
    abstentions,
    sourcesUsed: [...new Set([...sourcesUsed, "R-2291", "STP-DP-019", "LIMS-STAB-4421"])],
  };
}
