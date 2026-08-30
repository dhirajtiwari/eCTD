/**
 * In-memory GxP-shaped store for local demos.
 * Optional JSON snapshot under .data/store.json for restart continuity.
 */
import fs from "fs";
import path from "path";
import {
  agentActivity,
  auditEvents,
  draftBlocks,
  guidelineChanges,
  programs,
  requirements,
  reviewQueue,
  sources,
  tocLeaves,
  validationIssues,
  commitments,
  correspondence,
} from "@/lib/data/mock";
import { COU_SEED } from "@/lib/data/cou-registry";
import { loadGuidanceDocuments } from "@/lib/data/guidance-corpus";
import { mergeRegulatoryPins } from "@/lib/data/regulatory-pins";
import type {
  AgentActivity,
  AuditEvent,
  DraftBlock,
  GuidelineChange,
  Program,
  RequirementUnit,
  ReviewItem,
  ReviewComment,
  SourceDocument,
  TocLeaf,
  ValidationIssue,
  Commitment,
  Correspondence,
  SectionStatus,
  GenerationEvent,
  CouRegistryEntry,
  LeafKeywordAssignment,
  HyperlinkEdge,
  SequenceRecord,
  SopDocument,
  SopAlignmentFinding,
  DossierDocument,
  RegulatoryPin,
} from "@/lib/types";
import { seedSops } from "@/lib/data/sops";

function clone<T>(v: T): T {
  return structuredClone(v);
}

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

type PersistShape = {
  programs: Program[];
  tocLeaves: TocLeaf[];
  requirements: RequirementUnit[];
  guidelineChanges: GuidelineChange[];
  draftBlocks: Record<string, DraftBlock[]>;
  sources: SourceDocument[];
  reviewQueue: ReviewItem[];
  validationIssues: Record<string, ValidationIssue[]>;
  auditEvents: AuditEvent[];
  agentActivity: AgentActivity[];
  commitments: Commitment[];
  correspondence: Correspondence[];
  sectionStatus: Record<string, SectionStatus>;
  reviewComments: ReviewComment[];
  assembledPackages: Record<string, unknown>;
  generationEvents: GenerationEvent[];
  couRegistry: CouRegistryEntry[];
  leafKeywords: LeafKeywordAssignment[];
  hyperlinks: Record<string, HyperlinkEdge[]>;
  sequences: SequenceRecord[];
  stfGenerated: Record<string, boolean>;
  sops: SopDocument[];
  sopFindings: SopAlignmentFinding[];
  dossierDocs: DossierDocument[];
  programTocs: Record<string, TocLeaf[]>;
  regulatoryPins: RegulatoryPin[];
};

class MemoryStore {
  programs: Program[] = clone(programs);
  tocLeaves: TocLeaf[] = clone(tocLeaves);
  requirements: RequirementUnit[] = clone(requirements);
  guidelineChanges: GuidelineChange[] = clone(guidelineChanges);
  draftBlocks: Record<string, DraftBlock[]> = {
    "3.2.P.8": clone(draftBlocks),
  };
  sources: SourceDocument[] = clone(sources);
  reviewQueue: ReviewItem[] = clone(reviewQueue);
  validationIssues: Record<string, ValidationIssue[]> = {
    "prg-nx-401": clone(validationIssues),
  };
  auditEvents: AuditEvent[] = clone(auditEvents);
  agentActivity: AgentActivity[] = clone(agentActivity);
  commitments: Commitment[] = clone(commitments);
  correspondence: Correspondence[] = clone(correspondence);
  sectionStatus: Record<string, SectionStatus> = {
    "3.2.P.8": "drafting",
    "2.5": "flagged",
    "1.2": "in_review",
    "3.2.P.5.1": "approved",
  };
  reviewComments: ReviewComment[] = [
    {
      id: "rc-1",
      reviewId: "rv-02",
      author: "Priya Shah",
      text: "Dose regimen in §2.5 does not match CSR synopsis Table 14.2.1 — escalate.",
      createdAt: "2026-08-11T15:00:00Z",
    },
    {
      id: "rc-2",
      reviewId: "rv-01",
      author: "Daniel Okonkwo",
      text: "Accept agent photostability wording; leave 24-mo claim abstained.",
      createdAt: "2026-08-12T09:00:00Z",
    },
  ];
  assembledPackages: Record<string, unknown> = {};
  generationEvents: GenerationEvent[] = [];
  couRegistry: CouRegistryEntry[] = clone(COU_SEED);
  pdfChecks: Record<
    string,
    { name: string; status: "pass" | "warn" | "fail"; detail?: string }[]
  > = {};
  leafKeywords: LeafKeywordAssignment[] = [];
  hyperlinks: Record<string, HyperlinkEdge[]> = {};
  sequences: SequenceRecord[] = [];
  stfGenerated: Record<string, boolean> = {};
  sops: SopDocument[] = clone(seedSops);
  sopFindings: SopAlignmentFinding[] = [];
  dossierDocs: DossierDocument[] = [];
  programTocs: Record<string, TocLeaf[]> = {};
  regulatoryPins: RegulatoryPin[] = [];

