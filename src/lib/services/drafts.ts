import { store } from "@/lib/store/memory-store";
import type { CitationLink, DraftBlock, SectionStatus } from "@/lib/types";
import { recordAudit } from "./audit";
import { orchestrateDraft } from "./agents/orchestrator";
import { canTransitionToFinal, submitForReview } from "./review";
import { stabilityTable } from "@/lib/data/mock";
import { sourcesForSection } from "./agents/retrieval";
import { getProgram } from "./programs";
import { sectionTitle, inferDomain, domainLabel } from "@/lib/section-meta";
import {
  buildCitationMap,
  getAllEnrichedSources,
  resolveBlockProvenance,
} from "./provenance";
import { enrichSource } from "@/lib/data/source-pages";

export function getDraft(sectionId: string, programIdHint?: string): {
  sectionId: string;
  title: string;
  domain: string;
  domainLabel: string;
  status: SectionStatus;
  blocks: DraftBlock[];
  sources: ReturnType<typeof sourcesForSection>;
  table: typeof stabilityTable;
  finalization: ReturnType<typeof canTransitionToFinal>;
  programId?: string;
  citations: CitationLink[];
} {
  const rawBlocks = store.draftBlocks[sectionId] ?? [];
  const blocks = resolveBlockProvenance(rawBlocks);
  // Persist resolved spans so UI reloads stay consistent
  if (rawBlocks.length && blocks !== rawBlocks) {
    store.draftBlocks[sectionId] = blocks;
  }
  const status =
    store.sectionStatus[sectionId] ??
    (blocks.length ? "drafting" : "not_started");
  const domain = inferDomain(sectionId);

  // Prefer explicit program, then open review, else NX-401
  const fromReview = store.reviewQueue.find((r) => r.section === sectionId);
  const programId = programIdHint ?? fromReview?.programId ?? "prg-nx-401";

  const sources = sourcesForSection(sectionId, programId).map(enrichSource);

  return {
    sectionId,
    title: sectionTitle(sectionId),
    domain,
    domainLabel: domainLabel(domain),
    status,
    blocks,
    sources: sources.length ? sources : getAllEnrichedSources().slice(0, 4),
    table: stabilityTable,
    finalization: canTransitionToFinal(sectionId),
    programId,
    citations: buildCitationMap(blocks),
  };
}

export async function generateDraft(input: {
  sectionId: string;
  programId?: string;
  instruction?: string;
}) {
  return orchestrateDraft(input);
}

export function saveHumanEdit(
  sectionId: string,
  blocks: DraftBlock[],
  actor: string,
  programId?: string
) {
  if (store.sectionStatus[sectionId] === "final") {
    throw new Error("Section is final — re-open requires controlled change");
  }
  store.draftBlocks[sectionId] = blocks;
  store.sectionStatus[sectionId] = "drafting";
  store.syncLeafStatus(sectionId, "drafting");
  recordAudit({
    actor,
    actorType: "human",
    action: "EDIT",
    entity: "Section",
    entityId: sectionId,
    detail: `Human edit saved (${blocks.length} blocks)`,
    programId,
  });
  store.persist();
  return getDraft(sectionId);
}

export function requestReview(
  sectionId: string,
  actor: string,
  programId?: string
) {
  const draft = getDraft(sectionId);
  if (!draft.blocks.length) {
    throw new Error("Cannot submit empty draft for review");
  }
  if (draft.status === "final") {
    throw new Error("Section already final");
  }
  const program =
    getProgram(programId ?? draft.programId ?? "prg-nx-401") ??
    getProgram("prg-nx-401");
  if (!program) throw new Error("Program not found");

  const flags = draft.blocks.filter(
    (b) => b.flagged || b.type === "flag"
  ).length;
  const conf =
    draft.blocks.find((b) => b.confidence === "low" || b.confidence === "abstain")
      ?.confidence ??
    draft.blocks.find((b) => b.confidence === "medium")?.confidence ??
    "high";

  return submitForReview({
    programId: program.id,
    programCode: program.code,
    section: sectionId,
    title: draft.title,
    submittedBy: actor,
    confidence: conf === "abstain" ? "low" : conf,
    flags,
  });
}
