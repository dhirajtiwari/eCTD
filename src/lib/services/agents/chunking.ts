/**
 * Page-aware chunking so retrieval can score spans of a large CSR/report
 * instead of a 480-character excerpt.
 */
import type { SourceDocument } from "@/lib/types";

export interface SourceChunk {
  chunkId: string;
  sourceId: string;
  page?: number;
  text: string;
  charStart: number;
  charEnd: number;
}

const TARGET_CHARS = 1100;
const OVERLAP_CHARS = 160;
const MAX_CHUNKS_PER_SOURCE = 80;

function splitLong(text: string, charStart: number): { text: string; charStart: number; charEnd: number }[] {
  if (text.length <= TARGET_CHARS) {
    return [{ text, charStart, charEnd: charStart + text.length }];
  }
  const parts: { text: string; charStart: number; charEnd: number }[] = [];
  let i = 0;
  while (i < text.length && parts.length < MAX_CHUNKS_PER_SOURCE) {
    let end = Math.min(text.length, i + TARGET_CHARS);
    if (end < text.length) {
      const window = text.slice(i, end);
      const breakAt = Math.max(
        window.lastIndexOf("\n\n"),
        window.lastIndexOf(". "),
        window.lastIndexOf("\n")
      );
      if (breakAt > TARGET_CHARS * 0.4) end = i + breakAt + 1;
    }
    const slice = text.slice(i, end).trim();
    if (slice) {
      parts.push({
        text: slice,
        charStart: charStart + i,
        charEnd: charStart + end,
      });
    }
    if (end >= text.length) break;
    i = Math.max(end - OVERLAP_CHARS, i + 1);
  }
  return parts;
}

export function chunkSource(source: SourceDocument): SourceChunk[] {
  const pages = source.pagesContent;
  if (pages?.length) {
    const out: SourceChunk[] = [];
    let n = 0;
    for (const p of pages) {
      const pieces = splitLong(p.text, p.charOffset);
      for (let i = 0; i < pieces.length; i++) {
        const piece = pieces[i];
        out.push({
          chunkId: `${source.id}:p${p.page}:c${i}`,
          sourceId: source.id,
          page: p.page,
          text: piece.text,
          charStart: piece.charStart,
          charEnd: piece.charEnd,
        });
        n += 1;
        if (n >= MAX_CHUNKS_PER_SOURCE) return out;
      }
    }
    if (out.length) return out;
  }

  const full = (source.fullText || source.excerpt || "").trim();
  if (!full) return [];
  return splitLong(full, 0).map((piece, i) => ({
    chunkId: `${source.id}:c${i}`,
    sourceId: source.id,
    page: 1,
    text: piece.text,
    charStart: piece.charStart,
    charEnd: piece.charEnd,
  }));
}

export function adjacentChunkId(chunk: SourceChunk, deltaPage: -1 | 1): string | null {
  if (chunk.page == null) return null;
  const m = /^(.+):p(\d+):c(\d+)$/.exec(chunk.chunkId);
  if (!m) return null;
  return `${m[1]}:p${chunk.page + deltaPage}:c0`;
}