  constructor() {
    this.hydrate();
    this.ensureCollections();
  }

  /** Survives HMR when new fields are added to a cached global store. */
  ensureCollections() {
    this.programTocs ??= {};
    this.sops ??= clone(seedSops);
    this.sopFindings ??= [];
    this.dossierDocs ??= [];
    this.generationEvents ??= [];
    this.leafKeywords ??= [];
    this.hyperlinks ??= {};
    this.sequences ??= [];
    this.stfGenerated ??= {};
    this.assembledPackages ??= {};
    this.regulatoryPins ??= [];
    this.mergeCatalogUpgrades();
  }

  /** Pick up newly authored catalog rows without wiping a hydrated snapshot. */
  private mergeCatalogUpgrades() {
    const haveReq = new Set(this.requirements.map((r) => r.id));
    for (const row of requirements) {
      if (!haveReq.has(row.id)) {
        this.requirements = [...this.requirements, clone(row)];
        haveReq.add(row.id);
      }
    }
    const seedProgram: Record<string, string> = {
      "R-2291": "prg-nx-401",
      "STP-DP-019": "prg-nx-401",
      "LIMS-STAB-4421": "prg-nx-401",
      "PH-88": "prg-nx-401",
      "SPEC-DP-50": "prg-nx-401",
      "CSR-301": "prg-nx-401",
      "ADaM-PFS": "prg-nx-401",
      "TOX-RPT-12": "prg-nx-401",
      "RIM-APP-NX": "prg-nx-401",
      "COV-TMP-01": "prg-nx-401",
      "M3-QOS-SRC": "prg-nx-401",
    };
    this.sources = this.sources.map((s) =>
      !s.programId && seedProgram[s.id]
        ? { ...s, programId: seedProgram[s.id] }
        : s
    );

    // Corpus B is catalog-owned: always refresh from data/guidance/*.md.
    const guidance = loadGuidanceDocuments();
    const seedIds = new Set(guidance.map((g) => g.id));
    const kept = this.sources.filter(
      (s) => s.system !== "GUIDANCE" || !seedIds.has(s.id)
    );
    this.sources = [...kept, ...guidance.map((g) => clone(g))];
    this.regulatoryPins = mergeRegulatoryPins(this.regulatoryPins ?? []);
  }

  private hydrate() {
    try {
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const data = JSON.parse(raw) as Partial<PersistShape>;
      if (data.programs) this.programs = data.programs;
      if (data.tocLeaves) this.tocLeaves = data.tocLeaves;
      if (data.requirements) this.requirements = data.requirements;
      if (data.guidelineChanges) this.guidelineChanges = data.guidelineChanges;
      if (data.draftBlocks) this.draftBlocks = data.draftBlocks;
      if (data.sources) this.sources = data.sources;
      if (data.reviewQueue) this.reviewQueue = data.reviewQueue;
      if (data.validationIssues) this.validationIssues = data.validationIssues;
      if (data.auditEvents) this.auditEvents = data.auditEvents;
      if (data.agentActivity) this.agentActivity = data.agentActivity;
      if (data.commitments) this.commitments = data.commitments;
      if (data.correspondence) this.correspondence = data.correspondence;
      if (data.sectionStatus) this.sectionStatus = data.sectionStatus;
      if (data.reviewComments) this.reviewComments = data.reviewComments;
      if (data.assembledPackages)
        this.assembledPackages = data.assembledPackages;
      if (data.generationEvents) this.generationEvents = data.generationEvents;
      if (data.couRegistry) this.couRegistry = data.couRegistry;
      if (data.leafKeywords) this.leafKeywords = data.leafKeywords;
      if (data.hyperlinks) this.hyperlinks = data.hyperlinks;
      if (data.sequences) this.sequences = data.sequences;
      if (data.stfGenerated) this.stfGenerated = data.stfGenerated;
      if (data.sops?.length) this.sops = data.sops;
      if (data.sopFindings) this.sopFindings = data.sopFindings;
      if (data.dossierDocs) this.dossierDocs = data.dossierDocs;
      if (data.programTocs) this.programTocs = data.programTocs;
      if (data.regulatoryPins) this.regulatoryPins = data.regulatoryPins;
    } catch {
      // corrupt snapshot — keep seed
    }
    this.ensureCollections();
  }

