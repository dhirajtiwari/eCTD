import type { CouRegistryEntry, RiskLevel } from "../types";
import { buildCredibilityPlan, deriveModelRisk } from "../ai/credibility";

type CouSeedInput = Omit<CouRegistryEntry, "riskClass" | "credibilityPlan"> & {
  modelInfluence: RiskLevel;
  decisionConsequence: RiskLevel;
};

/** Build a CoU entry with riskClass derived from influence x consequence (FDA-AI-1 step 3). */
function makeCou(input: CouSeedInput): CouRegistryEntry {
  return {
    ...input,
    riskClass: deriveModelRisk(input.modelInfluence, input.decisionConsequence),
    credibilityPlan: buildCredibilityPlan(input.status),
  };
}

export const COU_SEED: CouRegistryEntry[] = [
  makeCou({
    id: "cou-cmc",
    modelId: "cmc-drafter",
    modelVersion: "2026.08.1",
    displayName: "CMC Drafting Agent",
    contextOfUse:
      "Draft Module 3 narrative from allow-listed data-room sources; numeric tables programmatic only",
    questionOfInterest:
      "Does the Module 3 narrative faithfully describe quality/stability data without introducing unsupported claims?",
    modelInfluence: "High",
    decisionConsequence: "High",
    humanOversight: "CMC author scientific review + signatory e-sign before final",
    lifecycleMonitoring:
      "Quarterly regression on reg-cmc suite; numeric-lint drift review on data-room refresh",
    status: "Validated",
    lastValidated: "2026-08-01",
    regressionSuiteId: "reg-cmc-v12",
    allowedDomains: ["cmc"],
    humanApprovalRequired: true,
  }),
  makeCou({
    id: "cou-summaries",
    modelId: "summaries",
    modelVersion: "2026.08.1",
    displayName: "Summaries Agent",
    contextOfUse:
      "Draft Module 2 overviews synthesizing M3/M4/M5 only; no novel claims",
    questionOfInterest:
      "Do Module 2 overviews accurately synthesize underlying M3/M4/M5 content and remain traceable to it?",
    modelInfluence: "High",
    decisionConsequence: "High",
    humanOversight: "Medical writer QC + lead review + signatory e-sign",
    lifecycleMonitoring: "M2->M3-5 traceability checks each generation; reg-sum regression",
    status: "Validated",
    lastValidated: "2026-08-01",
    regressionSuiteId: "reg-sum-v8",
    allowedDomains: ["summaries"],
    humanApprovalRequired: true,
  }),
  makeCou({
    id: "cou-critic",
    modelId: "critic",
    modelVersion: "2026.07.4",
    displayName: "Verification / Critic Agent",
    contextOfUse:
      "Independent verification of drafted output against retrieval set (CC-06)",
    questionOfInterest:
      "Are drafted claims supported by the allow-listed retrieval set, and are unsupported claims flagged?",
    modelInfluence: "Medium",
    decisionConsequence: "Medium",
    humanOversight: "Advisory to human reviewer; does not finalize content",
    lifecycleMonitoring: "reg-crit regression; false-negative sampling by QA",
    status: "Validated",
    lastValidated: "2026-07-15",
    regressionSuiteId: "reg-crit-v5",
    allowedDomains: ["cmc", "summaries", "clinical", "nonclinical", "admin"],
    humanApprovalRequired: true,
  }),
  makeCou({
    id: "cou-admin",
    modelId: "admin-drafter",
    modelVersion: "2026.06.2",
    displayName: "Admin Drafting Agent",
    contextOfUse: "Module 1 forms and cover letters from RIM structured data",
    questionOfInterest:
      "Are Module 1 administrative artifacts populated correctly from structured RIM data?",
    modelInfluence: "Low",
    decisionConsequence: "Medium",
    humanOversight: "Regulatory operations review before inclusion",
    lifecycleMonitoring: "reg-adm regression; revalidation overdue as of last cycle",
    status: "Revalidation due",
    lastValidated: "2026-06-20",
    regressionSuiteId: "reg-adm-v3",
    allowedDomains: ["admin"],
    humanApprovalRequired: true,
  }),
  makeCou({
    id: "cou-clinical",
    modelId: "clinical-drafter",
    modelVersion: "2026.08.1",
    displayName: "Clinical Drafting Agent",
    contextOfUse:
      "CSR synopses and integrated summaries from CDISC/CSR sources with table isolation",
    questionOfInterest:
      "Do clinical narratives report efficacy/safety exactly as in the CSR/ADaM sources without inventing statistics?",
    modelInfluence: "High",
    decisionConsequence: "High",
    humanOversight: "Medical writer + clinical reviewer + signatory e-sign",
    lifecycleMonitoring: "Numeric-lint on every generation; reg-clin regression",
    status: "Validated",
    lastValidated: "2026-08-05",
    regressionSuiteId: "reg-clin-v4",
    allowedDomains: ["clinical"],
    humanApprovalRequired: true,
  }),
  makeCou({
    id: "cou-nonclinical",
    modelId: "nonclinical-drafter",
    modelVersion: "2026.08.1",
    displayName: "Nonclinical Drafting Agent",
    contextOfUse: "Toxicology/pharmacology narratives from study reports",
    questionOfInterest:
      "Do nonclinical narratives faithfully summarize study reports (NOAEL, findings) without overstatement?",
    modelInfluence: "Medium",
    decisionConsequence: "High",
    humanOversight: "Nonclinical reviewer + signatory e-sign",
    lifecycleMonitoring: "reg-nonclin regression; endpoint grounding review",
    status: "Validated",
    lastValidated: "2026-08-05",
    regressionSuiteId: "reg-nonclin-v2",
    allowedDomains: ["nonclinical"],
    humanApprovalRequired: true,
  }),
  makeCou({
    id: "cou-publish",
    modelId: "publishing-rules",
    modelVersion: "2026.08",
    displayName: "Technical Publishing Agent",
    contextOfUse:
      "Deterministic XML backbone, validation rules, package assembly (not LLM)",
    questionOfInterest:
      "Is the eCTD backbone/package assembled to spec (deterministic, non-generative)?",
    modelInfluence: "Low",
    decisionConsequence: "Medium",
    humanOversight: "Publisher validates and assembles; deterministic, no generative output",
    lifecycleMonitoring: "reg-pub regression against schema fixtures",
    status: "Validated",
    lastValidated: "2026-08-10",
    regressionSuiteId: "reg-pub-v9",
    allowedDomains: ["publishing"],
    humanApprovalRequired: true,
  }),
];
