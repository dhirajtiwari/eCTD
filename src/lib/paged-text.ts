/**
 * Split uploaded SOP / data-room text on ===PAGE n=== markers
 * so provenance overlay can address real pages.
 */
export interface PagedBody {
  pagesContent: { page: number; text: string; charOffset: number }[];
  fullText: string;
  excerpt: string;
  pages: number;
}

const PAGE_RE = /===\s*PAGE\s+(\d+)\s*===/gi;

export function splitPagedText(raw: string): PagedBody {
  const text = raw.replace(/\r\n/g, "\n").trim();
  const matches = [...text.matchAll(PAGE_RE)];
  if (matches.length === 0) {
    return {
      pagesContent: [{ page: 1, text, charOffset: 0 }],
      fullText: text,
      excerpt: text.slice(0, 480),
      pages: 1,
    };
  }

  const pagesContent: PagedBody["pagesContent"] = [];
  const parts: string[] = [];
  let offset = 0;

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const page = Number(m[1]) || i + 1;
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    const body = text.slice(start, end).trim();
    pagesContent.push({ page, text: body, charOffset: offset });
    parts.push(body);
    offset += body.length + 2;
  }

  const fullText = parts.join("\n\n");
  return {
    pagesContent,
    fullText,
    excerpt: parts.slice(0, 2).join("\n\n").slice(0, 480),
    pages: pagesContent.length,
  };
}
