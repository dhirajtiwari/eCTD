import { store } from "@/lib/store/memory-store";
import type { Program, TocLeaf, Commitment, Correspondence } from "@/lib/types";
import { buildRegulatoryClocks } from "@/lib/clocks";

export function listPrograms(): Program[] {
  // Recompute light readiness from leaf statuses for live feel
  return store.programs.map((p) => {
    const leaves = store.tocLeaves;
    if (!leaves.length) return p;
    const done = leaves.filter((l) =>
      ["approved", "final", "published"].includes(
        store.sectionStatus[l.section] ?? l.status
      )
    ).length;
    const readiness = Math.round((done / leaves.length) * 100);
    const flags = leaves.reduce((s, l) => {
      const st = store.sectionStatus[l.section] ?? l.status;
      return s + (st === "flagged" ? 1 : 0);
    }, 0);
    return {
      ...p,
      readiness: Math.max(p.readiness, readiness),
      flags: Math.max(p.flags, flags),
      openReviews: store.reviewQueue.filter(
        (r) =>
          r.programId === p.id &&
          (r.status === "pending" || r.status === "in_progress")
      ).length,
    };
  });
}

export function getProgram(id: string): Program | undefined {
  return listPrograms().find((p) => p.id === id || p.code === id);
}

export function getContentPlan(programId: string): {
  program: Program;
  leaves: TocLeaf[];
} | null {
  const program = getProgram(programId);
  if (!program) return null;
  const base = store.programTocs?.[program.id] ?? store.tocLeaves;
  const leaves = base.map((l) => ({
    ...l,
    status: store.sectionStatus[l.section] ?? l.status,
  }));
  return { program, leaves };
}

export function listCommitments(programId?: string): Commitment[] {
  if (!programId) return store.commitments;
  return store.commitments.filter((c) => c.programId === programId);
}

/** GAP-10 — HA correspondence for a program (or all). */
export function listCorrespondence(programId?: string): Correspondence[] {
  if (!programId) return store.correspondence;
  return store.correspondence.filter((c) => c.programId === programId);
}

export function portfolioSummary() {
  const programs = listPrograms();
  return {
    activeCount: programs.length,
    blocked: programs.filter((p) => p.status === "blocked").length,
    atRisk: programs.filter((p) => p.status === "at_risk").length,
    openGaps: programs.reduce((s, p) => s + p.gaps, 0),
    overdueCommitments: store.commitments.filter((c) => c.status === "overdue")
      .length,
    programs,
    commitments: store.commitments,
    guidelineChanges: store.guidelineChanges,
    clocks: buildRegulatoryClocks({
      programs,
      commitments: store.commitments,
      correspondence: store.correspondence,
    }),
  };
}
