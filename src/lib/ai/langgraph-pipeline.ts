/**
 * LangGraph agentic drafting pipeline
 * plan → retrieve → draft (LLM) → critic (LLM) → assemble blocks
 */
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { DraftBlock, Confidence, ProvenanceRef } from "@/lib/types";
import type { DraftDomain } from "@/lib/section-meta";
import { sectionTitle } from "@/lib/section-meta";
import {
  formatRetrievalForPrompt,
  productEvidenceText,
  retrieveForSection,
  type RetrievalHit,
} from "@/lib/services/agents/retrieval";
import { stabilityTable } from "@/lib/data/mock";
import { getProgram } from "@/lib/services/programs";
import { listRequirements } from "@/lib/services/requirements";
import type { Region, RequirementUnit } from "@/lib/types";
import {
  createChatModel,
  getCriticModelName,
  getDraftModelName,
} from "./config";
import {
  CriticLLMSchema,
  SpecialistDraftSchema,
  type CriticLLM,
  type SpecialistDraftLLM,
} from "./schemas";
import {
  buildCriticSystemPrompt,
  buildCriticUserPrompt,
  buildDraftUserPrompt,
  domainSystemPrompt,
} from "./prompts";
import { resolveProvenance } from "@/lib/services/provenance";
import { lintNumericClaims } from "@/lib/services/numeric-lint";

export interface PipelineActivity {
  id: string;
  agent: string;
  status: "running" | "waiting_human" | "complete" | "abstained" | "failed";
  section: string;
  message: string;
  startedAt: string;
}

export interface LangGraphPipelineResult {
  sectionId: string;
  domain: DraftDomain;
  blocks: DraftBlock[];
  abstentions: string[];
  modelVersion: string;
  criticModelVersion: string;
  critic: {
    passed: boolean;
    findings: { blockId: string; severity: "pass" | "warn" | "fail"; message: string }[];
    overallConfidence: Confidence;
    modelVersion: string;
    unsupportedClaims?: string[];
    recommendedEdits?: string[];
  };
  activity: PipelineActivity[];
  sourcesUsed: string[];
  rawLlmDraft?: SpecialistDraftLLM;
  llmUsed: true;
}

const GraphState = Annotation.Root({
  sectionId: Annotation<string>,
  programId: Annotation<string>,
  domain: Annotation<DraftDomain>,
  instruction: Annotation<string | undefined>,
  planNote: Annotation<string>,
  retrieval: Annotation<RetrievalHit[]>,
  llmDraft: Annotation<SpecialistDraftLLM | undefined>,
  critic: Annotation<CriticLLM | undefined>,
  blocks: Annotation<DraftBlock[]>,
  abstentions: Annotation<string[]>,
  sourcesUsed: Annotation<string[]>,
  modelVersion: Annotation<string>,
  criticModelVersion: Annotation<string>,
  activity: Annotation<PipelineActivity[]>,
  error: Annotation<string | undefined>,
});

type S = typeof GraphState.State;

function pushActivity(
  activity: PipelineActivity[],
  item: Omit<PipelineActivity, "startedAt"> & { startedAt?: string }
): PipelineActivity[] {
  return [
    ...activity,
    {
      ...item,
      startedAt: item.startedAt ?? new Date().toISOString(),
    },
  ];
}

function programRegions(programId: string): Region[] {
  return getProgram(programId)?.regions ?? ["FDA"];
}

function requirementsForDraft(
  sectionId: string,
  programId: string
): RequirementUnit[] {
  const program = getProgram(programId);
  return listRequirements({
    ctdSection: sectionId,
    status: "published",
    regions: program?.regions,
    submissionType: program?.submissionType,
  }).slice(0, 22);
}

function formatRequirements(reqs: RequirementUnit[]): string {
  if (!reqs.length) {
    return "(no published requirement units mapped to this section and region)";
  }
  return reqs
    .map(
      (r) =>
        `[${r.id}] ${r.obligation.toUpperCase()} · ${r.authority} · ${r.source} ${r.sourceParagraph}
CTD ${r.ctdSection}${r.regionalM1 ? ` · regional M1 ${r.regionalM1}` : ""}
${r.text}`
    )
    .join("\n\n");
}

