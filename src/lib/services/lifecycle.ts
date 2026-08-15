/**
 * Sequence lifecycle & cumulative preview (M2-03, M2-33, GAP-13)
 */
import { store } from "@/lib/store/memory-store";
import type {
  CumulativeLeafView,
  SequenceRecord,
  SectionStatus,
} from "@/lib/types";
import { getProgram } from "./programs";
import { recordAudit } from "./audit";

export function listSequences(programId: string): SequenceRecord[] {
  const program = getProgram(programId);
  if (!program) return [];
  const fromStore = store.sequences.filter((s) => s.programId === programId);
  if (fromStore.length) return fromStore;

  // Seed default sequence history for demo
  const current: SequenceRecord = {
    programId,
    sequence: program.sequence,
    status: store.assembledPackages[programId] ? "assembled" : "draft",
    ectdVersion: program.ectdVersion,
    leafCount: store.tocLeaves.length,
    note: "Working sequence",
  };
  const priors: SequenceRecord[] =
    Number(program.sequence) > 0
      ? [
          {
            programId,
            sequence: String(Number(program.sequence) - 1).padStart(4, "0"),
            submittedAt: "2026-06-01T12:00:00Z",
            status: "submitted",
            ectdVersion: program.ectdVersion,
            leafCount: Math.max(3, store.tocLeaves.length - 2),
            note: "Prior sequence (archived as-submitted)",
          },
        ]
      : [];
  return [...priors, current];
}

/**
 * Pre-submit cumulative view: what agency would see after this sequence
 * given lifecycle operators (GAP-13 / M2-30 extension).
 */
export function cumulativePreview(programId: string): {
  programId: string;
  sequence: string;
  ectdVersion: string;
  leaves: CumulativeLeafView[];
  summary: {
    present: number;
    replaced: number;
    notStarted: number;
    final: number;
  };
} | null {
  const program = getProgram(programId);
  if (!program) return null;

  const leaves: CumulativeLeafView[] = store.tocLeaves.map((l) => {
    const status = (store.sectionStatus[l.section] ??
      l.status) as SectionStatus;
    const op = l.lifecycle;
    let asAgencySees: CumulativeLeafView["asAgencySees"] = "present";
    if (op === "delete") asAgencySees = "deleted";
    else if (op === "replace") asAgencySees = "replaced";
    else if (status === "not_started") asAgencySees = "not_in_sequence";

    const priorSeq =
      Number(program.sequence) > 0
        ? [String(Number(program.sequence) - 1).padStart(4, "0")]
        : [];

    return {
      section: l.section,
      title: l.title,
      module: l.module,
      currentOp: op,
      currentStatus: status,
      asAgencySees,
      priorSequences: op === "new" ? [] : priorSeq,
    };
  });

  return {
    programId,
    sequence: program.sequence,
    ectdVersion: program.ectdVersion,
    leaves,
    summary: {
      present: leaves.filter((l) => l.asAgencySees === "present").length,
      replaced: leaves.filter((l) => l.asAgencySees === "replaced").length,
      notStarted: leaves.filter((l) => l.asAgencySees === "not_in_sequence")
        .length,
      final: leaves.filter(
        (l) => l.currentStatus === "final" || l.currentStatus === "published"
      ).length,
    },
  };
}

export function archiveSequence(
  programId: string,
  actor: string,
  note?: string
): SequenceRecord | null {
  const program = getProgram(programId);
  if (!program) return null;
  const rec: SequenceRecord = {
    programId,
    sequence: program.sequence,
    submittedAt: new Date().toISOString(),
    status: "submitted",
    ectdVersion: program.ectdVersion,
    leafCount: store.tocLeaves.length,
    note: note ?? "Archived as-submitted (demo)",
  };
  store.sequences = [
    ...store.sequences.filter(
      (s) => !(s.programId === programId && s.sequence === program.sequence)
    ),
    rec,
  ];
  // advance sequence number for next working set
  const next = String(Number(program.sequence) + 1).padStart(4, "0");
  store.programs = store.programs.map((p) =>
    p.id === programId
      ? { ...p, sequence: next, status: "submitted" as const }
      : p
  );
  recordAudit({
    actor,
    actorType: "human",
    action: "GENERATE",
    entity: "Sequence",
    entityId: `${programId}:${rec.sequence}`,
    detail: `Archived sequence ${rec.sequence} as-submitted · next working ${next}`,
    programId,
  });
  store.persist();
  return rec;
}

export function setLeafLifecycle(
  section: string,
  lifecycle: "new" | "replace" | "append" | "delete",
  actor: string
) {
  store.tocLeaves = store.tocLeaves.map((l) =>
    l.section === section ? { ...l, lifecycle } : l
  );
  recordAudit({
    actor,
    actorType: "human",
    action: "EDIT",
    entity: "Leaf",
    entityId: section,
    detail: `Lifecycle operation set to '${lifecycle}'`,
  });
  store.persist();
  return store.tocLeaves.find((l) => l.section === section);
}
