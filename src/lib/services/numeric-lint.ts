/**
 * Deterministic numeric-claim lint (CC-03).
 * Extracts quantities from draft narrative and requires each asserted
 * value to appear in the allow-listed source corpus — no LLM involved.
 */

export interface NumericClaim {
  raw: string;
  value: string;
  unit: string;
  start: number;
  hedged: boolean;
}

export interface NumericLintFinding {
  blockId: string;
  claim: string;
  message: string;
}

export interface NumericLintResult {
  findings: NumericLintFinding[];
  checked: number;
}

const UNIT =
  "%|mg(?:\\/kg)?|mcg|µg|ug|kg|g\\b|mL|ml|ng|nm|IU|iu|°C|months?|weeks?|days?|hours?|hrs?|min";

const HEDGE =
  /\b(no|not|without|pending|proposed|would require|do not assert|not assigned|no assignment|not fully supported|not support)\b/i;

function sentenceAt(text: string, index: number): string {
  const start = Math.max(0, text.lastIndexOf(".", index), text.lastIndexOf("\n", index));
  let end = text.indexOf(".", index);
  if (end < 0) end = text.length;
  return text.slice(start, end + 1);
}

function skipContext(text: string, index: number): boolean {
  const window = text.slice(Math.max(0, index - 24), index + 24);
  if (/\b(?:ich|q1[a-z]|module|section|seq(?:uence)?|cfr|ectd)\b/i.test(window)) {
    return true;
  }
  if (/\b20\d{2}\b/.test(window) && !/%|mg|month/i.test(window)) return true;
  return false;
}

export function extractNumericClaims(text: string): NumericClaim[] {
  const out: NumericClaim[] = [];
  const seen = new Set<string>();

  const push = (raw: string, value: string, unit: string, start: number) => {
    const key = `${value}|${unit.toLowerCase()}|${start}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (skipContext(text, start)) return;
    const hedged = HEDGE.test(sentenceAt(text, start));
    out.push({ raw, value, unit, start, hedged });
  };

  const qty = new RegExp(
    `(\\d+(?:\\.\\d+)?)\\s*-?\\s*(${UNIT})\\b`,
    "gi"
  );
  let m: RegExpExecArray | null;
  while ((m = qty.exec(text))) {
    push(m[0], m[1], m[2], m.index);
  }

  const range = new RegExp(
    `(\\d+(?:\\.\\d+)?)\\s*[–-]\\s*(\\d+(?:\\.\\d+)?)\\s*(%|mg|mcg)\\b`,
    "gi"
  );
  while ((m = range.exec(text))) {
    push(m[0], m[1], m[3], m.index);
    push(m[0], m[2], m[3], m.index);
  }

  const hr = /\bHR\s*[=:]?\s*(\d+(?:\.\d+)?)/gi;
  while ((m = hr.exec(text))) {
    push(m[0], m[1], "HR", m.index);
  }

  const pval = /\bp\s*=\s*(\d+(?:\.\d+)?)/gi;
  while ((m = pval.exec(text))) {
    push(m[0], m[1], "p", m.index);
  }

  return out;
}

function unitPattern(unit: string): string {
  const u = unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (/^months?$/i.test(unit)) return "months?";
  if (/^weeks?$/i.test(unit)) return "weeks?";
  if (/^days?$/i.test(unit)) return "days?";
  if (/^hours?$|^hrs?$/i.test(unit)) return "(?:hours?|hrs?)";
  if (unit === "°C" || unit === "C") return "(?:°\\s*)?C";
  if (unit === "HR") return "(?:HR\\s*[=:]?\\s*)?";
  if (unit === "p") return "(?:p\\s*=\\s*)";
  if (unit === "µg" || unit === "ug" || unit === "mcg") return "(?:µg|ug|mcg)";
  if (unit === "mL" || unit === "ml") return "m[lL]";
  return u;
}

export function claimInCorpus(claim: NumericClaim, corpus: string): boolean {
  if (!corpus) return false;
  const n = claim.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const u = unitPattern(claim.unit);
  if (claim.unit === "HR") {
    return new RegExp(`(?:HR\\s*[=:]?\\s*)?${n}\\b`, "i").test(corpus);
  }
  if (claim.unit === "p") {
    return new RegExp(`p\\s*=\\s*${n}\\b`, "i").test(corpus);
  }
  return new RegExp(`${n}\\s*-?\\s*${u}\\b`, "i").test(corpus);
}

export function lintNumericClaims(
  blocks: { id: string; type: string; content: string }[],
  corpus: string
): NumericLintResult {
  const findings: NumericLintFinding[] = [];
  let checked = 0;
  for (const b of blocks) {
    if (b.type !== "narrative") continue;
    const claims = extractNumericClaims(b.content);
    for (const c of claims) {
      if (c.hedged) continue;
      checked += 1;
      if (!claimInCorpus(c, corpus)) {
        findings.push({
          blockId: b.id,
          claim: c.raw.trim(),
          message: `Ungrounded numeric claim "${c.raw.trim()}" does not appear in allow-listed source text.`,
        });
      }
    }
  }
  return { findings, checked };
}