function programContext(programId: string): string {
  const p = getProgram(programId);
  if (!p) return `programId=${programId}`;
  return [
    `code=${p.code}`,
    `name=${p.name}`,
    `molecule=${p.molecule}`,
    `indication=${p.indication}`,
    `pathway=${p.pathway}`,
    `submissionType=${p.submissionType}`,
    `sequence=${p.sequence}`,
    `ectdVersion=${p.ectdVersion}`,
    `regions=${p.regions.join(",")}`,
    p.studyId ? `studyId=${p.studyId}` : "",
    `dueDate=${p.dueDate}`,
    p.plannedSubmitDate ? `plannedSubmitDate=${p.plannedSubmitDate}` : "",
    p.focusModule ? `focusModule=${p.focusModule}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function mapProvenance(
  sectionId: string,
  retrieval: RetrievalHit[],
  items: SpecialistDraftLLM["paragraphs"][0]["provenance"],
  blockId?: string
): ProvenanceRef[] {
  const byId = new Map(retrieval.map((h) => [h.source.id, h.source]));

  return items.map((p) => {
    const src = byId.get(p.sourceId);
    const chunkPage = retrieval.find((h) => h.source.id === p.sourceId)?.page;
    const base: ProvenanceRef = {
      id: uid("prov"),
      ctdSection: sectionId,
      sourceDoc: src?.title ?? p.sourceId,
      sourceId: p.sourceId,
      page: p.page ?? chunkPage ?? undefined,
      paragraph: p.paragraph ?? undefined,
      datasetId: p.datasetId ?? undefined,
      confidence: p.confidence as Confidence,
      snippet: p.quote || undefined,
      claimText: p.claimSupported || undefined,
      blockId,
    };
    return resolveProvenance(base, {
      claimText: p.claimSupported || undefined,
      blockId,
    });
  });
}

function assembleBlocks(
  sectionId: string,
  retrieval: RetrievalHit[],
  draft: SpecialistDraftLLM
): { blocks: DraftBlock[]; abstentions: string[] } {
  const blocks: DraftBlock[] = [
    {
      id: uid("bh"),
      type: "heading",
      content: draft.sectionHeading || `${sectionId} ${sectionTitle(sectionId)}`,
      isAi: false,
    },
  ];
  const abstentions = draft.abstentions.map((a) => a.reason);

  if (draft.executiveLead?.trim()) {
    const leadId = uid("blead");
    const firstProv = draft.paragraphs[0]?.provenance ?? [];
    if (firstProv.length) {
      blocks.push({
        id: leadId,
        type: "narrative",
        content: `*${draft.executiveLead.trim()}*`,
        isAi: true,
        confidence: "high",
        provenance: mapProvenance(sectionId, retrieval, firstProv, leadId),
      });
    } else {
      abstentions.push("Executive lead withheld — no provenance");
      blocks.push({
        id: uid("bf"),
        type: "flag",
        content: `Executive lead withheld (ungrounded): ${draft.executiveLead.trim()}`,
        isAi: true,
        confidence: "abstain",
        flagged: true,
        flagReason: "CC-01 fail-closed — no fallback provenance",
      });
    }
  }

  for (const para of draft.paragraphs) {
    const blockId = uid("bn");
    const provenance = mapProvenance(
      sectionId,
      retrieval,
      para.provenance,
      blockId
    );
    const weaklyMatched =
      provenance.length > 0 &&
      provenance.every((p) => (p.matchScore ?? 0) < 0.4);
    if (weaklyMatched) {
      blocks.push({
        id: blockId,
        type: "narrative",
        content: para.markdown,
        isAi: true,
        confidence: "low",
        flagged: true,
        flagReason: "Quote did not match source text (CONTENT-08)",
        provenance,
      });
    } else {
      blocks.push({
        id: blockId,
        type: "narrative",
        content: para.markdown,
        isAi: true,
        confidence: para.confidence,
        provenance,
      });
    }
  }

  if (draft.includeProgrammaticTable) {
    const lims =
      retrieval.find((r) => r.source.id === "LIMS-STAB-4421") ??
      retrieval.find((r) => r.source.system === "LIMS") ??
      retrieval[0];
    const tableId = uid("bt");
    const tableProv = resolveProvenance(
      {
        id: uid("prov"),
        ctdSection: sectionId,
        sourceDoc: lims?.source.title ?? "Validated dataset",
        sourceId: lims?.source.id ?? retrieval[0]?.source.id ?? "UNKNOWN",
        datasetId: "STAB_LT_18M",
        confidence: "high",
        snippet:
          "Dataset ID: STAB_LT_18M\nProgrammatic table source. Values rendered via numeric pipeline (CC-03)",
        claimText: draft.tableCaption?.trim() || "Stability table",
        blockId: tableId,
      },
      { claimText: "STAB_LT_18M", blockId: tableId }
    );
    blocks.push({
      id: tableId,
      type: "table",
      content: draft.tableCaption?.trim() || "TABLE_PROGRAMMATIC_VALIDATED",
      isAi: false,
      confidence: "high",
      provenance: [tableProv],
    });
    // Ensure table data path remains non-LLM
    void stabilityTable;
  }

  for (const a of draft.abstentions) {
    blocks.push({
      id: uid("bf"),
      type: "flag",
      content: a.claimAttempted
        ? `${a.reason}\n\nClaim withheld: ${a.claimAttempted}`
        : a.reason,
      isAi: true,
      confidence: "abstain",
      flagged: true,
      flagReason: "Insufficient source support (CC-04) — LLM abstention",
    });
  }

  return { blocks, abstentions };
}

async function planNode(state: S): Promise<Partial<S>> {
  const title = sectionTitle(state.sectionId);
  const regions = programRegions(state.programId);
  const planNote = `LangGraph plan: retrieve chunked allow-listed sources → ${state.domain} specialist (LLM ${getDraftModelName()}, ${regions.join("/")}) → critic (LLM ${getCriticModelName()}) → human gate. Section ${state.sectionId} ${title}.`;
  return {
    planNote,
    modelVersion: getDraftModelName(),
    criticModelVersion: getCriticModelName(),
    activity: pushActivity(state.activity, {
      id: "ag-orch",
      agent: "Orchestrator",
      status: "running",
      section: state.sectionId,
      message: planNote,
    }),
  };
}

async function retrieveNode(state: S): Promise<Partial<S>> {
  const retrieval = retrieveForSection(
    state.sectionId,
    state.instruction,
    state.programId
  );
  return {
    retrieval,
    sourcesUsed: retrieval.map((r) => r.source.id),
    activity: pushActivity(state.activity, {
      id: "ag-ret",
      agent: "Retrieval Layer",
      status: "complete",
      section: state.sectionId,
      message:
        retrieval.length > 0
          ? `Allow-listed chunks: ${retrieval.length} from ${[...new Set(retrieval.map((r) => r.source.id))].join(", ")}`
          : "No sources — will abstain",
    }),
  };
}

async function draftNode(state: S): Promise<Partial<S>> {
  if (!state.retrieval.length) {
    const blocks: DraftBlock[] = [
      {
        id: uid("abs"),
        type: "flag",
        content:
          "No allow-listed sources available for this section. LLM pipeline abstained from drafting.",
        isAi: true,
        confidence: "abstain",
        flagged: true,
        flagReason: "CC-04 abstention — empty retrieval",
      },
    ];
    return {
      blocks,
      abstentions: ["No sources"],
      activity: pushActivity(state.activity, {
        id: "ag-spec",
        agent: `${state.domain} LLM Agent`,
        status: "abstained",
        section: state.sectionId,
        message: "Abstain — empty retrieval set",
      }),
    };
  }

  const model = createChatModel({
    model: getDraftModelName(),
    temperature: 0.25,
    maxTokens: 6000,
  });
  const structured = model.withStructuredOutput(SpecialistDraftSchema, {
    name: "ectd_specialist_draft",
  });

  const regions = programRegions(state.programId);
  const reqs = requirementsForDraft(state.sectionId, state.programId);
  const sourcesBlock = formatRetrievalForPrompt(state.retrieval);
  const llmDraft = await structured.invoke([
    new SystemMessage(domainSystemPrompt(state.domain, regions)),
    new HumanMessage(
      buildDraftUserPrompt({
        sectionId: state.sectionId,
        title: sectionTitle(state.sectionId),
        domain: state.domain,
        instruction: state.instruction,
        sourcesBlock,
        programContext: programContext(state.programId),
        requirementsBlock: formatRequirements(reqs),
        regions,
      })
    ),
  ]);

  const { blocks, abstentions } = assembleBlocks(
    state.sectionId,
    state.retrieval,
    llmDraft
  );

  return {
    llmDraft,
    blocks,
    abstentions,
    sourcesUsed: [
      ...new Set([
        ...state.sourcesUsed,
        ...llmDraft.paragraphs.flatMap((p) =>
          p.provenance.map((x) => x.sourceId)
        ),
      ]),
    ],
    activity: pushActivity(state.activity, {
      id: "ag-spec",
      agent: `${state.domain} LLM Agent`,
      status: abstentions.length ? "waiting_human" : "complete",
      section: state.sectionId,
      message: abstentions.length
        ? `LLM draft ready · ${blocks.length} blocks · ${abstentions.length} abstention(s) · ${getDraftModelName()}`
        : `LLM draft ready · ${blocks.length} blocks · ${getDraftModelName()}`,
    }),
  };
}

async function verifyNode(state: S): Promise<Partial<S>> {
  if (!state.blocks.length || !state.retrieval.length) {
    return {
      critic: {
        passed: false,
        overallConfidence: "abstain",
        findings: [
          {
            severity: "fail",
            message: "No draft/sources to verify",
            relatedSourceIds: null,
          },
        ],
        unsupportedClaims: [],
        recommendedEdits: null,
      },
      activity: pushActivity(state.activity, {
        id: "ag-crit",
        agent: "Verification Agent (LLM)",
        status: "waiting_human",
        section: state.sectionId,
        message: "Critic skipped — nothing to verify",
      }),
    };
  }

  const model = createChatModel({
    model: getCriticModelName(),
    temperature: 0,
    maxTokens: 2000,
  });
  const structured = model.withStructuredOutput(CriticLLMSchema, {
    name: "ectd_critic_report",
  });

  const draftMarkdown = state.blocks
    .map((b) => {
      if (b.type === "heading") return `# ${b.content}`;
      if (b.type === "table") return `[PROGRAMMATIC TABLE: ${b.content}]`;
      if (b.type === "flag") return `> ABSTENTION: ${b.content}`;
      return b.content;
    })
    .join("\n\n");

  const regions = programRegions(state.programId);
  const reqs = requirementsForDraft(state.sectionId, state.programId);
  const critic = await structured.invoke([
    new SystemMessage(buildCriticSystemPrompt(regions)),
    new HumanMessage(
      buildCriticUserPrompt({
        sectionId: state.sectionId,
        draftMarkdown,
        sourcesBlock: formatRetrievalForPrompt(state.retrieval),
        abstentions: state.abstentions,
        requirementsBlock: formatRequirements(reqs),
      })
    ),
  ]);

  // If critic found unsupported claims, surface as flags
  let blocks = state.blocks;
  if (critic.unsupportedClaims?.length) {
    blocks = [
      ...blocks,
      ...critic.unsupportedClaims.map((c) => ({
        id: uid("bfc"),
        type: "flag" as const,
        content: `Critic flagged unsupported claim: ${c}`,
        isAi: true,
        confidence: "abstain" as const,
        flagged: true,
        flagReason: "CC-06 independent verification",
      })),
    ];
  }

  const numeric = lintNumericClaims(
    blocks.filter((b) => b.type === "narrative"),
    productEvidenceText(state.retrieval)
  );
  if (numeric.findings.length) {
    critic.passed = false;
    critic.findings = [
      ...critic.findings,
      ...numeric.findings.map((f) => ({
        severity: "fail" as const,
        message: f.message,
        relatedSourceIds: null,
      })),
    ];
    blocks = [
      ...blocks,
      ...numeric.findings.map((f) => ({
        id: uid("bfn"),
        type: "flag" as const,
        content: f.message,
        isAi: true,
        confidence: "abstain" as const,
        flagged: true,
        flagReason: "CONTENT-09 numeric lint",
      })),
    ];
  }

  return {
    critic,
    blocks,
    activity: pushActivity(
      pushActivity(state.activity, {
        id: "ag-crit",
        agent: "Verification Agent (LLM)",
        status: critic.passed ? "complete" : "waiting_human",
        section: state.sectionId,
        message: critic.passed
          ? `Critic PASSED · confidence ${critic.overallConfidence} · ${getCriticModelName()}`
          : `Critic FLAGGED · ${critic.findings.filter((f) => f.severity === "fail").length} fail(s) · ${getCriticModelName()}`,
      }),
      {
        id: "ag-orch-done",
        agent: "Orchestrator",
        status: "complete",
        section: state.sectionId,
        message:
          "LangGraph pipeline complete — human checkpoint required before final",
      }
    ),
  };
}

