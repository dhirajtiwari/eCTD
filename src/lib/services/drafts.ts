import { store } from "@/lib/store/memory-store";
import type {
  CitationLink,
  DraftBlock,
  RegulatoryPinSnapshot,
  RequirementUnit,
  SectionStatus,
} from "@/lib/types";
import { recordAudit } from "./audit";
import { countWords } from "@/lib/utils";
import { orchestrateDraft } from "./agents/orchestrator";
import { canTransitionToFinal, submitForReview } from "./review";
import { stabilityTable } from "@/lib/data/mock";
import { sourcesForSection } from "./agents/retrieval";
import { getProgram } from "./programs";
import { listRequirements, sectionApplies } from "./requirements";
import {
  listRegulatoryPins,
  snapshotEffectivePins,
} from "./regulatory-pins";
import { sectionTitle, inferDomain, domainLabel } from "@/lib/section-meta";
import {
  buildCitationMap,
  getAllEnrichedSources,
  resolveBlockProvenance,
} from "./provenance";
import { enrichSource } from "@/lib/data/source-pages";
import {
  checkContentConformance,
  ContentConformanceError,
} from "./content-conformance";

export function countDraftWords(blocks: DraftBlock[]): number {
  return countWords(blocks.map((b) => b.content ?? "").join(" "));
}

export function complyingWithForSection(
  sectionId: string,
  programId?: string
): {
  sectionId: string;
  requirements: Pick<
    RequirementUnit,
    "id" | "obligation" | "source" | "text" | "ctdSection"
  >[];
  generatePins: RegulatoryPinSnapshot[];
  libraryPins: RegulatoryPinSnapshot[];
} {
  const program = programId
    ? store.programs.find((p) => p.id === programId)
    : undefined;
  const requirements = listRequirements({
    ctdSection: sectionId,
    status: "published",
    regions: program?.regions,
    submissionType: program?.submissionType,
  })
    .slice(0, 22)
    .map((r) => ({
      id: r.id,
      obligation: r.obligation,
      source: r.source,
      text: r.text,
      ctdSection: r.ctdSection,
    }));
  const generatePins = listRegulatoryPins()
    .filter(
      (p) =>
        p.status === "effective" &&
        p.feeds.includes("generate") &&
        p.ctdSections.some((c) => sectionApplies(c, sectionId))
    )
    .map((p) => ({
      pinId: p.id,
      title: p.title,
      officialVersion: p.officialVersion,
      issueDate: p.issueDate,
      internalApprovedAt: p.internalApprovedAt,
      internalApprovedBy: p.internalApprovedBy,
      checksumSha256: p.checksumSha256,
    }));
  return {
    sectionId,
    requirements,
    generatePins,
    libraryPins: snapshotEffectivePins(),
  };
}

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
  complyingWith: ReturnType<typeof complyingWithForSection>;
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
    complyingWith: complyingWithForSection(sectionId, programId),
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
  const words = countDraftWords(blocks);
  const lastEvent = store.generationEvents.find((e) => e.sectionId === sectionId);
  let deltaNote = `${blocks.length} blocks · ${words} words`;
  if (lastEvent?.generatedWordCount && lastEvent.generatedWordCount > 0) {
    const pct = Math.round(
      ((words - lastEvent.generatedWordCount) / lastEvent.generatedWordCount) *
        100
    );
    lastEvent.humanEditDeltaPct = pct;
    deltaNote += ` · human Δ ${pct >= 0 ? "+" : ""}${pct}% vs last generate`;
  }
  recordAudit({
    actor,
    actorType: "human",
    action: "EDIT",
    entity: "Section",
    entityId: sectionId,
    detail: `Human edit saved (${deltaNote})`,
    programId,
  });
  store.persist();
  return getDraft(sectionId);
}

export function requestReview(
  sectionId: string,
  actor: string,
  programId?: string,
  acknowledgeConformance = false
) {
  const draft = getDraft(sectionId);
  if (!draft.blocks.length) {
    throw new Error("Cannot submit empty draft for review");
  }
  if (draft.status === "final") {
    throw new Error("Section already final");
  }

  const pid = programId ?? draft.programId;
  const conformance = checkContentConformance(
    sectionId,
    draft.blocks,
    draft.title,
    pid ? getProgram(pid)?.regions : undefined,
    pid
  );
  if (conformance.blocked && !acknowledgeConformance) {
    throw new ContentConformanceError(conformance);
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

  const review = submitForReview({
    programId: program.id,
    programCode: program.code,
    section: sectionId,
    title: draft.title,
    submittedBy: actor,
    confidence: conf === "abstain" ? "low" : conf,
    flags,
  });
  return { review, conformance };
}
