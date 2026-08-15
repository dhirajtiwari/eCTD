/**
 * Client-safe provenance helpers (no fs / store imports).
 */
import type {
  CitationLink,
  Confidence,
  DraftBlock,
  ProvenanceRef,
  SourceDocument,
  SourcePage,
} from "@/lib/types";
import { enrichSource, SOURCE_PAGES } from "@/lib/data/source-pages";

export interface OverlayHighlight {
  source: SourceDocument;
  provenance: ProvenanceRef;
  pages: SourcePage[];
  activePage: number;
  charStart: number;
  charEnd: number;
  snippet: string;
  draftClaim?: string;
  blockId?: string;
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .trim();
}

export function locateSnippet(
  fullText: string,
  quote: string
): { start: number; end: number; score: number; matched: string } | null {
  if (!fullText || !quote?.trim()) return null;
  const q = quote.trim();

  let idx = fullText.indexOf(q);
  if (idx >= 0) {
    return { start: idx, end: idx + q.length, score: 1, matched: q };
  }

  const lower = fullText.toLowerCase();
  const qLower = q.toLowerCase();
  idx = lower.indexOf(qLower);
  if (idx >= 0) {
    return {
      start: idx,
      end: idx + q.length,
      score: 0.95,
      matched: fullText.slice(idx, idx + q.length),
    };
  }

  const normFull = normalize(fullText);
  const normQ = normalize(q);
  if (normQ.length >= 12 && normFull.includes(normQ)) {
    // Approximate: find a distinctive substring
    const mid = q.slice(0, Math.min(40, q.length));
    const mIdx = lower.indexOf(mid.toLowerCase());
    if (mIdx >= 0) {
      return {
        start: mIdx,
        end: Math.min(fullText.length, mIdx + q.length),
        score: 0.8,
        matched: fullText.slice(mIdx, Math.min(fullText.length, mIdx + q.length)),
      };
    }
  }

  const words = q.split(/\s+/).filter((w) => w.length > 3);
  if (words.length >= 3) {
    for (let len = Math.min(words.length, 12); len >= 3; len--) {
      for (let i = 0; i <= words.length - len; i++) {
        const window = words.slice(i, i + len).join(" ");
        const wIdx = lower.indexOf(window.toLowerCase());
        if (wIdx >= 0) {
          return {
            start: wIdx,
            end: wIdx + window.length,
            score: 0.55 + len / 40,
            matched: fullText.slice(wIdx, wIdx + window.length),
          };
        }
      }
    }
  }

  const token =
    q.match(/DP-\d{4}/)?.[0] ||
    q.match(/\d{2}\.\d%/)?.[0] ||
    q.match(/\d{2}\s*°C/)?.[0];
  if (token) {
    const tIdx = fullText.indexOf(token);
    if (tIdx >= 0) {
      const start = Math.max(0, tIdx - 40);
      const end = Math.min(fullText.length, tIdx + token.length + 80);
      return {
        start,
        end,
        score: 0.4,
        matched: fullText.slice(start, end),
      };
    }
  }

  return null;
}

export function pageForOffset(
  pages: SourcePage[] | undefined,
  charStart: number
): number | undefined {
  if (!pages?.length) return undefined;
  let current = pages[0].page;
  for (const p of pages) {
    if (charStart >= p.charOffset) current = p.page;
    else break;
  }
  return current;
}

export function resolveProvenanceAgainstSource(
  prov: ProvenanceRef,
  source: SourceDocument | undefined,
  opts?: { claimText?: string; blockId?: string }
): ProvenanceRef {
  if (!source) {
    return {
      ...prov,
      blockId: opts?.blockId ?? prov.blockId,
      claimText: opts?.claimText ?? prov.claimText,
      matchScore: 0,
    };
  }

  const enriched = enrichSource(source);
  const fullText = enriched.fullText ?? enriched.excerpt;
  const quote = prov.snippet?.trim() || prov.claimText?.trim() || "";
  let located = quote ? locateSnippet(fullText, quote) : null;

  if (!located && opts?.claimText) {
    located = locateSnippet(fullText, opts.claimText);
  }

  if (!located && prov.paragraph) {
    const paraHit = locateSnippet(fullText, prov.paragraph);
    if (paraHit) {
      const end = Math.min(fullText.length, paraHit.start + 320);
      located = {
        start: paraHit.start,
        end,
        score: 0.5,
        matched: fullText.slice(paraHit.start, end),
      };
    }
  }

  if (!located && prov.page && enriched.pagesContent) {
    const page = enriched.pagesContent.find((p) => p.page === prov.page);
    if (page) {
      located = {
        start: page.charOffset,
        end: page.charOffset + Math.min(page.text.length, 280),
        score: 0.35,
        matched: page.text.slice(0, 280),
      };
    }
  }

  if (!located) {
    located = {
      start: 0,
      end: Math.min(200, fullText.length),
      score: 0.15,
      matched: fullText.slice(0, Math.min(200, fullText.length)),
    };
  }

  const page =
    prov.page ??
    pageForOffset(enriched.pagesContent, located.start) ??
    undefined;

  return {
    ...prov,
    sourceDoc: enriched.title,
    snippet: located.matched.trim(),
    charStart: located.start,
    charEnd: located.end,
    page,
    matchScore: located.score,
    blockId: opts?.blockId ?? prov.blockId,
    claimText: opts?.claimText ?? prov.claimText,
    confidence: prov.confidence,
  };
}

