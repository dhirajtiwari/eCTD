/**
 * ARC-02 Retrieval / grounding layer
 * Scoped to ingested/approved sources only — no general web retrieval.
 * Hybrid: BM25 over page-aware chunks + section/domain/dossier priors.
 */
import { store } from "@/lib/store/memory-store";
import type { SourceDocument } from "@/lib/types";
import { inferDomain, sectionTitle } from "@/lib/section-meta";
import { enrichSource } from "@/lib/data/source-pages";
import { listRequirements } from "@/lib/services/requirements";
import { bm25Score, buildBm25, normalizeScores } from "@/lib/search/bm25";
import {
  adjacentChunkId,
  chunkSource,
  type SourceChunk,
} from "./chunking";

const ALLOWLIST_SYSTEMS = new Set([
  "EDMS",
  "QMS",
  "LIMS",
  "CTMS",
  "EDC",
  "RIM",
  "Safety",
  "SOP",
  "GUIDANCE",
]);

/** GAP-29 — what retrieval is allowed to touch (no open web). */
export function getRetrievalPolicy() {
  return {
    allowlist: [...ALLOWLIST_SYSTEMS].sort(),
    blocked: ["open-web", "general-search", "unapproved-connector"],
    rule: "Dossier data room → effective SOPs → allow-listed library. Agents abstain when no allow-listed source matches.",
  };
}

/** Section → preferred source IDs for grounded demo retrieval */
const SECTION_SOURCE_HINTS: Record<string, string[]> = {
  "1.1": ["RIM-APP-NX", "COV-TMP-01"],
  "1.2": ["RIM-APP-NX", "COV-TMP-01", "gdn-fda-tcg-v40", "gdn-fda-745a-r8"],
  "1.14.1": ["RIM-APP-NX", "CSR-301", "SPEC-DP-50"],
  "2.3": ["M3-QOS-SRC", "R-2291", "SPEC-DP-50", "STP-DP-019", "gdn-ich-m4q-p8"],
  "2.5": ["CSR-301", "ADaM-PFS", "gdn-ich-m4e-25", "gdn-ich-e3"],
  "3.2.S": ["SPEC-DP-50", "M3-QOS-SRC"],
  "3.2.S.4": ["SPEC-DP-50"],
  "3.2.P.3.3": ["SPEC-DP-50", "STP-DP-019"],
  "3.2.P.5.1": ["SPEC-DP-50", "LIMS-STAB-4421"],
  "3.2.P.8": [
    "R-2291",
    "STP-DP-019",
    "LIMS-STAB-4421",
    "PH-88",
    "gdn-ich-q1a",
    "gdn-ich-m4q-p8",
    "gdn-fda-21cfr-31450",
  ],
  "4.2.3": ["TOX-RPT-12"],
  "5.3.5.1": ["CSR-301", "ADaM-PFS", "gdn-ich-e3"],
  "5.3.5.3": ["CSR-301", "ADaM-PFS", "gdn-ich-m4e-25"],
};

const DOMAIN_KEYWORDS: Record<string, string[]> = {
  cmc: ["stabil", "assay", "specification", "quality", "batch", "photo"],
  admin: ["application", "cover", "nda", "maa", "sequence", "form", "label"],
  summaries: ["overview", "summary", "qos", "clinical", "module 3"],
  clinical: ["pfs", "csr", "study", "endpoint", "safety", "efficacy", "dose"],
  nonclinical: ["tox", "noael", "toxicology", "nonclinical"],
};

const TOP_CHUNKS = 14;
const GUIDANCE_SLOTS = 4;
const MAX_CHUNKS_SCORED = 400;
const MAX_PROMPT_CHARS = 18000;
const MIN_SCORE = 0.08;

export interface RetrievalHit {
  source: SourceDocument;
  score: number;
  snippet: string;
  chunkId: string;
  page?: number;
  text: string;
  charStart?: number;
  charEnd?: number;
}