function buildGraph() {
  // Node names must not collide with state channel keys (e.g. "critic")
  return new StateGraph(GraphState)
    .addNode("plan", planNode)
    .addNode("retrieve", retrieveNode)
    .addNode("draft", draftNode)
    .addNode("verify", verifyNode)
    .addEdge(START, "plan")
    .addEdge("plan", "retrieve")
    .addEdge("retrieve", "draft")
    .addEdge("draft", "verify")
    .addEdge("verify", END)
    .compile();
}

let compiled: ReturnType<typeof buildGraph> | null = null;

function getGraph() {
  // Always rebuild in development so node/channel renames hot-reload cleanly
  if (process.env.NODE_ENV !== "production" || !compiled) {
    compiled = buildGraph();
  }
  return compiled;
}

export async function runLangGraphDraftPipeline(input: {
  sectionId: string;
  programId?: string;
  domain: DraftDomain;
  instruction?: string;
}): Promise<LangGraphPipelineResult> {
  const graph = getGraph();
  const initial: S = {
    sectionId: input.sectionId,
    programId: input.programId ?? "prg-nx-401",
    domain: input.domain,
    instruction: input.instruction,
    planNote: "",
    retrieval: [],
    llmDraft: undefined,
    critic: undefined,
    blocks: [],
    abstentions: [],
    sourcesUsed: [],
    modelVersion: getDraftModelName(),
    criticModelVersion: getCriticModelName(),
    activity: [],
    error: undefined,
  };

  const finalState = await graph.invoke(initial);

  const critic = finalState.critic;
  const findings =
    critic?.findings.map((f, i) => ({
      blockId: `finding-${i}`,
      severity: f.severity,
      message: f.message,
    })) ?? [];

  // Mark orchestrator complete if still running
  const activity = finalState.activity.map((a) =>
    a.id === "ag-orch" && a.status === "running"
      ? { ...a, status: "complete" as const }
      : a
  );

  return {
    sectionId: input.sectionId,
    domain: input.domain,
    blocks: finalState.blocks,
    abstentions: finalState.abstentions,
    modelVersion: finalState.modelVersion,
    criticModelVersion: finalState.criticModelVersion,
    critic: {
      passed: critic?.passed ?? false,
      findings,
      overallConfidence: (critic?.overallConfidence ?? "low") as Confidence,
      modelVersion: finalState.criticModelVersion,
      unsupportedClaims: critic?.unsupportedClaims ?? undefined,
      recommendedEdits: critic?.recommendedEdits ?? undefined,
    },
    activity,
    sourcesUsed: finalState.sourcesUsed,
    rawLlmDraft: finalState.llmDraft,
    llmUsed: true,
  };
}
