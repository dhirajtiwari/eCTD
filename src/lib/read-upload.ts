/**
 * Client-side text extraction for SOP / dossier uploads.
 * Text formats are read as-is. PDFs get a best-effort stream extract
 * (not a certified OCR path).
 */
const TEXT_EXT = new Set(["txt", "md", "csv", "json", "xml", "html", "htm"]);

export async function readUploadFile(file: File): Promise<{
  title: string;
  body: string;
  fileName: string;
  extracted: boolean;
}> {
  const fileName = file.name;
  const title = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  const ext = (fileName.split(".").pop() ?? "").toLowerCase();

  if (TEXT_EXT.has(ext) || file.type.startsWith("text/")) {
    const body = (await file.text()).trim();
    return { title, body, fileName, extracted: body.length > 0 };
  }

  if (ext === "pdf" || file.type === "application/pdf") {
    const body = extractPdfStrings(await file.arrayBuffer());
    return {
      title,
      body:
        body ||
        `[PDF uploaded: ${fileName}. Paste extracted text so drafting can ground on this file.]`,
      fileName,
      extracted: body.length > 0,
    };
  }

  return {
    title,
    body: `[File uploaded: ${fileName}. Paste a text excerpt so drafting can ground on this document.]`,
    fileName,
    extracted: false,
  };
}

function extractPdfStrings(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let raw = "";
  const limit = Math.min(bytes.length, 2_000_000);
  for (let i = 0; i < limit; i++) raw += String.fromCharCode(bytes[i]);

  const chunks: string[] = [];
  const tj = /\((?:\\.|[^\\)]){3,}\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = tj.exec(raw))) {
    const inner = m[0].slice(1, m[0].lastIndexOf(")"));
    const cleaned = inner
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, " ")
      .replace(/\\(.)/g, "$1")
      .trim();
    if (/[A-Za-z]{3,}/.test(cleaned)) chunks.push(cleaned);
  }
  return chunks.join(" ").replace(/\s+/g, " ").trim().slice(0, 20000);
}
