/**
 * FDA AI credibility framework (Docket FDA-2024-D-4689, Jan 2025 draft).
 * Risk-based credibility assessment for an AI model within a Context of Use (COU).
 * Also carries EMA-AI-1 (reflection paper) human-oversight principles.
 */
import type {
  CouRegistryEntry,
  CredibilitySnapshot,
  CredibilityStep,
  RiskLevel,
} from "@/lib/types";

/** The 7 credibility-assessment steps, in order (FDA-AI-1). */
export const CREDIBILITY_STEP_NAMES: Record<CredibilityStep["step"], string> = {
  1: "Define the question of interest",
  2: "Define the Context of Use (COU)",
  3: "Assess AI model risk (influence \u00d7 consequence)",
  4: "Develop a credibility assessment plan",
  5: "Execute the plan",
  6: "Document results and deviations",
  7: "Determine model adequacy for the COU",
};

const SCORE: Record<RiskLevel, number> = { High: 3, Medium: 2, Low: 1 };

/**
 * FDA-AI-1 step 3 — model risk is a function of model influence (contribution of
 * the AI output relative to other evidence) and decision consequence (severity if
 * the decision is wrong). Matrix is intentionally conservative on high consequence.
 */
export function deriveModelRisk(
  influence: RiskLevel,
  consequence: RiskLevel
): RiskLevel {
  const i = SCORE[influence];
  const c = SCORE[consequence];
  // High only when both are elevated; single High with Low other caps at Medium.
  if (i === 3 && c >= 2) return "High";
  if (c === 3 && i >= 2) return "High";
  const sum = i + c;
  if (sum >= 4) return "Medium";
  return "Low";
}

/** Build a default 7-step plan; statuses reflect the CoU validation status. */
export function buildCredibilityPlan(
  status: CouRegistryEntry["status"],
  overrides?: Partial<Record<CredibilityStep["step"], Partial<CredibilityStep>>>
): CredibilityStep[] {
  const completeThroughByStatus: Record<CouRegistryEntry["status"], number> = {
    Validated: 7,
    "Revalidation due": 5,
    Sandbox: 3,
    Retired: 2,
  };
  const completeThrough = completeThroughByStatus[status];
  const statusFor = (step: number): CredibilityStep["status"] => {
    if (step <= completeThrough) return "complete";
    if (step === completeThrough + 1) return "in-progress";
    return "not-started";
  };
  return ([1, 2, 3, 4, 5, 6, 7] as CredibilityStep["step"][]).map((step) => {
    const base: CredibilityStep = {
      step,
      name: CREDIBILITY_STEP_NAMES[step],
      status: statusFor(step),
    };
    return { ...base, ...overrides?.[step] };
  });
}

export function stepsComplete(plan: CredibilityStep[] | undefined): number {
  return (plan ?? []).filter((s) => s.status === "complete").length;
}

/** Step 7 is the adequacy determination. */
export function adequacyDetermined(plan: CredibilityStep[] | undefined): boolean {
  return (plan ?? []).some((s) => s.step === 7 && s.status === "complete");
}

/** Snapshot the CoU credibility state for a generation event (AI-06). */
export function snapshotCredibility(
  entry: CouRegistryEntry | undefined
): CredibilitySnapshot | undefined {
  if (!entry) return undefined;
  const influence = entry.modelInfluence ?? "High";
  const consequence = entry.decisionConsequence ?? "High";
  return {
    couId: entry.id,
    modelInfluence: influence,
    decisionConsequence: consequence,
    derivedRisk: deriveModelRisk(influence, consequence),
    stepsComplete: stepsComplete(entry.credibilityPlan),
    totalSteps: 7,
    adequacyDetermined: adequacyDetermined(entry.credibilityPlan),
  };
}

/** EMA-AI-1 (reflection paper) principles surfaced in governance. */
export const EMA_AI_PRINCIPLES: { key: string; label: string; howMet: string }[] = [
  {
    key: "human-oversight",
    label: "Human oversight",
    howMet: "No draft reaches final without qualified human e-signature (M2-25/CC-07).",
  },
  {
    key: "data-governance",
    label: "Data governance",
    howMet: "Retrieval restricted to allow-listed corpora; no open-web sources.",
  },
  {
    key: "technical-robustness",
    label: "Technical robustness",
    howMet: "Independent critic pass + numeric grounding lint + content-conformance gate.",
  },
  {
    key: "transparency",
    label: "Transparency & documentation",
    howMet: "Per-generation events + AI disclosure manifest in the exported package.",
  },
  {
    key: "traceability",
    label: "Traceability",
    howMet: "Provenance to source page/char span; SOP + regulatory pins captured at generate time.",
  },
];
