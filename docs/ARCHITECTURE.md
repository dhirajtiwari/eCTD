# Architecture — Aether eCTD Platform

## Layers

```
UI (App Router pages)
  → REST API (/api/*)
    → Domain services
      → Agent orchestration (ARC-01..06)
      → In-memory store (demo) / future validated DB
```

## API surface

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/programs` | Portfolio list (`?summary=1` for KPIs + commitments + intel) |
| GET | `/api/programs/:id` | Content plan + commitments (honors program id) |
| GET | `/api/drafts/:sectionId` | Draft blocks, domain sources, finalization gate |
| PUT | `/api/drafts/:sectionId` | Human edit save |
| POST | `/api/drafts/:sectionId/generate` | Orchestrator → retrieval → multi-domain specialist → critic |
| POST | `/api/drafts/:sectionId/submit-review` | Enter multi-tier review (`programId` optional) |
| GET/POST | `/api/review` | List / approve (advances tier) / reject / escalate / esign / comment |
| GET | `/api/requirements` | Requirement units, checklist, guideline changes |
| POST | `/api/requirements` | `action: crawl \| notify` |
| POST | `/api/requirements/query` | Grounded NL Q&A (M1-18) |
| GET/POST | `/api/validation/:programId` | Validate / assemble / download / gateway-export |
| GET | `/api/audit` | Events; `?pack=1&entityId=` inspection export |
| GET | `/api/agents/activity` | Live agent rail |
| POST | `/api/system/reset` | Reset demo store to seed |

## Agent pipeline (generate) — LangGraph + OpenAI

Implemented in `src/lib/ai/langgraph-pipeline.ts` (`StateGraph`):

1. **plan** — Orchestrator plans sequence (no substantive prose)  
2. **retrieve** — Allow-listed sources only (EDMS, QMS, LIMS, …); no open web (ARC-02)  
3. **draft** — Domain specialist via **ChatOpenAI** + structured output (FDA/ICH Markdown)  
4. **critic** — Independent LLM verification agent (CC-06)  
5. **Human gate** — multi-tier advance; `final` only via signatory e-sign with meaning (M2-25)  
6. **Publishing agent** — still deterministic validation + backbone XML + leaf checksums (ARC-05)

**Default model:** `gpt-4o-mini` (`OPENAI_MODEL` in `.env.local`)  
**Fallback:** template specialists if API key missing or LLM errors  

Store: in-memory singleton with optional `.data/store.json` snapshot for local restart continuity.

## Grounding rules

- Every AI narrative block requires provenance chips (CC-01/02)  
- Tables bind to dataset IDs and render programmatically (CC-03)  
- Insufficient support → abstention flag, not fluent guess (CC-04)  
- All steps append to immutable audit stream (CC-11)

## Original specifications

- `eCTD-Agentic-AI-Platform-Feature-Spec.md`  
- `eCTD-Agentic-AI-Platform-UX-UI-Design.md`  
- `GAP_ANALYSIS.md`  