export function resolveBlockProvenanceWithSources(
  blocks: DraftBlock[],
  sources: SourceDocument[]
): DraftBlock[] {
  const byId = new Map(sources.map((s) => [s.id, s]));
  // Also allow SOURCE_PAGES-only enrichment via empty stub
  for (const id of Object.keys(SOURCE_PAGES)) {
    if (!byId.has(id)) {
      byId.set(id, {
        id,
        title: id,
        type: "Document",
        version: "1",
        pages: 1,
        system: "EDMS",
        effectiveDate: "",
        excerpt: SOURCE_PAGES[id].excerpt,
        fullText: SOURCE_PAGES[id].fullText,
        pagesContent: SOURCE_PAGES[id].pagesContent,
      });
    }
  }

  return blocks.map((b) => {
    if (!b.provenance?.length) return b;
    const claim =
      b.type === "narrative" || b.type === "flag"
        ? b.content.replace(/[#*_`]/g, "").slice(0, 240)
        : b.content;
    return {
      ...b,
      provenance: b.provenance.map((p) =>
        resolveProvenanceAgainstSource(p, byId.get(p.sourceId), {
          claimText: claim,
          blockId: b.id,
        })
      ),
    };
  });
}

export function buildCitationMapFromBlocks(
  blocks: DraftBlock[],
  sources: SourceDocument[]
): CitationLink[] {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const links: CitationLink[] = [];
  for (const b of blocks) {
    if (!b.provenance?.length) continue;
    const draftSnippet =
      b.type === "heading"
        ? b.content
        : b.content.replace(/\s+/g, " ").slice(0, 160);
    for (const p of b.provenance) {
      const resolved = resolveProvenanceAgainstSource(p, byId.get(p.sourceId), {
        claimText: draftSnippet,
        blockId: b.id,
      });
      const source = byId.get(resolved.sourceId);
      links.push({
        id: resolved.id,
        blockId: b.id,
        blockType: b.type,
        draftSnippet,
        provenance: resolved,
        sourceTitle: source?.title ?? resolved.sourceDoc,
        resolved: (resolved.matchScore ?? 0) >= 0.4,
      });
    }
  }
  return links;
}

export function buildOverlayHighlightClient(
  provenance: ProvenanceRef,
  sources: SourceDocument[],
  opts?: { draftClaim?: string; blockId?: string }
): OverlayHighlight | null {
  const source =
    sources.find((s) => s.id === provenance.sourceId) ||
    (SOURCE_PAGES[provenance.sourceId]
      ? enrichSource({
          id: provenance.sourceId,
          title: provenance.sourceDoc || provenance.sourceId,
          type: "Document",
          version: "1",
          pages: 1,
          system: "EDMS",
          effectiveDate: "",
          excerpt: SOURCE_PAGES[provenance.sourceId].excerpt,
        })
      : undefined);
  if (!source) return null;

  const resolved = resolveProvenanceAgainstSource(provenance, source, {
    claimText: opts?.draftClaim,
    blockId: opts?.blockId,
  });
  const enriched = enrichSource(source);
  const pages =
    enriched.pagesContent ??
    [{ page: 1, text: enriched.fullText ?? enriched.excerpt, charOffset: 0 }];
  const activePage =
    resolved.page ??
    pageForOffset(pages, resolved.charStart ?? 0) ??
    pages[0].page;

  return {
    source: enriched,
    provenance: resolved,
    pages,
    activePage,
    charStart: resolved.charStart ?? 0,
    charEnd: resolved.charEnd ?? 0,
    snippet: resolved.snippet ?? "",
    draftClaim: opts?.draftClaim ?? resolved.claimText,
    blockId: opts?.blockId ?? resolved.blockId,
  };
}

export function splitHighlightForPage(
  page: SourcePage,
  charStart: number,
  charEnd: number
): { before: string; highlight: string; after: string; hasHighlight: boolean } {
  const pageStart = page.charOffset;
  const pageEnd = page.charOffset + page.text.length;
  const hStart = Math.max(charStart, pageStart);
  const hEnd = Math.min(charEnd, pageEnd);
  if (hEnd <= hStart || charEnd <= pageStart || charStart >= pageEnd) {
    return {
      before: page.text,
      highlight: "",
      after: "",
      hasHighlight: false,
    };
  }
  const localStart = hStart - pageStart;
  const localEnd = hEnd - pageStart;
  return {
    before: page.text.slice(0, localStart),
    highlight: page.text.slice(localStart, localEnd),
    after: page.text.slice(localEnd),
    hasHighlight: true,
  };
}

export function confidenceFromScore(score: number): Confidence {
  if (score >= 0.85) return "high";
  if (score >= 0.5) return "medium";
  return "low";
}