  persist() {
    this.ensureCollections();
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const payload: PersistShape = {
        programs: this.programs,
        tocLeaves: this.tocLeaves,
        requirements: this.requirements,
        guidelineChanges: this.guidelineChanges,
        draftBlocks: this.draftBlocks,
        sources: this.sources,
        reviewQueue: this.reviewQueue,
        validationIssues: this.validationIssues,
        auditEvents: this.auditEvents,
        agentActivity: this.agentActivity,
        commitments: this.commitments,
        correspondence: this.correspondence,
        sectionStatus: this.sectionStatus,
        reviewComments: this.reviewComments,
        assembledPackages: this.assembledPackages,
        generationEvents: this.generationEvents,
        couRegistry: this.couRegistry,
        leafKeywords: this.leafKeywords,
        hyperlinks: this.hyperlinks,
        sequences: this.sequences,
        stfGenerated: this.stfGenerated,
        sops: this.sops,
        sopFindings: this.sopFindings,
        dossierDocs: this.dossierDocs,
        programTocs: this.programTocs,
        regulatoryPins: this.regulatoryPins,
      };
      fs.writeFileSync(STORE_FILE, JSON.stringify(payload, null, 2), "utf8");
    } catch {
      // non-fatal in read-only envs
    }
  }

  appendAudit(event: Omit<AuditEvent, "id"> & { id?: string }) {
    const row: AuditEvent = {
      id:
        event.id ??
        `ae-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: event.timestamp,
      actor: event.actor,
      actorType: event.actorType,
      action: event.action,
      entity: event.entity,
      entityId: event.entityId,
      detail: event.detail,
      modelVersion: event.modelVersion,
      sources: event.sources,
      programId: event.programId,
    };
    this.auditEvents = [row, ...this.auditEvents];
    this.persist();
    return row;
  }

  setAgentActivity(items: AgentActivity[]) {
    this.agentActivity = items;
    this.persist();
  }

  updateAgent(id: string, patch: Partial<AgentActivity>) {
    this.agentActivity = this.agentActivity.map((a) =>
      a.id === id ? { ...a, ...patch } : a
    );
    this.persist();
  }

  syncLeafStatus(sectionId: string, status: SectionStatus) {
    this.tocLeaves = this.tocLeaves.map((l) =>
      l.section === sectionId
        ? {
            ...l,
            status,
            lastEdited: new Date().toISOString(),
            flags:
              status === "flagged"
                ? Math.max(l.flags, 1)
                : status === "final" || status === "approved"
                  ? 0
                  : l.flags,
          }
        : l
    );
  }

  resetToSeed() {
    this.programs = clone(programs);
    this.tocLeaves = clone(tocLeaves);
    this.requirements = clone(requirements);
    this.guidelineChanges = clone(guidelineChanges);
    this.draftBlocks = { "3.2.P.8": clone(draftBlocks) };
    this.sources = clone(sources);
    this.reviewQueue = clone(reviewQueue);
    this.validationIssues = { "prg-nx-401": clone(validationIssues) };
    this.auditEvents = clone(auditEvents);
    this.agentActivity = clone(agentActivity);
    this.commitments = clone(commitments);
    this.correspondence = clone(correspondence);
    this.sectionStatus = {
      "3.2.P.8": "drafting",
      "2.5": "flagged",
      "1.2": "in_review",
      "3.2.P.5.1": "approved",
    };
    this.reviewComments = [];
    this.assembledPackages = {};
    this.generationEvents = [];
    this.couRegistry = clone(COU_SEED);
    this.leafKeywords = [];
    this.hyperlinks = {};
    this.sequences = [];
    this.stfGenerated = {};
    this.sops = clone(seedSops);
    this.sopFindings = [];
    this.dossierDocs = [];
    this.programTocs = {};
    this.regulatoryPins = [];
    this.mergeCatalogUpgrades();
    this.persist();
  }
}

const globalForStore = globalThis as unknown as { __ectdStore?: MemoryStore };

const cached = globalForStore.__ectdStore;
if (cached) {
  Object.setPrototypeOf(cached, MemoryStore.prototype);
}
export const store =
  cached && typeof cached.ensureCollections === "function"
    ? cached
    : new MemoryStore();
store.ensureCollections();
if (process.env.NODE_ENV !== "production") {
  globalForStore.__ectdStore = store;
}
