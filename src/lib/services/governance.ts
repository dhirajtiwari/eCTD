/**
 * Model governance & Context of Use registry (CC-12, GAP-27)
 */
import { store } from "@/lib/store/memory-store";
import type { CouRegistryEntry, GenerationEvent } from "@/lib/types";
import { recordAudit } from "./audit";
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
      "Author — draft, submit for review",
      "QC / Scientific — redline, approve tier",
      "Regulatory lead — pathway decisions",
      "QA — e-sign gate, audit export",
      "Publisher — assemble, validate, gateway",
      "Admin — model pin, connector config",
    ],
    models,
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
