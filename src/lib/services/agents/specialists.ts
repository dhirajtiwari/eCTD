/**
 * Specialist drafting agents for CTD domains (M2-06..10).
 * Deterministic templates with provenance — GxP-demo safe (no free-form LLM).
 */
import type { Confidence, DraftBlock, ProvenanceRef } from "@/lib/types";
import type { DraftDomain } from "@/lib/section-meta";
import { sectionTitle } from "@/lib/section-meta";
import type { RetrievalHit } from "./retrieval";
import { draftCmcSection, type CmcDraftResult } from "./cmc-agent";
import { stabilityTable } from "@/lib/data/mock";

export type SpecialistResult = CmcDraftResult;

function prov(
  partial: Omit<ProvenanceRef, "id" | "confidence"> & { confidence?: Confidence }
): ProvenanceRef {
  return {
    id: `p-${Math.random().toString(36).slice(2, 8)}`,
    confidence: partial.confidence ?? "high",
    ...partial,
  };
}

function pick(
  retrieval: RetrievalHit[],
  ...ids: string[]
): RetrievalHit | undefined {
  for (const id of ids) {
    const hit = retrieval.find((r) => r.source.id === id);
    if (hit) return hit;
  }
  return retrieval[0];
}

export function draftByDomain(
  domain: DraftDomain,
  sectionId: string,
  retrieval: RetrievalHit[],
  instruction?: string
): SpecialistResult {
  if (domain === "cmc") {
    return draftCmcSection(sectionId, retrieval, instruction);
  }
  if (domain === "admin") {
    return draftAdmin(sectionId, retrieval, instruction);
  }
  if (domain === "summaries") {
    return draftSummaries(sectionId, retrieval, instruction);
  }
  if (domain === "clinical") {
    return draftClinical(sectionId, retrieval, instruction);
  }
  return draftNonclinical(sectionId, retrieval, instruction);
}

function draftAdmin(
  sectionId: string,
  retrieval: RetrievalHit[],
  instruction?: string
): SpecialistResult {
  const rim = pick(retrieval, "RIM-APP-NX");
  const cov = pick(retrieval, "COV-TMP-01");
  const title = sectionTitle(sectionId);
  const focusLabel = /label/i.test(instruction ?? "") || sectionId.includes("1.14");

  const blocks: DraftBlock[] = [
    {
      id: `b-h-${Date.now()}`,
      type: "heading",
      content: `${sectionId} ${title}`,
      isAi: false,
    },
    {
      id: `b-n1-${Date.now()}`,
      type: "narrative",
      isAi: true,
      confidence: "high",
      content: focusLabel
        ? "Draft labeling content is aligned to the proposed USPI structure. Proprietary name and established name are pending final proprietary-name review; dosage form and strength match the Module 3 drug product description."
        : sectionId.startsWith("1.2")
          ? "Please find enclosed the original New Drug Application for nexoratinib 50 mg film-coated tablets (sequence 0001). This sequence contains Modules 1–5 in eCTD format as specified for the FDA electronic submissions gateway."
          : "Administrative forms and application identifiers are populated from the RIM system of record for application NX-401, sequence 0001, original NDA under 505(b)(1).",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: rim?.source.title ?? "RIM Application Record",
          sourceId: rim?.source.id ?? "RIM-APP-NX",
          page: 1,
        }),
        prov({
          ctdSection: sectionId,
          sourceDoc: cov?.source.title ?? "Cover Letter Template",
          sourceId: cov?.source.id ?? "COV-TMP-01",
          page: 1,
        }),
      ],
    },
  ];

  return {
    blocks,
    modelVersion: "admin-drafter@2026.06.2",
    abstentions: [],
    sourcesUsed: retrieval.map((r) => r.source.id),
  };
}

function draftSummaries(
  sectionId: string,
  retrieval: RetrievalHit[],
  instruction?: string
): SpecialistResult {
  const qos = pick(retrieval, "M3-QOS-SRC", "R-2291", "SPEC-DP-50");
  const csr = pick(retrieval, "CSR-301");
  const title = sectionTitle(sectionId);
  const isClinical = sectionId.startsWith("2.5") || /clinical/i.test(title);
  const abstentions: string[] = [];

  // Clinical overview: detect dose conflict demo (CSR says 150 mg BID)
  if (isClinical) {
    abstentions.push(
      "Cross-module dose consistency: confirm 150 mg BID against any draft labeling still showing 200 mg BID (M2-20)"
    );
  }

  const blocks: DraftBlock[] = [
    {
      id: `b-h-${Date.now()}`,
      type: "heading",
      content: `${sectionId} ${title}`,
      isAi: false,
    },
    {
      id: `b-n1-${Date.now()}`,
      type: "narrative",
      isAi: true,
      confidence: isClinical ? "medium" : "high",
      content: isClinical
        ? retrieval.find((r) => r.source.id.startsWith("ddoc"))
          ? `Clinical overview grounded in ${retrieval[0].source.title}: ${retrieval[0].snippet.slice(0, 400)}`
          : "The clinical development program for nexoratinib in relapsed/refractory NSCLC is anchored by pivotal study NX-401-301. The primary endpoint of progression-free survival was met (HR 0.72; 95% CI 0.58–0.89). The recommended dose regimen supported by the CSR is 150 mg twice daily with food."
        : retrieval.find((r) => r.source.id.startsWith("ddoc"))
          ? `Quality summary grounded in ${retrieval[0].source.title}: ${retrieval[0].snippet.slice(0, 400)}`
          : "The Quality Overall Summary consolidates Module 3 findings for nexoratinib drug substance and drug product. Manufacturing, control strategy, and stability conclusions are limited to claims present in the detailed quality documentation; no new numeric claims are introduced here.",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: isClinical
            ? csr?.source.title ?? "CSR NX-401-301"
            : qos?.source.title ?? "Module 3 index",
          sourceId: isClinical
            ? csr?.source.id ?? "CSR-301"
            : qos?.source.id ?? "M3-QOS-SRC",
          page: isClinical ? 2 : 1,
          paragraph: isClinical ? "Synopsis" : "§1",
        }),
      ],
    },
  ];

  if (isClinical) {
    blocks.push({
      id: `b-flag-${Date.now()}`,
      type: "flag",
      isAi: true,
      confidence: "abstain",
      flagged: true,
      flagReason: "Cross-module consistency check (CC-05 / M2-20)",
      content:
        "Potential contradiction with draft labeling dose (200 mg BID vs CSR 150 mg BID). Agent abstained from reconciling; human regulatory lead ownership required.",
    });
  } else if (/photo|stability/i.test(instruction ?? "")) {
    blocks.push({
      id: `b-n2-${Date.now()}`,
      type: "narrative",
      isAi: true,
      confidence: "high",
      content:
        "Stability conclusions in the QOS reference Module 3.2.P.8 long-term data through 18 months and do not assert a 24-month shelf life pending the scheduled pull.",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: "Stability Report R-2291",
          sourceId: "R-2291",
          page: 14,
          datasetId: "STAB_LT_18M",
        }),
      ],
    });
  }

  return {
    blocks,
    modelVersion: "summaries@2026.08.1",
    abstentions,
    sourcesUsed: retrieval.map((r) => r.source.id),
  };
}