export function hitText(hit?: RetrievalHit): string {
  if (!hit) return "";
  return (hit.text || hit.snippet || hit.source.fullText || hit.source.excerpt || "").trim();
}

const NX401_SEED_IDS = new Set([
  "R-2291",
  "STP-DP-019",
  "LIMS-STAB-4421",
  "PH-88",
  "SPEC-DP-50",
  "CSR-301",
  "ADaM-PFS",
  "TOX-RPT-12",
  "RIM-APP-NX",
  "COV-TMP-01",
  "M3-QOS-SRC",
]);

function owningProgram(source: SourceDocument): string | undefined {
  return source.programId ?? (NX401_SEED_IDS.has(source.id) ? "prg-nx-401" : undefined);
}

function sourceVisibleToProgram(
  source: SourceDocument,
  programId?: string
): boolean {
  const scoped = owningProgram(source);
  if (!scoped) return true;
  if (!programId) return false;
  return scoped === programId;
}

function sectionTagged(
  tags: string[] | undefined,
  sectionId: string
): boolean {
  if (!tags?.length) return true;
  return tags.some(
    (c) => c === sectionId || sectionId.startsWith(c) || c === "All"
  );
}

function sopAsSource(s: {
  id: string;
  code: string;
  title: string;
  version: string;
  effectiveDate: string;
  body: string;
}): SourceDocument {
  return {
    id: s.id,
    title: `${s.code} ${s.title}`,
    type: "SOP",
    version: s.version,
    pages: 1,
    system: "SOP",
    effectiveDate: s.effectiveDate,
    excerpt: s.body.slice(0, 480),
    fullText: s.body,
    pagesContent: [{ page: 1, text: s.body, charOffset: 0 }],
  };
}

function collectCandidateSources(
  sectionId: string,
  programId?: string
): { source: SourceDocument; prior: number }[] {
  const out: { source: SourceDocument; prior: number }[] = [];
  const seen = new Set<string>();

  const push = (source: SourceDocument, prior: number) => {
    if (seen.has(source.id)) return;
    if (!ALLOWLIST_SYSTEMS.has(source.system) && source.system !== "SOP") return;
    if (!sourceVisibleToProgram(source, programId)) return;
    seen.add(source.id);
    out.push({ source, prior });
  };

  // Product evidence first so the chunk budget is not spent only on guidance.
  const dossierIds = new Set(store.dossierDocs.map((d) => d.id));
  for (const raw of store.sources) {
    if (raw.system === "GUIDANCE") continue;
    if (dossierIds.has(raw.id)) continue;
    push(enrichSource(raw), 0);
  }

  if (programId) {
    for (const d of store.dossierDocs) {
      if (d.programId !== programId) continue;
      if (!sectionTagged(d.ctdSections, sectionId)) continue;
      const existing = store.sources.find((s) => s.id === d.id);
      const source =
        existing ??
        ({
          id: d.id,
          title: d.title,
          type: d.type,
          version: d.version,
          pages: 1,
          system: "EDMS",
          effectiveDate: d.uploadedAt.slice(0, 10),
          excerpt: d.excerpt,
          fullText: d.excerpt,
          programId,
        } satisfies SourceDocument);
      push({ ...source, programId }, 0.45);
    }
  }

  for (const sop of store.sops) {
    if (sop.status !== "effective") continue;
    if (!sectionTagged(sop.ctdSections, sectionId)) continue;
    push(sopAsSource(sop), 0.15);
  }

  for (const g of store.sources.filter((s) => s.system === "GUIDANCE")) {
    if (!sectionTagged(g.ctdSections, sectionId)) continue;
    push(g, 0.28);
  }

  return out;
}

function guidanceSpecificity(source: SourceDocument, sectionId: string): number {
  const tags = source.ctdSections ?? [];
  if (
    tags.some(
      (c) =>
        c !== "All" &&
        (c === sectionId ||
          sectionId.startsWith(`${c}.`) ||
          c.startsWith(`${sectionId}.`))
    )
  ) {
    return 2;
  }
  if (tags.includes("All")) return 1;
  return 0;
}

