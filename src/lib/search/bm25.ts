/**
 * In-process BM25 over chunked source text.
 * Used as the lexical half of hybrid retrieval (no external search service).
 */

const STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "are",
  "was",
  "were",
  "been",
  "have",
  "has",
  "had",
  "not",
  "but",
  "its",
  "into",
  "than",
  "then",
  "also",
  "only",
  "over",
  "under",
  "such",
  "per",
  "may",
  "can",
  "should",
  "shall",
  "must",
  "will",
]);

const K1 = 1.2;
const B = 0.75;

export function tokenize(text: string): string[] {
  const matches = text
    .toLowerCase()
    .match(/[a-z][a-z0-9%./-]{1,}|[0-9]+(?:\.[0-9]+)?%?/g);
  if (!matches) return [];
  return matches.filter((t) => t.length > 1 && !STOP.has(t));
}

export interface Bm25Index {
  n: number;
  avgdl: number;
  df: Map<string, number>;
  docs: Map<string, { tf: Map<string, number>; dl: number }>;
}

export function buildBm25(docs: { id: string; text: string }[]): Bm25Index {
  const df = new Map<string, number>();
  const docMap = new Map<string, { tf: Map<string, number>; dl: number }>();
  let totalLen = 0;

  for (const d of docs) {
    const tokens = tokenize(d.text);
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    docMap.set(d.id, { tf, dl: tokens.length });
    totalLen += tokens.length;
  }

  return {
    n: docs.length,
    avgdl: docs.length ? totalLen / docs.length : 0,
    df,
    docs: docMap,
  };
}

export function bm25Score(
  index: Bm25Index,
  query: string,
  docId: string
): number {
  const doc = index.docs.get(docId);
  if (!doc || !index.n) return 0;
  let score = 0;
  const seen = new Set<string>();
  for (const t of tokenize(query)) {
    if (seen.has(t)) continue;
    seen.add(t);
    const df = index.df.get(t) ?? 0;
    if (!df) continue;
    const idf = Math.log(1 + (index.n - df + 0.5) / (df + 0.5));
    const f = doc.tf.get(t) ?? 0;
    const denom = f + K1 * (1 - B + B * (doc.dl / (index.avgdl || 1)));
    score += idf * ((f * (K1 + 1)) / (denom || 1));
  }
  return score;
}

/** Scale raw BM25 scores in a candidate set to 0–1. */
export function normalizeScores(raw: number[]): number[] {
  const max = Math.max(0, ...raw);
  if (max <= 0) return raw.map(() => 0);
  return raw.map((s) => s / max);
}
