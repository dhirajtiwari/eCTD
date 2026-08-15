import { store } from "@/lib/store/memory-store";
import type { AuditEvent } from "@/lib/types";

export function listAuditEvents(opts?: {
  programId?: string;
  entityId?: string;
  limit?: number;
}): AuditEvent[] {
  let rows = store.auditEvents;
  if (opts?.programId) {
    rows = rows.filter((e) => e.programId === opts.programId);
  }
  if (opts?.entityId) {
    rows = rows.filter((e) => e.entityId === opts.entityId);
  }
  return rows.slice(0, opts?.limit ?? 100);
}

export function recordAudit(
  event: Omit<AuditEvent, "id" | "timestamp"> & { timestamp?: string }
): AuditEvent {
  return store.appendAudit({
    ...event,
    timestamp: event.timestamp ?? new Date().toISOString(),
  });
}

/** Inspection pack: chronological reconstruction for a section */
export function buildInspectionPack(sectionId: string) {
  const events = listAuditEvents({ entityId: sectionId, limit: 500 }).reverse();
  return {
    sectionId,
    generatedAt: new Date().toISOString(),
    eventCount: events.length,
    events,
    note: "Part 11 / Annex 11 evidence export — model version, sources, human edits, e-sign",
  };
}
