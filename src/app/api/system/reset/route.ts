import { NextResponse } from "next/server";
import { store } from "@/lib/store/memory-store";
import { recordAudit } from "@/lib/services/audit";

/** Dev/demo helper: reset in-memory + file store to seed data */
export async function POST() {
  store.resetToSeed();
  recordAudit({
    actor: "System",
    actorType: "system",
    action: "INGEST",
    entity: "System",
    entityId: "store",
    detail: "Store reset to seed data",
  });
  return NextResponse.json({ ok: true });
}
