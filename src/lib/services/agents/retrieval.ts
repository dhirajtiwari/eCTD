/**
 * ARC-02 Retrieval / grounding layer
 * Scoped to ingested/approved sources only — no general web retrieval.
 */
import { store } from "@/lib/store/memory-store";
import type { SourceDocument } from "@/lib/types";
import { inferDomain } from "@/lib/section-meta";

const ALLOWLIST_SYSTEMS = new Set([
  "EDMS",
  "QMS",
  "LIMS",
  "CTMS",
  "EDC",
  "RIM",
  "Safety",
]);

/** Section → preferred source IDs for grounded demo retrieval */
const SECTION_SOURCE_HINTS: Record<string, string[]> = {
  "1.1": ["RIM-APP-NX", "COV-TMP-01"],
  "1.2": ["RIM-APP-NX", "COV-TMP-01"],
  "1.14.1": ["RIM-APP-NX", "CSR-301", "SPEC-DP-50"],
  "2.3": ["M3-QOS-SRC", "R-2291", "SPEC-DP-50", "STP-DP-019"],
  "2.5": ["CSR-301", "ADaM-PFS"],
  "3.2.S": ["SPEC-DP-50", "M3-QOS-SRC"],
  "3.2.S.4": ["SPEC-DP-50"],
  "3.2.P.3.3": ["SPEC-DP-50", "STP-DP-019"],
  "3.2.P.5.1": ["SPEC-DP-50", "LIMS-STAB-4421"],
  "3.2.P.8": ["R-2291", "STP-DP-019", "LIMS-STAB-4421", "PH-88"],
  "4.2.3": ["TOX-RPT-12"],
  "5.3.5.1": ["CSR-301", "ADaM-PFS"],
  "5.3.5.3": ["CSR-301", "ADaM-PFS"],
};

const DOMAIN_KEYWORDS: Record<string, string[]> = {
  cmc: ["stabil", "assay", "specification", "quality", "batch", "photo"],
  admin: ["application", "cover", "nda", "sequence", "form", "label"],
  summaries: ["overview", "summary", "qos", "clinical", "module 3"],
  clinical: ["pfs", "csr", "study", "endpoint", "safety", "efficacy", "dose"],
  nonclinical: ["tox", "noael", "toxicology", "nonclinical"],
};

export interface RetrievalHit {
  source: SourceDocument;
  score: number;
  snippet: string;
}

export function retrieveForSection(
  sectionId: string,
  query?: string
): RetrievalHit[] {
  const domain = inferDomain(sectionId);
  const hints = SECTION_SOURCE_HINTS[sectionId] ?? [];
  const q = (query ?? "").toLowerCase();
  const domainKeys = DOMAIN_KEYWORDS[domain] ?? [];

  return store.sources
    .filter((s) => ALLOWLIST_SYSTEMS.has(s.system))
    .map((source) => {
      const blob = `${source.title} ${source.excerpt} ${source.type} ${source.id}`.toLowerCase();
      let score = 0;

      if (hints.includes(source.id)) score += 0.75;
      if (domainKeys.some((k) => blob.includes(k))) score += 0.25;
      if (q) {
        for (const t of q.split(/\s+/).filter((x) => x.length > 3)) {
          if (blob.includes(t)) score += 0.15;
        }
      }
      // Soft boost for section number mentions
      if (blob.includes(sectionId.toLowerCase())) score += 0.2;
      if (source.system === "LIMS" || source.system === "EDC") score += 0.02;

      return {
        source,
        score,
        snippet: source.excerpt.slice(0, 280),
      };
    })
    .filter((h) => h.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

export function assertAllowlisted(sourceId: string): boolean {
  const s = store.sources.find((x) => x.id === sourceId);
  return !!s && ALLOWLIST_SYSTEMS.has(s.system);
}

export function sourcesForSection(sectionId: string): SourceDocument[] {
  const hits = retrieveForSection(sectionId);
  if (hits.length > 0) return hits.map((h) => h.source);
  return store.sources.filter((s) => ALLOWLIST_SYSTEMS.has(s.system)).slice(0, 4);
}
