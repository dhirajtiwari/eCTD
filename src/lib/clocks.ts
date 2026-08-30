import type {
  Commitment,
  Correspondence,
  Program,
} from "./types";

export type ClockHeat = "overdue" | "soon" | "ok";

export interface RegulatoryClock {
  id: string;
  kind: "planned_submit" | "internal_due" | "commitment" | "ir_response";
  programId: string;
  programCode: string;
  title: string;
  dueDate: string;
  daysRemaining: number;
  heat: ClockHeat;
  href: string;
}

export function daysUntil(iso: string, now = new Date()): number {
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return 0;
  const t = Date.UTC(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  );
  const n = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((t - n) / 86_400_000);
}

export function clockHeat(days: number): ClockHeat {
  if (days < 0) return "overdue";
  if (days <= 14) return "soon";
  return "ok";
}

export function buildRegulatoryClocks(input: {
  programs: Program[];
  commitments: Commitment[];
  correspondence: Correspondence[];
  now?: Date;
}): RegulatoryClock[] {
  const now = input.now ?? new Date();
  const byId = new Map(input.programs.map((p) => [p.id, p]));
  const clocks: RegulatoryClock[] = [];

  for (const p of input.programs) {
    if (p.plannedSubmitDate) {
      const days = daysUntil(p.plannedSubmitDate, now);
      clocks.push({
        id: `clk-submit-${p.id}`,
        kind: "planned_submit",
        programId: p.id,
        programCode: p.code,
        title: `${p.code} planned submit`,
        dueDate: p.plannedSubmitDate,
        daysRemaining: days,
        heat: clockHeat(days),
        href: `/programs/${p.id}`,
      });
    }
    if (p.dueDate) {
      const days = daysUntil(p.dueDate, now);
      clocks.push({
        id: `clk-due-${p.id}`,
        kind: "internal_due",
        programId: p.id,
        programCode: p.code,
        title: `${p.code} internal due`,
        dueDate: p.dueDate,
        daysRemaining: days,
        heat: clockHeat(days),
        href: `/programs/${p.id}`,
      });
    }
  }

  for (const c of input.commitments) {
    if (c.status === "completed") continue;
    const p = byId.get(c.programId);
    const days = daysUntil(c.dueDate, now);
    clocks.push({
      id: `clk-cmt-${c.id}`,
      kind: "commitment",
      programId: c.programId,
      programCode: p?.code ?? c.programId,
      title: `${c.type}: ${c.title}`,
      dueDate: c.dueDate,
      daysRemaining: days,
      heat: c.status === "overdue" ? "overdue" : clockHeat(days),
      href: `/programs/${c.programId}`,
    });
  }

  for (const corr of input.correspondence) {
    if (!corr.responseDueAt || corr.status === "closed" || corr.status === "responded") {
      continue;
    }
    const p = byId.get(corr.programId);
    const days = daysUntil(corr.responseDueAt, now);
    clocks.push({
      id: `clk-ir-${corr.id}`,
      kind: "ir_response",
      programId: corr.programId,
      programCode: p?.code ?? corr.programId,
      title: `${corr.authority} ${corr.type}: ${corr.reference}`,
      dueDate: corr.responseDueAt,
      daysRemaining: days,
      heat: clockHeat(days),
      href: `/programs/${corr.programId}`,
    });
  }

  return clocks.sort((a, b) => a.daysRemaining - b.daysRemaining).slice(0, 12);
}
