/**
 * Server-side provenance: resolves against the in-memory store.
 */
import type {
  CitationLink,
  DraftBlock,
  ProvenanceRef,
  SourceDocument,
} from "@/lib/types";
import { enrichSource } from "@/lib/data/source-pages";
import { store } from "@/lib/store/memory-store";
import {
  buildCitationMapFromBlocks,
  buildOverlayHighlightClient,
  resolveBlockProvenanceWithSources,
  resolveProvenanceAgainstSource,
  type OverlayHighlight,
} from "@/lib/provenance-core";

export type { OverlayHighlight };
export {
  locateSnippet,
  pageForOffset,
  splitHighlightForPage,
  confidenceFromScore,
} from "@/lib/provenance-core";

export function getSourceById(sourceId: string): SourceDocument | undefined {
  const raw = store.sources.find((s) => s.id === sourceId);
  return raw ? enrichSource(raw) : undefined;
}

export function getAllEnrichedSources(): SourceDocument[] {
  return store.sources.map(enrichSource);
}

export function resolveProvenance(
  prov: ProvenanceRef,
  opts?: { claimText?: string; blockId?: string }
): ProvenanceRef {
  return resolveProvenanceAgainstSource(prov, getSourceById(prov.sourceId), opts);
}

export function resolveBlockProvenance(blocks: DraftBlock[]): DraftBlock[] {
  return resolveBlockProvenanceWithSources(blocks, store.sources);
}

export function buildCitationMap(blocks: DraftBlock[]): CitationLink[] {
  return buildCitationMapFromBlocks(blocks, store.sources);
}

export function buildOverlayHighlight(
  provenance: ProvenanceRef,
  opts?: { draftClaim?: string; blockId?: string }
): OverlayHighlight | null {
  return buildOverlayHighlightClient(
    provenance,
    store.sources.map(enrichSource),
    opts
  );
}