function draftClinical(
  sectionId: string,
  retrieval: RetrievalHit[],
  _instruction?: string
): SpecialistResult {
  const csr = pick(retrieval, "CSR-301");
  const adam = pick(retrieval, "ADaM-PFS");
  const title = sectionTitle(sectionId);
  const isIss = sectionId.includes("5.3.5.3");

  const blocks: DraftBlock[] = [
    {
      id: `b-h-${Date.now()}`,
      type: "heading",
      content: `${sectionId} ${title}`,
      isAi: false,
    },
    {
      id: `b-n1-${Date.now()}`,
      type: "narrative",
      isAi: true,
      confidence: isIss ? "medium" : "high",
      content: isIss
        ? "Integrated analyses of efficacy (ISE) and safety (ISS) pool controlled studies supporting the indication. Individual study-level results in 5.3.5.1 remain the source of truth for study-specific claims."
        : retrieval.find((r) => r.source.id.startsWith("ddoc"))
          ? `Study narrative grounded in ${retrieval[0].source.title}: ${retrieval[0].snippet.slice(0, 400)}`
          : "Study NX-401-301 is a Phase 3 randomized, double-blind, controlled trial. The primary endpoint of progression-free survival was statistically significant (HR 0.72). Safety findings were consistent with the known class profile; no new safety signals were identified in the CSR synopsis.",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: csr?.source.title ?? "CSR NX-401-301",
          sourceId: csr?.source.id ?? "CSR-301",
          page: 1,
          paragraph: "Synopsis",
        }),
      ],
    },
    {
      id: `b-t-${Date.now()}`,
      type: "table",
      content: "TABLE_PFS_PRIMARY",
      isAi: false,
      confidence: "high",
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: adam?.source.title ?? "ADaM ADTTE",
          sourceId: adam?.source.id ?? "ADaM-PFS",
          datasetId: "ADTTE_PFS",
        }),
      ],
    },
  ];

  if (isIss) {
    blocks.push({
      id: `b-flag-${Date.now()}`,
      type: "flag",
      isAi: true,
      confidence: "abstain",
      flagged: true,
      flagReason: "Insufficient integrated outputs (CC-04)",
      content:
        "Full ISS/ISE statistical outputs are not yet present in the submission data room. Agent abstained from drafting integrated result tables beyond the primary study.",
    });
  }

  return {
    blocks,
    modelVersion: "clinical-drafter@2026.08.1",
    abstentions: isIss
      ? ["ISS/ISE package incomplete in data room"]
      : [],
    sourcesUsed: retrieval.map((r) => r.source.id),
  };
}

function draftNonclinical(
  sectionId: string,
  retrieval: RetrievalHit[],
  _instruction?: string
): SpecialistResult {
  const tox = pick(retrieval, "TOX-RPT-12");
  const title = sectionTitle(sectionId);

  return {
    blocks: [
      {
        id: `b-h-${Date.now()}`,
        type: "heading",
        content: `${sectionId} ${title}`,
        isAi: false,
      },
      {
        id: `b-n1-${Date.now()}`,
        type: "narrative",
        isAi: true,
        confidence: "high",
        content: retrieval.find((r) => r.source.id.startsWith("ddoc"))
          ? `Nonclinical narrative grounded in ${retrieval[0].source.title}: ${retrieval[0].snippet.slice(0, 400)}`
          : "Repeat-dose toxicology studies in rat and dog (26-week) support the proposed clinical exposure. The NOAEL provides adequate safety margins relative to the recommended human dose. No unexpected target organs of toxicity were identified.",
        provenance: [
          prov({
            ctdSection: sectionId,
            sourceDoc: tox?.source.title ?? "26-Week Toxicology Report",
            sourceId: tox?.source.id ?? "TOX-RPT-12",
            page: 12,
            paragraph: "§9 Conclusions",
          }),
        ],
      },
    ],
    modelVersion: "nonclinical-drafter@2026.08.1",
    abstentions: [],
    sourcesUsed: retrieval.map((r) => r.source.id),
  };
}

export { stabilityTable };
