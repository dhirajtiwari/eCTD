import { store } from "@/lib/store/memory-store";
import type {
  DossierDocument,
  Program,
  Region,
  SourceDocument,
  TocLeaf,
} from "@/lib/types";
import { tocLeaves as tocTemplate } from "@/lib/data/mock";
import { recordAudit } from "./audit";
import { sectionModule } from "@/lib/section-meta";
import { splitPagedText } from "@/lib/paged-text";

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export const SUBMISSION_TYPES = [
  "Original NDA",
  "Original BLA",
  "Original MAA",
  "IND",
  "ANDA",
  "Supplement",
  "Amendment",
  "Variation",
  "Annual Report",
] as const;

function skeletonLeaves(dueDate: string, owner: string): TocLeaf[] {
  return structuredClone(tocTemplate).map((l) => ({
    ...l,
    status: "not_started",
    readiness: "gap",
    flags: 0,
    owner,
    dueDate,
    lastEdited: undefined,
  }));
}

export function createDossier(input: {
  code: string;
  name: string;
  molecule: string;
  indication: string;
  submissionType: string;
  regions: Region[];
  studyId?: string;
  dueDate: string;
  plannedSubmitDate?: string;
  ectdVersion: "3.2.2" | "4.0";
  focusModule?: 1 | 2 | 3 | 4 | 5;
  owner: string;
  actor: string;
}): Program {
  const id = uid("prg");
  const program: Program = {
    id,
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    molecule: input.molecule.trim() || "TBD",
    indication: input.indication.trim() || "TBD",
    pathway: input.submissionType,
    regions: input.regions.length ? input.regions : ["FDA"],
    submissionType: input.submissionType,
    sequence: "0001",
    ectdVersion: input.ectdVersion,
    owner: input.owner,
    dueDate: input.dueDate,
    readiness: 0,
    status: "on_track",
    gaps: 0,
    flags: 0,
    openReviews: 0,
    moduleReadiness: { m1: 0, m2: 0, m3: 0, m4: 0, m5: 0 },
    blockers: [],
    lastActivity: new Date().toISOString(),
    studyId: input.studyId,
    plannedSubmitDate: input.plannedSubmitDate,
    createdBy: input.actor,
    focusModule: input.focusModule,
  };
  store.programs = [program, ...store.programs];
  store.programTocs ??= {};
  store.programTocs[id] = skeletonLeaves(input.dueDate, input.owner);
  recordAudit({
    actor: input.actor,
    actorType: "human",
    action: "GENERATE",
    entity: "Program",
    entityId: id,
    detail: `Created dossier ${program.code} (${program.submissionType}, eCTD ${program.ectdVersion}${program.studyId ? `, study ${program.studyId}` : ""}) — M2-01 wizard`,
    programId: id,
  });
  store.persist();
  return program;
}

export function listDossierDocuments(programId: string): DossierDocument[] {
  return store.dossierDocs.filter((d) => d.programId === programId);
}

export function uploadDossierDocument(input: {
  programId: string;
  title: string;
  type: string;
  version?: string;
  excerpt: string;
  ctdSections: string[];
  actor: string;
  fileName?: string;
}): DossierDocument {
  const doc: DossierDocument = {
    id: uid("ddoc"),
    programId: input.programId,
    title: input.title.trim(),
    type: input.type.trim() || "Source",
    version: input.version?.trim() || "1.0",
    uploadedAt: new Date().toISOString(),
    uploadedBy: input.actor,
    excerpt: input.excerpt,
    ctdSections: input.ctdSections,
    fileName: input.fileName,
  };
  store.dossierDocs = [doc, ...store.dossierDocs];

  const paged = splitPagedText(doc.excerpt);
  const asSource: SourceDocument = {
    id: doc.id,
    title: `${doc.title} [${input.programId}]`,
    type: doc.type,
    version: doc.version,
    pages: paged.pages,
    system: "EDMS",
    effectiveDate: doc.uploadedAt.slice(0, 10),
    excerpt: paged.excerpt,
    fullText: paged.fullText,
    pagesContent: paged.pagesContent,
    programId: input.programId,
  };
  store.sources = [asSource, ...store.sources.filter((s) => s.id !== doc.id)];

  recordAudit({
    actor: input.actor,
    actorType: "human",
    action: "INGEST",
    entity: "DataRoom",
    entityId: doc.id,
    detail: `Dossier source uploaded: ${doc.title}${
      doc.fileName ? ` (${doc.fileName})` : ""
    } → sections ${doc.ctdSections.join(", ") || "unmapped"} (M2-14)`,
    programId: input.programId,
  });
  store.persist();
  return doc;
}

export function sourcesForDossierSection(
  programId: string,
  sectionId: string
): SourceDocument[] {
  const docs = listDossierDocuments(programId).filter(
    (d) =>
      !d.ctdSections.length ||
      d.ctdSections.some(
        (c) => c === sectionId || sectionId.startsWith(c) || c === "All"
      )
  );
  return docs
    .map((d) => store.sources.find((s) => s.id === d.id))
    .filter((s): s is SourceDocument => !!s);
}

export function defaultFocusModule(type: string): 1 | 2 | 3 | 4 | 5 {
  if (/annual|admin|cover/i.test(type)) return 1;
  if (/cmc|variation|quality/i.test(type)) return 3;
  return 2;
}

export { sectionModule };
