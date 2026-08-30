/**
 * Real backbone XML validation (ARC-05, deterministic).
 * Uses fast-xml-parser for genuine well-formedness + structural checks against
 * the eCTD v3.2.2 (index.xml) and v4.0 RPS (submission.xml) content models.
 */
import { XMLParser, XMLValidator } from "fast-xml-parser";
import type { Region, ValidationIssue } from "@/lib/types";

let counter = 0;
function issueId(code: string): string {
  counter += 1;
  return `val-xml-${code}-${counter}`;
}

const V322_MODULES = new Set([
  "m1-administrative-information-and-prescribing-information",
  "m2-common-technical-document-summaries",
  "m3-quality",
  "m4-nonclinical-study-reports",
  "m5-clinical-study-reports",
]);

const VALID_OPERATIONS = new Set(["new", "append", "replace", "delete"]);

type XmlNode = Record<string, unknown>;

function collectByKey(node: unknown, key: string, out: XmlNode[]): void {
  if (!node || typeof node !== "object") return;
  for (const [k, v] of Object.entries(node as XmlNode)) {
    if (k === key) {
      if (Array.isArray(v)) out.push(...(v as XmlNode[]));
      else out.push(v as XmlNode);
    } else if (v && typeof v === "object") {
      collectByKey(v, key, out);
    }
  }
}

/** Parse + validate a generated backbone. Returns real structural findings. */
export function validateBackboneXml(
  xml: string,
  ectdVersion: string,
  agency: Region
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const backbone = ectdVersion === "4.0" ? "submission.xml" : "index.xml";

  const wf = XMLValidator.validate(xml);
  if (wf !== true) {
    issues.push({
      id: issueId("WF"),
      severity: "error",
      code: "XML-WF-01",
      message: `${backbone} is not well-formed: ${wf.err.msg} (line ${wf.err.line}, col ${wf.err.col})`,
      agency,
      category: "xml",
    });
    return issues;
  }
  issues.push({
    id: issueId("WF-OK"),
    severity: "info",
    code: "XML-WF-00",
    message: `${backbone} is well-formed XML.`,
    agency,
    category: "xml",
  });

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    removeNSPrefix: false,
    parseTagValue: false,
    isArray: (name) => name === "leaf" || name === "component",
  });
  const doc = parser.parse(xml) as XmlNode;

  return ectdVersion === "4.0"
    ? [...issues, ...validateV40(doc, backbone, agency)]
    : [...issues, ...validateV322(doc, agency)];
}

function validateV322(doc: XmlNode, agency: Region): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const root = doc["ectd:ectd"] as XmlNode | undefined;
  if (!root) {
    issues.push({
      id: issueId("ST"),
      severity: "error",
      code: "XML-ST-01",
      message: "Root element ectd:ectd not found in v3.2.2 backbone.",
      agency,
      category: "xml",
    });
    return issues;
  }

  const xlink = root["@_xmlns:xlink"] as string | undefined;
  if (xlink !== "http://www.w3.org/1999/xlink") {
    issues.push({
      id: issueId("NS"),
      severity: "error",
      code: "XML-NS-01",
      message: `xlink namespace must be http://www.w3.org/1999/xlink (found: ${xlink ?? "none"}).`,
      agency,
      category: "xml",
    });
  }
  const dtdVersion = root["@_dtd-version"] as string | undefined;
  if (dtdVersion !== "3.2") {
    issues.push({
      id: issueId("DTD"),
      severity: "warning",
      code: "XML-DTD-01",
      message: `dtd-version should be 3.2 (found: ${dtdVersion ?? "none"}).`,
      agency,
      category: "xml",
    });
  }

  const modulesPresent = Object.keys(root).filter((k) => V322_MODULES.has(k));
  if (!modulesPresent.length) {
    issues.push({
      id: issueId("MOD"),
      severity: "error",
      code: "XML-MOD-01",
      message: "No ICH module container element (m1..m5) found under ectd:ectd.",
      agency,
      category: "xml",
    });
  }

  const leaves: XmlNode[] = [];
  collectByKey(root, "leaf", leaves);
  const problems = { id: 0, op: 0, href: 0, cs: 0, csType: 0, title: 0 };
  for (const leaf of leaves) {
    const op = leaf["@_operation"] as string | undefined;
    if (!leaf["@_ID"]) problems.id++;
    if (!op || !VALID_OPERATIONS.has(op)) problems.op++;
    if (!leaf["@_xlink:href"]) problems.href++;
    if (!leaf["@_checksum"]) problems.cs++;
    if (leaf["@_checksum-type"] !== "md5") problems.csType++;
    if (!leaf["title"]) problems.title++;
  }
  pushLeafProblems(issues, problems, leaves.length, agency, "md5");

  if (leaves.length && Object.values(problems).every((n) => n === 0)) {
    issues.push({
      id: issueId("ST-OK"),
      severity: "info",
      code: "XML-ST-00",
      message: `v3.2.2 backbone structure valid: ${modulesPresent.length} module(s), ${leaves.length} leaf node(s), all with md5 checksums.`,
      agency,
      category: "xml",
    });
  }
  return issues;
}

