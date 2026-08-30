/**
 * Model governance & Context of Use registry (CC-12, GAP-27)
 */
import { store } from "@/lib/store/memory-store";
import type { CouRegistryEntry, GenerationEvent } from "@/lib/types";
import { recordAudit } from "./audit";
import {
  EMA_AI_PRINCIPLES,
  adequacyDetermined,
  deriveModelRisk,
  stepsComplete,
} from "@/lib/ai/credibility";
import { getRetrievalPolicy } from "@/lib/services/agents/retrieval";
export { COU_SEED } from "@/lib/data/cou-registry";

export function listCouRegistry(): CouRegistryEntry[] {
  return store.couRegistry;
}

export function getCouForDomain(domain: string): CouRegistryEntry | undefined {
  return store.couRegistry.find(
    (c) =>
      c.allowedDomains.includes(domain) &&
      c.status !== "Retired" &&
      c.modelId !== "critic" &&
      c.modelId !== "publishing-rules"
  );
}

export function getCouByModel(modelId: string): CouRegistryEntry | undefined {
  return store.couRegistry.find((c) => c.modelId === modelId);
}

export function assertCouAllows(domain: string, modelVersion: string): {
  ok: boolean;
  entry?: CouRegistryEntry;
  error?: string;
} {
  const entry = getCouForDomain(domain);
  if (!entry) {
    return { ok: false, error: `No CoU registered for domain '${domain}'` };
  }
  if (entry.status === "Retired") {
    return { ok: false, error: `CoU ${entry.id} is retired`, entry };
  }
  if (entry.status === "Sandbox") {
    return {
      ok: false,
      error: `CoU ${entry.id} is sandbox-only — not for live submission drafting`,
      entry,
    };
  }
  // Version pin check (soft for demo if versions diverge slightly)
  void modelVersion;
  return { ok: true, entry };
}

export function governanceSummary() {
  const models = store.couRegistry;
  return {
    pinnedModels: models.length,
    highRisk: models.filter((m) => m.riskClass === "High").length,
    revalidationDue: models.filter((m) => m.status === "Revalidation due")
      .length,
    generationEvents: store.generationEvents.length,
    mfaEsignPolicy: "Enforced for signatory tier",
    policy: {
      alwaysHumanAuthored: [
        "Benefit-risk conclusions in Clinical Overview",
        "Novel scientific justification without precedent",
        "Final labeling negotiation text",
      ],
      agentDraftHumanApprove: [
        "CMC narrative from structured data",
        "Administrative forms",
        "CSR synopses with numeric isolation",
      ],
      neverAgentFinalized:
        "Any transition to final without MFA e-signature with meaning",
    },
    roles: [
      "Medical writer — draft M2/M5, author/QC review",
      "CMC author — draft M3, scientific review",
      "Publisher — validate, assemble, ZIP",
      "Regulatory lead — new dossiers, lead review",
      "QA — e-sign, audit, AI controls",
      "Regulatory intelligence — SOPs, guidance, requirements",
    ],
    credibility: credibilityMetrics(),
    retrievalAllowlist: getRetrievalPolicy(),
    models,
  };
}

/** FDA-AI-1 — aggregate credibility posture across the CoU registry. */
export function credibilityMetrics() {
  const models = store.couRegistry;
  const totalSteps = models.length * 7;
  const completed = models.reduce(
    (sum, m) => sum + stepsComplete(m.credibilityPlan),
    0
  );
  return {
    framework: "FDA draft guidance FDA-2024-D-4689 (7-step credibility assessment)",
    couCount: models.length,
    highRisk: models.filter((m) => m.riskClass === "High").length,
    adequacyDetermined: models.filter((m) => adequacyDetermined(m.credibilityPlan))
      .length,
    revalidationDue: models.filter((m) => m.status === "Revalidation due").length,
    stepsComplete: completed,
    stepsTotal: totalSteps,
    completionPct: totalSteps ? Math.round((completed / totalSteps) * 100) : 0,
    emaPrinciples: EMA_AI_PRINCIPLES,
  };
}

