/**
 * Specialist drafting agents for CTD domains (M2-06..10).
 * Deterministic templates with provenance — GxP-demo safe (no free-form LLM).
 */
import type { Confidence, DraftBlock, ProvenanceRef } from "@/lib/types";
import type { DraftDomain } from "@/lib/section-meta";
import { sectionTitle } from "@/lib/section-meta";
import { hitText, type RetrievalHit } from "./retrieval";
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
        ? `Draft labeling is aligned to the product identification in ${retrieval[0]?.source.title ?? "the data room"}. ${hitText(retrieval[0]).slice(0, 500)}`
        : `Administrative content for this sequence is grounded in ${rim?.source.title ?? retrieval[0]?.source.title ?? "the application record"}. ${hitText(rim ?? cov ?? retrieval[0]).slice(0, 700)}`,
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: rim?.source.title ?? retrieval[0]?.source.title ?? "Application record",
          sourceId: rim?.source.id ?? retrieval[0]?.source.id ?? "UNKNOWN",
          page: rim?.page ?? 1,
          snippet: hitText(rim ?? retrieval[0]).slice(0, 240),
        }),
        ...(cov
          ? [
              prov({
                ctdSection: sectionId,
                sourceDoc: cov.source.title,
                sourceId: cov.source.id,
                page: cov.page ?? 1,
                snippet: hitText(cov).slice(0, 240),
              }),
            ]
          : []),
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
        ? `Clinical overview grounded in ${csr?.source.title ?? retrieval[0]?.source.title ?? "CSR sources"}: ${hitText(csr ?? retrieval[0]).slice(0, 900)}`
        : `Quality summary grounded in ${qos?.source.title ?? retrieval[0]?.source.title ?? "Module 3 sources"}: ${hitText(qos ?? retrieval[0]).slice(0, 900)}`,
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: isClinical
            ? csr?.source.title ?? retrieval[0]?.source.title ?? "CSR"
            : qos?.source.title ?? retrieval[0]?.source.title ?? "Module 3 index",
          sourceId: isClinical
            ? csr?.source.id ?? retrieval[0]?.source.id ?? "UNKNOWN"
            : qos?.source.id ?? retrieval[0]?.source.id ?? "UNKNOWN",
          page: (isClinical ? csr?.page : qos?.page) ?? 1,
          snippet: hitText((isClinical ? csr : qos) ?? retrieval[0]).slice(0, 240),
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
          sourceDoc: qos?.source.title ?? "Stability source",
          sourceId: qos?.source.id ?? retrieval[0]?.source.id ?? "UNKNOWN",
          page: qos?.page ?? 14,
          snippet: hitText(qos ?? retrieval[0]).slice(0, 240),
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
        : `Study narrative grounded in ${csr?.source.title ?? retrieval[0]?.source.title ?? "CSR"}: ${hitText(csr ?? retrieval[0]).slice(0, 900)}`,
      provenance: [
        prov({
          ctdSection: sectionId,
          sourceDoc: csr?.source.title ?? retrieval[0]?.source.title ?? "CSR",
          sourceId: csr?.source.id ?? retrieval[0]?.source.id ?? "UNKNOWN",
          page: csr?.page ?? 1,
          snippet: hitText(csr ?? retrieval[0]).slice(0, 240),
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
          sourceDoc: adam?.source.title ?? csr?.source.title ?? "ADaM / CSR",
          sourceId: adam?.source.id ?? csr?.source.id ?? retrieval[0]?.source.id ?? "UNKNOWN",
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
        content: `Nonclinical narrative grounded in ${tox?.source.title ?? retrieval[0]?.source.title ?? "toxicology reports"}: ${hitText(tox ?? retrieval[0]).slice(0, 900)}`,
        provenance: [
          prov({
            ctdSection: sectionId,
            sourceDoc: tox?.source.title ?? retrieval[0]?.source.title ?? "Toxicology report",
            sourceId: tox?.source.id ?? retrieval[0]?.source.id ?? "UNKNOWN",
            page: tox?.page ?? 1,
            snippet: hitText(tox ?? retrieval[0]).slice(0, 240),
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
