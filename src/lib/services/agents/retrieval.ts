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
  "SOP",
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
  query?: string,
  programId?: string
): RetrievalHit[] {
  const domain = inferDomain(sectionId);
  const hints = SECTION_SOURCE_HINTS[sectionId] ?? [];
  const q = (query ?? "").toLowerCase();
  const domainKeys = DOMAIN_KEYWORDS[domain] ?? [];

  const sopHits: RetrievalHit[] = store.sops
    .filter(
      (s) =>
        s.status === "effective" &&
        s.ctdSections.some(
          (c) => c === sectionId || sectionId.startsWith(c) || c === "All"
        )
    )
    .map((s) => ({
      source: {
        id: s.id,
        title: `${s.code} ${s.title}`,
        type: "SOP",
        version: s.version,
        pages: 1,
        system: "SOP",
        effectiveDate: s.effectiveDate,
        excerpt: s.body,
        fullText: s.body,
        pagesContent: [{ page: 1, text: s.body, charOffset: 0 }],
      },
      score: 0.85,
      snippet: s.body.slice(0, 280),
    }));

  const dossierHits: RetrievalHit[] = programId
    ? store.dossierDocs
        .filter(
          (d) =>
            d.programId === programId &&
            (!d.ctdSections.length ||
              d.ctdSections.some(
                (c) => c === sectionId || sectionId.startsWith(c) || c === "All"
              ))
        )
        .map((d) => {
          const existing = store.sources.find((s) => s.id === d.id);
          const excerpt = existing?.excerpt ?? d.excerpt;
          return {
            source: existing ?? {
              id: d.id,
              title: d.title,
              type: d.type,
              version: d.version,
              pages: 1,
              system: "EDMS",
              effectiveDate: d.uploadedAt.slice(0, 10),
              excerpt,
              fullText: excerpt,
              pagesContent: [{ page: 1, text: excerpt, charOffset: 0 }],
            },
            score: 0.9,
            snippet: excerpt.slice(0, 280),
          };
        })
    : [];

  const dossierSourceIds = new Set(store.dossierDocs.map((d) => d.id));
  const libraryHits = store.sources
    .filter((s) => ALLOWLIST_SYSTEMS.has(s.system))
    .filter((s) => !dossierSourceIds.has(s.id))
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
    .filter((h) => h.score > 0.15);

  const merged = [...dossierHits, ...sopHits, ...libraryHits];
  const seen = new Set<string>();
  return merged
    .filter((h) => {
      if (seen.has(h.source.id)) return false;
      seen.add(h.source.id);
      return true;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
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
  if (hits.length > 0) return hits.map((h) => h.source);
  return store.sources.filter((s) => ALLOWLIST_SYSTEMS.has(s.system)).slice(0, 4);
}
