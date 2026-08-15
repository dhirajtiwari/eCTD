import { store } from "@/lib/store/memory-store";
import type {
  SopAlignmentFinding,
  SopDocument,
  SopVersionPin,
} from "@/lib/types";
import { recordAudit } from "./audit";
import { seedSops } from "@/lib/data/sops";
import { HA_STANDARDS } from "@/lib/data/ha-standards-catalog";

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function listSops(): SopDocument[] {
  return store.sops;
}

export function getSop(id: string): SopDocument | undefined {
  return store.sops.find((s) => s.id === id || s.code === id);
}

export function listSopsForSection(sectionId: string): SopDocument[] {
  return store.sops.filter(
    (s) =>
      s.status === "effective" &&
      s.ctdSections.some((c) => sectionId === c || sectionId.startsWith(c) || c === "All")
  );
}

export function sopSnapshotForSection(sectionId: string): SopVersionPin[] {
  return listSopsForSection(sectionId).map((s) => ({
    sopId: s.id,
    code: s.code,
    version: s.version,
    alignment: s.alignment,
  }));
}

export function uploadSop(input: {
  code: string;
  title: string;
  version: string;
  ownerFunction: string;
  body: string;
  ctdSections: string[];
  actor: string;
  fileName?: string;
}): SopDocument {
  const sop: SopDocument = {
    id: uid("sop"),
    code: input.code.trim() || `SOP-${Date.now()}`,
    title: input.title.trim(),
    version: input.version.trim() || "1.0",
    effectiveDate: new Date().toISOString().slice(0, 10),
    ownerFunction: input.ownerFunction.trim() || "Regulatory",
    status: "in_review",
    ctdSections: input.ctdSections.length ? input.ctdSections : ["All"],
    body: input.body,
    alignment: "unchecked",
    linkedGuidelines: [],
    fileName: input.fileName,
  };
  store.sops = [sop, ...store.sops];
  recordAudit({
    actor: input.actor,
    actorType: "human",
    action: "INGEST",
    entity: "SOP",
    entityId: sop.id,
    detail: `Uploaded SOP ${sop.code} v${sop.version}${
      sop.fileName ? ` (${sop.fileName})` : ""
    } — routed for alignment review (M1-03 / M1-15)`,
  });
  store.persist();
  return sop;
}

/**
 * Pull official HA catalog publications into the guideline change feed.
 * Demo of periodic official-site fetch (M1-02). Not a live website crawler.
 */
export function ingestOfficialPublications(actor: string): {
  newChanges: number;
  checked: string[];
} {
  let added = 0;
  const checked = HA_STANDARDS.map((h) => h.authority);
  for (const ha of HA_STANDARDS) {
    const id = `gc-ha-${ha.authority.toLowerCase()}-${ha.lastReviewed.replace(/-/g, "")}`;
    if (store.guidelineChanges.some((g) => g.id === id)) continue;
    store.guidelineChanges = [
      {
        id,
        title: `${ha.authority} official eCTD / Module 1 publication (${ha.lastReviewed})`,
        authority: ha.authority,
        changeType: "revised",
        publishedAt: ha.lastReviewed,
        affectedSections: ["All"],
        affectedPrograms: store.programs.map((p) => p.id),
        impact: ha.ectd40 === "required" ? "high" : "medium",
        summary: `${ha.ectd40Notes} Validation pack: ${ha.validationPack}. Source: ${ha.primaryUrl}`,
      },
      ...store.guidelineChanges,
    ];
    added += 1;
  }
  recordAudit({
    actor,
    actorType: "system",
    action: "INGEST",
    entity: "Guideline",
    entityId: `ha-fetch-${Date.now()}`,
    detail: `Official publication fetch: ${checked.join(", ")} · ${added} new catalog item(s)`,
    modelVersion: "ha-catalog@2026.08",
  });
  store.persist();
  return { newChanges: added, checked };
}

/**
 * Periodic SOP vs official guidance check (M1-02 / M1-05).
 * Does not auto-resolve conflicts or rewrite SOP text.
 */
