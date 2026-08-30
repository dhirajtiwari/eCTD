/**
 * ARC-04 / CC-06 Independent verification agent
 */
import type { DraftBlock, Confidence } from "@/lib/types";
import { productEvidenceText, type RetrievalHit } from "./retrieval";
import { store } from "@/lib/store/memory-store";
import { lintNumericClaims } from "../numeric-lint";

export interface CriticFinding {
  blockId: string;
  severity: "pass" | "warn" | "fail";
  message: string;
}

export interface CriticReport {
  passed: boolean;
  findings: CriticFinding[];
  overallConfidence: Confidence;
  modelVersion: string;
}

export function runCriticPass(
  blocks: DraftBlock[],
  retrieval: RetrievalHit[]
): CriticReport {
  const findings: CriticFinding[] = [];
  const sourceIds = new Set(retrieval.map((r) => r.source.id));
  const corpus = productEvidenceText(retrieval);
  const numeric = lintNumericClaims(
    blocks.filter((b) => b.type === "narrative"),
    corpus
  );
  for (const n of numeric.findings) {
    findings.push({
      blockId: n.blockId,
      severity: "fail",
      message: n.message,
    });
  }

  for (const block of blocks) {
    if (block.type === "heading") continue;

    if (block.type === "flag" || block.confidence === "abstain") {
      findings.push({
        blockId: block.id,
        severity: "warn",
        message: "Abstention preserved — human ownership required",
      });
      continue;
    }

    if (block.type === "table") {
      const hasDataset = block.provenance?.some((p) => p.datasetId);
      findings.push({
        blockId: block.id,
        severity: hasDataset ? "pass" : "fail",
        message: hasDataset
          ? "Tabular content bound to validated dataset (CC-03)"
          : "Table lacks dataset provenance — blocked",
      });
      continue;
    }

    if (block.isAi) {
      const prov = block.provenance ?? [];
      if (prov.length === 0) {
        findings.push({
          blockId: block.id,
          severity: "fail",
          message: "AI narrative has no provenance (CC-01 violation)",
        });
        continue;
      }
      const grounded = prov.every(
        (p) => sourceIds.has(p.sourceId) || storeHasSource(p.sourceId)
      );
      const hedged =
        /not fully supported|proposed|pending|would require|do not assert|no assignment|not assigned/i.test(
          block.content
        );
      const shelfClaim = /(?:shelf[-\s]?life[^\n.]{0,40}?|supports? (?:a )?)(\d+)\s*-?\s*month/i.exec(
        block.content
      );
      if (shelfClaim && !hedged) {
        const months = Number(shelfClaim[1]);
        const dataMentions = [
          ...corpus.matchAll(
            /(?:through|at the|after)\s+(\d+)\s*-?\s*month/gi
          ),
        ].map((m) => Number(m[1]));
        const maxData = dataMentions.length ? Math.max(...dataMentions) : 0;
        const sourcesReject =
          new RegExp(
            `${months}\\s*-?\\s*month[^.]{0,80}(would require|not support|pending)`,
            "i"
          ).test(corpus) ||
          (maxData > 0 && months > maxData);
        if (sourcesReject || (/24\s*month/i.test(block.content) && maxData && maxData < 24)) {
          findings.push({
            blockId: block.id,
            severity: "fail",
            message: `Numeric shelf-life claim (${months} months) is not supported by the data-room snapshot`,
          });
          continue;
        }
      }
      findings.push({
        blockId: block.id,
        severity: grounded ? "pass" : "warn",
        message: grounded
          ? "Claims corroborated against retrieval set"
          : "Partial source match — medium confidence",
      });
    }
  }

  const failed = findings.some((f) => f.severity === "fail");
  const warned = findings.some((f) => f.severity === "warn");

  return {
    passed: !failed,
    findings,
    overallConfidence: failed ? "low" : warned ? "medium" : "high",
    modelVersion: "critic@2026.07.4",
  };
}

function storeHasSource(id: string): boolean {
  return store.sources.some((s) => s.id === id);
}
