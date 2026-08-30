/**
 * ARC-01 Orchestrator — LangGraph LLM pipeline
 * Sequences specialist drafting + critic agents (not rule templates).
 */
import { store } from "@/lib/store/memory-store";
import type { AgentActivity, DraftBlock } from "@/lib/types";
import { recordAudit } from "../audit";
import { inferDomain, type DraftDomain } from "@/lib/section-meta";
import { getCouForDomain, recordGenerationEvent } from "../governance";
import { snapshotCredibility } from "@/lib/ai/credibility";
import {
  runLangGraphDraftPipeline,
  type LangGraphPipelineResult,
} from "@/lib/ai/langgraph-pipeline";
import { llmEnabled } from "@/lib/ai/config";
import { draftByDomain } from "./specialists";
import { retrieveForSection } from "./retrieval";
import { runCriticPass, type CriticReport } from "./critic";
import { sopSnapshotForSection } from "../sops";
import { snapshotEffectivePins } from "../regulatory-pins";
import { countWords } from "@/lib/utils";

export interface OrchestrationResult {
  sectionId: string;
  blocks: DraftBlock[];
  critic: CriticReport & {
    unsupportedClaims?: string[];
    recommendedEdits?: string[];
  };
  abstentions: string[];
  modelVersion: string;
  humanGateRequired: true;
  activity: AgentActivity[];
  domain: DraftDomain;
  generationEventId?: string;
  couId?: string;
  llmUsed?: boolean;
  sopVersionsUsed?: ReturnType<typeof sopSnapshotForSection>;
}

function touchActivity(items: AgentActivity[]): void {
  store.setAgentActivity(items);
}

function toActivity(
  items: LangGraphPipelineResult["activity"]
): AgentActivity[] {
  return items.map((a) => ({
    id: a.id,
    agent: a.agent,
    status: a.status,
    section: a.section,
    message: a.message,
    startedAt: a.startedAt,
  }));
}

async function orchestrateWithLangGraph(input: {
  sectionId: string;
  programId: string;
  instruction?: string;
  domain: DraftDomain;
}): Promise<OrchestrationResult> {
  const result = await runLangGraphDraftPipeline({
    sectionId: input.sectionId,
    programId: input.programId,
    domain: input.domain,
    instruction: input.instruction,
  });

  const activity = toActivity(result.activity);
  touchActivity(activity);

  const agentName = `${input.domain} LLM Agent`;

  recordAudit({
    actor: "Orchestrator",
    actorType: "agent",
    action: "GENERATE",
    entity: "Section",
    entityId: input.sectionId,
    detail: `LangGraph plan: retrieve → ${input.domain} LLM draft → LLM critic → human gate`,
    modelVersion: "langgraph-orchestrator@2026.08",
    programId: input.programId,
  });

  recordAudit({
    actor: agentName,
    actorType: "agent",
    action: "GENERATE",
    entity: "Section",
    entityId: input.sectionId,
    detail: `LLM generated ${result.blocks.length} blocks via ${result.modelVersion}; abstentions: ${
      result.abstentions.join("; ") || "none"
    }`,
    modelVersion: result.modelVersion,
    sources: result.sourcesUsed,
    programId: input.programId,
  });

  recordAudit({
    actor: "Verification Agent (LLM)",
    actorType: "agent",
    action: "VERIFY",
    entity: "Section",
    entityId: input.sectionId,
    detail: `LLM critic ${result.critic.passed ? "PASSED" : "FLAGGED"} · confidence ${
      result.critic.overallConfidence
    } · ${result.critic.findings.length} findings`,
    modelVersion: result.critic.modelVersion,
    sources: result.sourcesUsed,
    programId: input.programId,
  });

  store.draftBlocks[input.sectionId] = result.blocks;
  const nextStatus =
    result.abstentions.length || !result.critic.passed ? "flagged" : "drafting";
  store.sectionStatus[input.sectionId] = nextStatus;
  store.syncLeafStatus(input.sectionId, nextStatus);

  const cou = getCouForDomain(input.domain);
  const generationEvent = recordGenerationEvent({
    programId: input.programId,
    sectionId: input.sectionId,
    domain: input.domain,
    modelId: result.modelVersion,
    modelVersion: result.modelVersion,
    couId: cou?.id ?? "cou-unknown",
    riskClass: cou?.riskClass ?? "High",
    instruction: input.instruction,
    retrievalSourceIds: result.sourcesUsed,
    blockCount: result.blocks.length,
    abstentions: result.abstentions,
    criticPassed: result.critic.passed,
    criticFindings: result.critic.findings.length,
    rawOutputSummary: result.blocks
      .filter((b) => b.type === "narrative" || b.type === "flag")
      .map((b) => b.content.slice(0, 120))
      .join(" | ")
      .slice(0, 500),
    generatedWordCount: countWords(
      result.blocks.map((b) => b.content ?? "").join(" ")
    ),
    sopVersionsUsed: sopSnapshotForSection(input.sectionId),
    regulatoryPinsUsed: snapshotEffectivePins(),
    credibilitySnapshot: snapshotCredibility(cou),
  });

  store.persist();

  return {
    sectionId: input.sectionId,
    blocks: result.blocks,
    critic: {
      passed: result.critic.passed,
      findings: result.critic.findings,
      overallConfidence: result.critic.overallConfidence,
      modelVersion: result.critic.modelVersion,
      unsupportedClaims: result.critic.unsupportedClaims,
      recommendedEdits: result.critic.recommendedEdits,
    },
    abstentions: result.abstentions,
    modelVersion: result.modelVersion,
    humanGateRequired: true,
    activity,
    domain: input.domain,
    generationEventId: generationEvent.id,
    couId: generationEvent.couId,
    llmUsed: true,
    sopVersionsUsed: generationEvent.sopVersionsUsed,
  };
}