/** Numeric grounding must come from product evidence, not Corpus B rules. */
export function productEvidenceText(hits: RetrievalHit[]): string {
  return hits
    .filter((h) => h.source.system !== "GUIDANCE")
    .map((h) => hitText(h))
    .join("\n");
}

function buildQuery(
  sectionId: string,
  instruction: string | undefined,
  programId?: string
): string {
  const domain = inferDomain(sectionId);
  const reqs = listRequirements({
    ctdSection: sectionId,
    status: "published",
    regions: store.programs.find((p) => p.id === programId)?.regions,
  });
  const reqTerms = reqs
    .slice(0, 8)
    .map((r) => r.text)
    .join(" ");
  return [
    sectionId,
    sectionTitle(sectionId),
    inferDomain(sectionId),
    ...(DOMAIN_KEYWORDS[domain] ?? []),
    instruction ?? "",
    reqTerms,
  ].join(" ");
}

export function retrieveForSection(
  sectionId: string,
  query?: string,
  programId?: string
): RetrievalHit[] {
  const domain = inferDomain(sectionId);
  const hints = SECTION_SOURCE_HINTS[sectionId] ?? [];
  const domainKeys = DOMAIN_KEYWORDS[domain] ?? [];
  const qText = buildQuery(sectionId, query, programId);

  const candidates = collectCandidateSources(sectionId, programId);
  const prepared: {
    source: SourceDocument;
    chunk: SourceChunk;
    prior: number;
  }[] = [];

  for (const c of candidates) {
    const chunks = chunkSource(c.source);
    for (const chunk of chunks) {
      prepared.push({ source: c.source, chunk, prior: c.prior });
      if (prepared.length >= MAX_CHUNKS_SCORED) break;
    }
    if (prepared.length >= MAX_CHUNKS_SCORED) break;
  }

  if (!prepared.length) return [];

  const index = buildBm25(
    prepared.map((p) => ({ id: p.chunk.chunkId, text: p.chunk.text }))
  );
  const rawBm25 = prepared.map((p) => bm25Score(index, qText, p.chunk.chunkId));
  const bm25 = normalizeScores(rawBm25);

  const scored = prepared.map((p, i) => {
    let score = bm25[i] * 0.55 + p.prior;
    const blob = `${p.source.title} ${p.chunk.text} ${p.source.type}`.toLowerCase();
    if (hints.includes(p.source.id)) score += 0.2;
    if (domainKeys.some((k) => blob.includes(k))) score += 0.08;
    if (blob.includes(sectionId.toLowerCase())) score += 0.12;
    if (p.source.system === "LIMS" || p.source.system === "EDC") score += 0.08;
    if (p.source.system === "GUIDANCE") {
      score += 0.06 + guidanceSpecificity(p.source, sectionId) * 0.08;
    }
    return { ...p, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const productSlots = TOP_CHUNKS - GUIDANCE_SLOTS;
  const selected: typeof scored = [];
  const selectedIds = new Set<string>();
  const perSource = new Map<string, number>();
  const PER_SOURCE_CAP = 3;
  const countGuidance = () =>
    selected.filter((r) => r.source.system === "GUIDANCE").length;
  const countProduct = () => selected.length - countGuidance();

  for (const row of scored) {
    if (row.score < MIN_SCORE && selected.length >= 3) continue;
    if (selectedIds.has(row.chunk.chunkId)) continue;
    const isGuidance = row.source.system === "GUIDANCE";
    if (isGuidance && countGuidance() >= GUIDANCE_SLOTS) continue;
    if (!isGuidance && countProduct() >= productSlots) continue;
    if ((perSource.get(row.source.id) ?? 0) >= PER_SOURCE_CAP) continue;
    selected.push(row);
    selectedIds.add(row.chunk.chunkId);
    perSource.set(row.source.id, (perSource.get(row.source.id) ?? 0) + 1);
    if (selected.length >= TOP_CHUNKS) break;
  }

  const byId = new Map(prepared.map((p) => [p.chunk.chunkId, p]));
  for (const row of [...selected]) {
    if (selected.length >= TOP_CHUNKS + 4) break;
    for (const delta of [-1, 1] as const) {
      const nid = adjacentChunkId(row.chunk, delta);
      if (!nid || selectedIds.has(nid)) continue;
      const neighbor = byId.get(nid);
      if (!neighbor) continue;
      selected.push({ ...neighbor, score: row.score * 0.85 });
      selectedIds.add(nid);
    }
  }

  selected.sort((a, b) => b.score - a.score);

  const guidanceIn = selected.filter((r) => r.source.system === "GUIDANCE").length;
  if (guidanceIn < GUIDANCE_SLOTS) {
    for (const row of scored) {
      if (row.source.system !== "GUIDANCE") continue;
      if (selectedIds.has(row.chunk.chunkId)) continue;
      selected.push(row);
      selectedIds.add(row.chunk.chunkId);
      if (
        selected.filter((r) => r.source.system === "GUIDANCE").length >=
        GUIDANCE_SLOTS
      ) {
        break;
      }
    }
    selected.sort((a, b) => b.score - a.score);
  }

  return selected.slice(0, TOP_CHUNKS + 4).map((row) => ({
    source: row.source,
    score: row.score,
    snippet: row.chunk.text.slice(0, 280),
    chunkId: row.chunk.chunkId,
    page: row.chunk.page,
    text: row.chunk.text,
    charStart: row.chunk.charStart,
    charEnd: row.chunk.charEnd,
  }));
}

export function formatRetrievalForPrompt(
  hits: RetrievalHit[],
  maxChars = MAX_PROMPT_CHARS
): string {
  const groups = new Map<string, RetrievalHit[]>();
  const order: string[] = [];
  for (const h of hits) {
    if (!groups.has(h.source.id)) {
      groups.set(h.source.id, []);
      order.push(h.source.id);
    }
    groups.get(h.source.id)!.push(h);
  }

  const parts: string[] = [];
  let used = 0;
  let n = 0;
  for (const id of order) {
    const group = groups.get(id)!;
    const s = group[0].source;
    n += 1;
    const kind =
      s.system === "GUIDANCE"
        ? "REGULATORY RULE (Corpus B — not product data)"
        : "PRODUCT EVIDENCE";
    let block = `[${n}] sourceId=${s.id}
title=${s.title}
type=${s.type} version=${s.version} system=${s.system} (${kind})
effectiveDate=${s.effectiveDate}`;
    for (const h of group) {
      const page = h.page != null ? `page ${h.page}` : "page unknown";
      block += `\n\n-- ${page} (${h.chunkId}) --\n${hitText(h)}`;
    }
    if (used + block.length > maxChars) {
      const remain = maxChars - used - 40;
      if (remain > 240) {
        parts.push(`${block.slice(0, remain)}\n[truncated]`);
      }
      break;
    }
    parts.push(block);
    used += block.length;
  }
  return parts.join("\n\n---\n\n");
}

export function assertAllowlisted(sourceId: string): boolean {
  const s = store.sources.find((x) => x.id === sourceId);
  return !!s && ALLOWLIST_SYSTEMS.has(s.system);
}

export function sourcesForSection(
  sectionId: string,
  programId?: string
): SourceDocument[] {
  const hits = retrieveForSection(sectionId, undefined, programId);
  const seen = new Set<string>();
  const unique: SourceDocument[] = [];
  for (const h of hits) {
    if (seen.has(h.source.id)) continue;
    seen.add(h.source.id);
    unique.push(h.source);
  }
  if (unique.length > 0) return unique;
  return store.sources
    .filter(
      (s) =>
        ALLOWLIST_SYSTEMS.has(s.system) && sourceVisibleToProgram(s, programId)
    )
    .slice(0, 4);
}