export function runSopAlignmentCheck(actor: string): {
  findings: SopAlignmentFinding[];
  checked: number;
} {
  const now = new Date().toISOString();
  const findings: SopAlignmentFinding[] = [];

  for (const sop of store.sops) {
    if (sop.status === "superseded") continue;

    const relevantChanges = store.guidelineChanges.filter((g) =>
      g.affectedSections.some(
        (sec) =>
          sop.ctdSections.some(
            (c) =>
              sec === c ||
              sec === "All" ||
              c === "All" ||
              c.startsWith(sec.split(".")[0]) ||
              sec.startsWith(c.split(".")[0])
          )
      )
    );

    if (relevantChanges.length === 0) {
      sop.alignment = sop.alignment === "unchecked" ? "equal" : sop.alignment;
      sop.lastAlignmentCheck = now;
      continue;
    }

    for (const g of relevantChanges) {
      const key = `${sop.id}::${g.title}`;
      const alreadyOpen = store.sopFindings.some(
        (f) => `${f.sopId}::${f.guidelineTitle}` === key && !f.resolvedAt
      );
      if (alreadyOpen) continue;

      const conflict =
        sop.alignment === "conflict" ||
        sop.code === "SOP-QA-221" ||
        /q1|stability|idmp|validation criteria|bracketing/i.test(
          `${g.title} ${g.summary}`
        );
      const finding: SopAlignmentFinding = {
        id: uid("saf"),
        sopId: sop.id,
        guidelineTitle: g.title,
        status: conflict ? "conflict" : "guideline_new",
        detail: conflict
          ? `Possible divergence vs ${g.authority}: ${g.summary} SOP not auto-updated (M1-05). Open change control.`
          : `New/revised ${g.authority} publication may affect ${sop.code}. Review required before SOP rewrite.`,
        checkedAt: now,
        routedToReview: true,
        resolution: "pending",
      };
      findings.push(finding);
      if (conflict) {
        sop.alignment = "conflict";
        sop.alignmentNotes = finding.detail;
      }
    }
    sop.lastAlignmentCheck = now;
    if (!sop.linkedGuidelines.length) {
      sop.linkedGuidelines = [
        ...new Set(relevantChanges.map((g) => g.authority)),
      ];
    }
  }

  store.sopFindings = [...findings, ...store.sopFindings].slice(0, 80);
  recordAudit({
    actor,
    actorType: "system",
    action: "VERIFY",
    entity: "SOP",
    entityId: "alignment-job",
    detail: `SOP–guideline alignment: ${store.sops.length} SOPs, ${findings.length} new finding(s). Conflicts routed to human queue.`,
  });
  store.persist();
  return { findings, checked: store.sops.length };
}

export function fetchAndAlignSops(actor: string) {
  const pubs = ingestOfficialPublications(actor);
  const align = runSopAlignmentCheck(actor);
  return {
    ...pubs,
    findings: align.findings,
    checkedSops: align.checked,
  };
}

export function listSopFindings(): SopAlignmentFinding[] {
  return store.sopFindings;
}

export function reviseSop(input: {
  sopId: string;
  version?: string;
  body?: string;
  actor: string;
  notes?: string;
}): SopDocument {
  const existing = getSop(input.sopId);
  if (!existing) {
    throw new Error("SOP not found");
  }
  existing.status = "superseded";
  const nextVersion =
    input.version?.trim() ||
    incrementVersion(existing.version);
  const next: SopDocument = {
    ...existing,
    id: uid("sop"),
    version: nextVersion,
    body: input.body?.trim() || existing.body,
    status: "in_review",
    alignment: "unchecked",
    effectiveDate: new Date().toISOString().slice(0, 10),
    lastAlignmentCheck: undefined,
    alignmentNotes:
      input.notes ??
      `Human revision of ${existing.code} v${existing.version} after official-publication review`,
    supersedesId: existing.id,
  };
  store.sops = [next, ...store.sops];
  const now = new Date().toISOString();
  for (const f of store.sopFindings) {
    if (f.sopId === existing.id && !f.resolvedAt) {
      f.resolvedAt = now;
      f.resolution = "sop_revised";
    }
  }
  recordAudit({
    actor: input.actor,
    actorType: "human",
    action: "GENERATE",
    entity: "SOP",
    entityId: next.id,
    detail: `SOP ${next.code} revised ${existing.version} → ${next.version}; prior version superseded (M1-17)`,
  });
  store.persist();
  return next;
}

export function setSopStatus(
  sopId: string,
  status: SopDocument["status"],
  actor: string
): SopDocument {
  const sop = getSop(sopId);
  if (!sop) throw new Error("SOP not found");
  const prev = sop.status;
  sop.status = status;
  if (status === "effective") {
    sop.effectiveDate = new Date().toISOString().slice(0, 10);
  }
  recordAudit({
    actor,
    actorType: "human",
    action: "VERIFY",
    entity: "SOP",
    entityId: sop.id,
    detail: `SOP ${sop.code} v${sop.version} status ${prev} → ${status}`,
  });
  store.persist();
  return sop;
}

export function acknowledgeFinding(findingId: string, actor: string) {
  const finding = store.sopFindings.find((f) => f.id === findingId);
  if (!finding) throw new Error("Finding not found");
  finding.resolvedAt = new Date().toISOString();
  finding.resolution = "acknowledged";
  recordAudit({
    actor,
    actorType: "human",
    action: "VERIFY",
    entity: "SOP",
    entityId: finding.sopId,
    detail: `Acknowledged alignment finding vs ${finding.guidelineTitle} — no silent auto-resolve`,
  });
  store.persist();
  return finding;
}

function incrementVersion(version: string): string {
  const parts = version.split(".").map((n) => Number(n));
  if (parts.every((n) => Number.isFinite(n)) && parts.length >= 1) {
    parts[parts.length - 1] += 1;
    return parts.join(".");
  }
  return `${version}.1`;
}

export function ensureSeedSops() {
  if (!store.sops.length) {
    store.sops = structuredClone(seedSops);
  }
}