/** Deterministic fallback if API key missing or LLM call fails */
async function orchestrateDeterministicFallback(input: {
  sectionId: string;
  programId: string;
  instruction?: string;
  domain: DraftDomain;
  reason: string;
}): Promise<OrchestrationResult> {
  const { sectionId, programId, instruction, domain, reason } = input;
  const now = new Date().toISOString();
  const activity: AgentActivity[] = [
    {
      id: "ag-orch",
      agent: "Orchestrator",
      status: "running",
      section: sectionId,
      message: `Fallback template path (${reason})`,
      startedAt: now,
    },
  ];
  touchActivity(activity);

  const retrieval = retrieveForSection(sectionId, instruction, programId);
  activity.push({
    id: "ag-ret",
    agent: "Retrieval Layer",
    status: "complete",
    section: sectionId,
    message: `Hits: ${retrieval.map((r) => r.source.id).join(", ") || "none"}`,
    startedAt: now,
  });

  if (!retrieval.length) {
    const empty: DraftBlock[] = [
      {
        id: `abstain-${Date.now()}`,
        type: "flag",
        isAi: true,
        confidence: "abstain",
        flagged: true,
        flagReason: "CC-04 abstention — empty retrieval",
        content:
          "No allow-listed sources available. Agent abstained from drafting.",
      },
    ];
    store.draftBlocks[sectionId] = empty;
    store.sectionStatus[sectionId] = "flagged";
    store.syncLeafStatus(sectionId, "flagged");
    activity[0].status = "complete";
    touchActivity(activity);
    return {
      sectionId,
      blocks: empty,
      critic: {
        passed: false,
        findings: [],
        overallConfidence: "abstain",
        modelVersion: "critic-fallback",
      },
      abstentions: ["No sources"],
      modelVersion: "template-fallback",
      humanGateRequired: true,
      activity,
      domain,
      llmUsed: false,
    };
  }

  const draft = draftByDomain(domain, sectionId, retrieval, instruction);
  const critic = runCriticPass(draft.blocks, retrieval);
  store.draftBlocks[sectionId] = draft.blocks;
  const nextStatus =
    draft.abstentions.length || !critic.passed ? "flagged" : "drafting";
  store.sectionStatus[sectionId] = nextStatus;
  store.syncLeafStatus(sectionId, nextStatus);

  activity.push({
    id: "ag-spec",
    agent: `${domain} Agent (fallback)`,
    status: draft.abstentions.length ? "waiting_human" : "complete",
    section: sectionId,
    message: `Template draft · ${reason}`,
    startedAt: new Date().toISOString(),
  });
  activity.push({
    id: "ag-crit",
    agent: "Verification Agent",
    status: critic.passed ? "complete" : "waiting_human",
    section: sectionId,
    message: critic.passed ? "Critic pass complete" : "Critic flagged issues",
    startedAt: new Date().toISOString(),
  });
  activity[0].status = "complete";
  touchActivity(activity);

  recordAudit({
    actor: "Orchestrator",
    actorType: "agent",
    action: "FLAG",
    entity: "Section",
    entityId: sectionId,
    detail: `Used deterministic fallback: ${reason}`,
    modelVersion: "template-fallback",
    programId,
  });

  const cou = getCouForDomain(domain);
  const generationEvent = recordGenerationEvent({
    programId,
    sectionId,
    domain,
    modelId: "template-fallback",
    modelVersion: draft.modelVersion,
    couId: cou?.id ?? "cou-unknown",
    riskClass: cou?.riskClass ?? "High",
    instruction,
    retrievalSourceIds: draft.sourcesUsed,
    blockCount: draft.blocks.length,
    abstentions: draft.abstentions,
    criticPassed: critic.passed,
    criticFindings: critic.findings.length,
    rawOutputSummary: `FALLBACK: ${reason}`,
    generatedWordCount: countWords(
      draft.blocks.map((b) => b.content ?? "").join(" ")
    ),
    sopVersionsUsed: sopSnapshotForSection(sectionId),
    regulatoryPinsUsed: snapshotEffectivePins(),
    credibilitySnapshot: snapshotCredibility(cou),
  });
  store.persist();

  return {
    sectionId,
    blocks: draft.blocks,
    critic,
    abstentions: draft.abstentions,
    modelVersion: draft.modelVersion,
    humanGateRequired: true,
    activity,
    domain,
    generationEventId: generationEvent.id,
    couId: generationEvent.couId,
    llmUsed: false,
    sopVersionsUsed: generationEvent.sopVersionsUsed,
  };
}

export async function orchestrateDraft(input: {
  sectionId: string;
  programId?: string;
  instruction?: string;
  domain?: DraftDomain;
}): Promise<OrchestrationResult> {
  const sectionId = input.sectionId;
  const programId = input.programId ?? "prg-nx-401";
  const domain = input.domain ?? inferDomain(sectionId);

  if (!llmEnabled()) {
    return orchestrateDeterministicFallback({
      sectionId,
      programId,
      instruction: input.instruction,
      domain,
      reason: "OPENAI_API_KEY not configured",
    });
  }

  try {
    return await orchestrateWithLangGraph({
      sectionId,
      programId,
      instruction: input.instruction,
      domain,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[orchestrateDraft] LangGraph/LLM failed:", message);
    return orchestrateDeterministicFallback({
      sectionId,
      programId,
      instruction: input.instruction,
      domain,
      reason: `LLM error: ${message.slice(0, 200)}`,
    });
  }
}

export function getAgentActivity(): AgentActivity[] {
  return store.agentActivity;
}