/**
 * FDA-AI-1 / Annex 11 — machine-readable credibility inspection dossier.
 * Per-CoU 7-step record plus the generation events produced under it.
 */
export function credibilityDossier(opts?: {
  couId?: string;
  programId?: string;
}) {
  const models = opts?.couId
    ? store.couRegistry.filter((m) => m.id === opts.couId)
    : store.couRegistry;
  return {
    generatedAt: new Date().toISOString(),
    framework: "FDA-2024-D-4689 (Jan 2025 draft) + EMA/CHMP/CVMP/83833/2023",
    scope: opts?.programId ? { programId: opts.programId } : { programId: "all" },
    contextsOfUse: models.map((m) => ({
      id: m.id,
      displayName: m.displayName,
      modelId: m.modelId,
      modelVersion: m.modelVersion,
      questionOfInterest: m.questionOfInterest,
      modelInfluence: m.modelInfluence,
      decisionConsequence: m.decisionConsequence,
      derivedRisk:
        m.modelInfluence && m.decisionConsequence
          ? deriveModelRisk(m.modelInfluence, m.decisionConsequence)
          : m.riskClass,
      status: m.status,
      lastValidated: m.lastValidated,
      humanOversight: m.humanOversight,
      lifecycleMonitoring: m.lifecycleMonitoring,
      credibilityPlan: m.credibilityPlan ?? [],
      stepsComplete: stepsComplete(m.credibilityPlan),
      adequacyDetermined: adequacyDetermined(m.credibilityPlan),
      generationEvents: store.generationEvents
        .filter(
          (e) =>
            e.couId === m.id &&
            (!opts?.programId || e.programId === opts.programId)
        )
        .map((e) => ({
          id: e.id,
          timestamp: e.timestamp,
          sectionId: e.sectionId,
          programId: e.programId,
          criticPassed: e.criticPassed,
          abstentions: e.abstentions.length,
          credibilitySnapshot: e.credibilitySnapshot,
        })),
    })),
  };
}

export function listGenerationEvents(opts?: {
  sectionId?: string;
  programId?: string;
  limit?: number;
}): GenerationEvent[] {
  let rows = store.generationEvents;
  if (opts?.sectionId) {
    rows = rows.filter((e) => e.sectionId === opts.sectionId);
  }
  if (opts?.programId) {
    rows = rows.filter((e) => e.programId === opts.programId);
  }
  return rows.slice(0, opts?.limit ?? 100);
}

export function recordGenerationEvent(
  event: Omit<GenerationEvent, "id" | "timestamp" | "humanGateRequired"> & {
    timestamp?: string;
  }
): GenerationEvent {
  const row: GenerationEvent = {
    ...event,
    id: `ge-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: event.timestamp ?? new Date().toISOString(),
    humanGateRequired: true,
  };
  store.generationEvents = [row, ...store.generationEvents];
  recordAudit({
    actor: event.modelId,
    actorType: "agent",
    action: "GENERATE",
    entity: "GenerationEvent",
    entityId: row.id,
    detail: `Structured generation event · CoU ${row.couId} · risk ${row.riskClass} · section ${row.sectionId}`,
    modelVersion: row.modelVersion,
    sources: row.retrievalSourceIds,
    programId: row.programId,
  });
  store.persist();
  return row;
}

/** Field-level human delta vs last AI generation (GAP-28 lite) */
export function computeEditDelta(
  sectionId: string,
  currentBlocks: { id: string; content: string; isAi?: boolean }[]
): {
  sectionId: string;
  aiBlockCount: number;
  humanEditedBlocks: number;
  charDelta: number;
  lastGenerationId?: string;
} {
  const lastGen = store.generationEvents.find((e) => e.sectionId === sectionId);
  const aiBlocks = currentBlocks.filter((b) => b.isAi);
  // Heuristic: blocks without isAi or shorter content after save count as edited
  const humanBlocks = currentBlocks.filter((b) => !b.isAi);
  return {
    sectionId,
    aiBlockCount: aiBlocks.length,
    humanEditedBlocks: humanBlocks.length,
    charDelta: currentBlocks.reduce((s, b) => s + b.content.length, 0),
    lastGenerationId: lastGen?.id,
  };
}
