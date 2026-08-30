/**
 * Corpus B — pinned regulatory guidance used at Generate time.
 * Loads markdown working extracts / official extracts from data/guidance/.
 */
import fs from "fs";
import path from "path";
import type { Region, SourceDocument, SourcePage } from "@/lib/types";
import { splitPagedText } from "@/lib/paged-text";

export interface GuidanceMeta {
  id: string;
  title: string;
  authority: Region | "ICH" | "Internal";
  version: string;
  effectiveDate: string;
  ctdSections: string[];
  sourceUrl: string;
  kind: "official-extract" | "working-extract" | "official";
}

const HEADER_KEYS = [
  "id",
  "title",
  "authority",
  "version",
  "effectiveDate",
  "ctdSections",
  "sourceUrl",
  "kind",
] as const;

function parseMarkdown(raw: string): { meta: GuidanceMeta; body: string } | null {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const fields: Record<string, string> = {};
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (!line.trim()) {
      i += 1;
      break;
    }
    const m = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    if (!m || !HEADER_KEYS.includes(m[1] as (typeof HEADER_KEYS)[number])) break;
    fields[m[1]] = m[2].trim();
    i += 1;
  }
  if (!fields.id || !fields.title) return null;
  const body = lines.slice(i).join("\n").trim();
  const ctdSections = (fields.ctdSections ?? "All")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    meta: {
      id: fields.id,
      title: fields.title,
      authority: (fields.authority as GuidanceMeta["authority"]) ?? "ICH",
      version: fields.version || "1.0",
      effectiveDate: fields.effectiveDate || "2000-01-01",
      ctdSections,
      sourceUrl: fields.sourceUrl || "",
      kind: (fields.kind as GuidanceMeta["kind"]) || "working-extract",
    },
    body,
  };
}

function pagesFromBody(body: string): {
  pagesContent: SourcePage[];
  fullText: string;
  excerpt: string;
  pages: number;
} {
  const paged = splitPagedText(body);
  return {
    pagesContent: paged.pagesContent,
    fullText: paged.fullText,
    excerpt: paged.excerpt,
    pages: paged.pages,
  };
}

export function loadGuidanceDocuments(): SourceDocument[] {
  const dir = path.join(process.cwd(), "data", "guidance");
  if (!fs.existsSync(dir)) return [];
  const out: SourceDocument[] = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".md") || name.toLowerCase() === "readme.md") continue;
    const raw = fs.readFileSync(path.join(dir, name), "utf8");
    const parsed = parseMarkdown(raw);
    if (!parsed) continue;
    const paged = pagesFromBody(parsed.body);
    out.push({
      id: parsed.meta.id,
      title: parsed.meta.title,
      type: "Guidance",
      version: parsed.meta.version,
      pages: paged.pages,
      system: "GUIDANCE",
      effectiveDate: parsed.meta.effectiveDate,
      excerpt: paged.excerpt,
      fullText: paged.fullText,
      pagesContent: paged.pagesContent,
      ctdSections: parsed.meta.ctdSections,
      authority: parsed.meta.authority,
    });
  }
  return out;
}

/** Reload from disk on each call so new extracts appear after save without a process restart. */
export function getGuidanceSeed(): SourceDocument[] {
  return loadGuidanceDocuments();
}