function validateV40(doc: XmlNode, backbone: string, agency: Region): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const su = doc["submissionUnit"] as XmlNode | undefined;
  if (!su) {
    issues.push({
      id: issueId("ST"),
      severity: "error",
      code: "XML-ST-02",
      message: "Root element submissionUnit not found in v4.0 (RPS) backbone.",
      agency,
      category: "xml",
    });
    return issues;
  }

  const required: [string, unknown][] = [
    ["id", su["id"]],
    ["code", su["code"]],
    ["statusCode", su["statusCode"]],
    ["componentOf", su["componentOf"]],
  ];
  for (const [name, val] of required) {
    if (!val) {
      issues.push({
        id: issueId(`REQ-${name}`),
        severity: "error",
        code: "XML-RPS-01",
        message: `RPS submissionUnit missing required <${name}> element.`,
        agency,
        category: "xml",
      });
    }
  }

  const submission = (su["componentOf"] as XmlNode | undefined)?.["submission"] as
    | XmlNode
    | undefined;
  const seq = (submission?.["sequenceNumber"] as XmlNode | undefined)?.["@_value"] as
    | string
    | undefined;
  if (!seq) {    issues.push({
      id: issueId("SEQ"),
      severity: "error",
      code: "XML-RPS-02",
      message: "RPS componentOf/submission/sequenceNumber@value is missing.",
      agency,
      category: "xml",
    });
  }

  const documents: XmlNode[] = [];
  collectByKey(su, "document", documents);
  const contexts: XmlNode[] = [];
  collectByKey(su, "contextOfUse", contexts);
  let missingIntegrity = 0;
  for (const d of documents) {
    const text = d["text"] as XmlNode | undefined;
    if (!text?.["integrityCheck"] || !text["@_integrityCheckAlgorithm"]) {
      missingIntegrity++;
    }
  }
  if (!documents.length) {
    issues.push({
      id: issueId("DOC"),
      severity: "error",
      code: "XML-RPS-03",
      message: "RPS backbone contains no <document> components.",
      agency,
      category: "xml",
    });
  } else if (missingIntegrity) {
    issues.push({
      id: issueId("INT"),
      severity: "error",
      code: "XML-RPS-04",
      message: `${missingIntegrity}/${documents.length} RPS document(s) missing SHA-256 integrityCheck.`,
      agency,
      category: "xml",
    });
  }

  if (documents.length && !missingIntegrity && seq) {
    issues.push({
      id: issueId("ST-OK"),
      severity: "info",
      code: "XML-ST-00",
      message: `v4.0 RPS backbone valid: sequence ${seq}, ${contexts.length} contextOfUse, ${documents.length} document(s) with SHA-256 integrity.`,
      agency,
      category: "xml",
    });
  }
  return issues;
}

function pushLeafProblems(
  issues: ValidationIssue[],
  p: { id: number; op: number; href: number; cs: number; csType: number; title: number },
  total: number,
  agency: Region,
  algo: string
): void {
  const add = (code: string, severity: ValidationIssue["severity"], n: number, what: string) => {
    if (n > 0) {
      issues.push({
        id: issueId(code),
        severity,
        code,
        message: `${n}/${total} leaf node(s) ${what}.`,
        agency,
        category: "xml",
      });
    }
  };
  add("XML-LEAF-01", "error", p.id, "missing required ID attribute");
  add("XML-LEAF-02", "error", p.op, "missing/invalid operation attribute");
  add("XML-LEAF-03", "error", p.href, "missing xlink:href attribute");
  add("XML-LEAF-04", "error", p.cs, "missing checksum attribute");
  add("XML-CS-01", "error", p.csType, `not using ${algo} checksum-type`);
  add("XML-LEAF-05", "warning", p.title, "missing <title> child");
}
