import { store } from "@/lib/store/memory-store";
import type { RequirementUnit } from "@/lib/types";
import { recordAudit } from "./audit";
import { fetchAndAlignSops } from "./sops";

export function listRequirements(opts?: {
  ctdSection?: string;
  status?: RequirementUnit["status"];
}): RequirementUnit[] {
  let rows = store.requirements;
  if (opts?.ctdSection) {
    rows = rows.filter(
      (r) =>
        r.ctdSection === opts.ctdSection ||
        r.ctdSection === "All" ||
        opts.ctdSection!.startsWith(r.ctdSection)
    );
  }
  if (opts?.status) {
    rows = rows.filter((r) => r.status === opts.status);
  }
  return rows;
}

export function getSubmissionChecklist(programId: string) {
  const program = store.programs.find((p) => p.id === programId);
  if (!program) return null;
  const reqs = store.requirements.filter((r) => r.status === "published");
  // Simplified gap resolution against mock TOC readiness
  const gaps = store.tocLeaves
    .filter((l) => l.readiness === "gap" || l.readiness === "partial")
    .map((l) => ({
      section: l.section,
      title: l.title,
      readiness: l.readiness,
      relatedRequirements: reqs
        .filter((r) => r.ctdSection === l.section || l.section.startsWith(r.ctdSection))
        .map((r) => r.id),
    }));
  return {
    programId,
    programCode: program.code,
    regions: program.regions,
    pathway: program.pathway,
    checklistSize: reqs.length,
    gaps,
    requirements: reqs,
  };
}

/**
 * Natural-language knowledge query (M1-18) — grounded answers only from graph.
 * Uses OpenAI when configured; otherwise extractive fallback.
 */
export async function queryKnowledgeBase(question: string): Promise<{
  answer: string;
  citations: { id: string; source: string; paragraph: string }[];
  abstained: boolean;
  modelVersion?: string;
  llmUsed?: boolean;
}> {
  const q = question.toLowerCase();
  const hits = store.requirements.filter((r) => {
    const blob = `${r.text} ${r.ctdSection} ${r.source}`.toLowerCase();
    const terms = q.split(/\s+/).filter((t) => t.length > 3);
    return terms.some((t) => blob.includes(t)) || blob.includes("stability");
  });

  if (hits.length === 0) {
    recordAudit({
      actor: "Knowledge Query Agent",
      actorType: "agent",
      action: "FLAG",
      entity: "Query",
      entityId: "kb",
      detail: `Abstain — insufficient graph support for: "${question.slice(0, 120)}"`,
      modelVersion: "kb-query",
    });
    return {
      answer:
        "Insufficient support in the ingested requirement graph. No answer generated (CC-04 abstention).",
      citations: [],
      abstained: true,
      llmUsed: false,
    };
  }

  const related = hits.slice(0, 6);
  const citations = related.map((r) => ({
    id: r.id,
    source: r.source,
    paragraph: r.sourceParagraph,
  }));

  try {
    const { llmEnabled, createChatModel, getDraftModelName } = await import(
      "@/lib/ai/config"
    );
    if (llmEnabled()) {
      const { z } = await import("zod");
      const { HumanMessage, SystemMessage } = await import(
        "@langchain/core/messages"
      );
      const model = createChatModel({ temperature: 0.1, maxTokens: 1200 });
      const schema = z.object({
        answerMarkdown: z.string(),
        abstained: z.boolean(),
        usedRequirementIds: z.array(z.string()),
      });
      const structured = model.withStructuredOutput(schema, {
        name: "kb_answer",
      });
      const corpus = related
        .map(
          (r) =>
            `${r.id} | ${r.obligation} | CTD ${r.ctdSection} | ${r.source} ${r.sourceParagraph}\n${r.text}`
        )
        .join("\n\n");
      const out = await structured.invoke([
        new SystemMessage(
          "You are a regulatory intelligence analyst. Answer ONLY from the requirement units provided. Cite requirement IDs inline like [req-001]. If insufficient, set abstained=true and explain. Use clear Markdown."
        ),
        new HumanMessage(`Question: ${question}\n\nRequirement units:\n${corpus}`),
      ]);
      const modelVersion = getDraftModelName();
      recordAudit({
        actor: "Knowledge Query Agent (LLM)",
        actorType: "agent",
        action: "GENERATE",
        entity: "Query",
        entityId: "kb",
        detail: `LLM answered with ${out.usedRequirementIds?.length ?? citations.length} citations`,
        modelVersion,
        sources: out.usedRequirementIds?.length
          ? out.usedRequirementIds
          : related.map((r) => r.id),
      });
      return {
        answer: out.answerMarkdown,
        citations,
        abstained: out.abstained,
        modelVersion,
        llmUsed: true,
      };
    }
  } catch (e) {
    console.error("[queryKnowledgeBase] LLM failed, using extractive", e);
  }

  const answer = related.map((r) => r.text).join(" ");
  recordAudit({
    actor: "Knowledge Query Agent",
    actorType: "agent",
    action: "GENERATE",
    entity: "Query",
    entityId: "kb",
    detail: `Extractive answer with ${related.length} citations`,
    modelVersion: "kb-extractive",
    sources: related.map((r) => r.id),
  });

  return {
    answer: answer || related[0].text,
    citations,
    abstained: false,
    modelVersion: "kb-extractive",
    llmUsed: false,
  };
}

export function listGuidelineChanges() {
  return store.guidelineChanges;
}

/** Demo crawl job — official catalog fetch + SOP alignment (M1-02 / M1-05) */
export function runGuidelineCrawl(actor: string) {
  const result = fetchAndAlignSops(actor);
  recordAudit({
    actor,
    actorType: "system",
    action: "INGEST",
    entity: "Guideline",
    entityId: `crawl-${Date.now()}`,
    detail: `Scheduled crawl: official HA catalog + SOP alignment · ${result.newChanges} new publication(s) · ${result.findings.length} SOP finding(s)`,
    modelVersion: "crawler@2026.08",
  });
  store.persist();
  return {
    ok: true,
    checked: result.checked,
    newChanges: result.newChanges,
    sopFindings: result.findings.length,
    changes: store.guidelineChanges,
  };
}

export function notifyProgramOwners(changeId: string, actor: string) {
  const change = store.guidelineChanges.find((g) => g.id === changeId);
  if (!change) return { ok: false as const, error: "Change not found" };
  recordAudit({
    actor,
    actorType: "human",
    action: "FLAG",
    entity: "Guideline",
    entityId: changeId,
    detail: `Notified owners for programs ${change.affectedPrograms.join(
      ", "
    )} · sections ${change.affectedSections.join(", ")}`,
  });
  store.persist();
  return { ok: true as const, change };
}
