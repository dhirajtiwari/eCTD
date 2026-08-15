# Architecture — Aether eCTD Platform

**Living architecture for the running app.** See `CURRENT_STATE.md` for product status and `TEST_RUN_2026-08-16.md` for the last e2e + audit locations.

## Layers

```
UI (App Router pages + command palette)
  → REST API (/api/*)
    → Domain services (drafts, review, validation, export, package-builder, provenance)
      → LangGraph agent pipeline (OpenAI) + deterministic publishing
      → In-memory store (+ optional .data/store.json snapshot)
```

## UI routes

| Path | Module |
|---|---|
| `/` | Portfolio dashboard |
| `/programs/[programId]` | Content plan / TOC |
| `/drafting/[sectionId]` | Drafting workspace (provenance overlay, export buttons) |
| `/review` | Multi-tier review + e-sign |
| `/validation/[programId]` | Validation, assemble, hyperlinks, ZIP / TOC |
| `/lifecycle/[programId]` | Sequence / cumulative preview |
| `/requirements` | Requirement explorer + NL query |
| `/guidelines` | Guideline change feed |
| `/audit` | Immutable-style audit + inspection pack |
| `/governance` | CoU registry + generation events |
| `/standards` | Health-authority eCTD standards catalog |
| `/sops` | Company SOP library + official-publication alignment |
| `/programs/new` | New dossier wizard |

## API surface

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/programs` | Portfolio list (`?summary=1` for KPIs + commitments + intel) |
| POST | `/api/programs` | Create dossier (type, study, dates, focus module) |
| GET | `/api/programs/:id` | Content plan + commitments |
| GET/POST | `/api/programs/:id/documents` | Per-dossier data room |
| GET/POST | `/api/sops` | SOP library; fetch / align / revise / effective-date |
| GET | `/api/drafts/:sectionId` | Draft blocks, sources, citations (`?programId=` for data-room + SOP retrieval) |
| PUT | `/api/drafts/:sectionId` | Human edit save |
| POST | `/api/drafts/:sectionId/generate` | LangGraph: plan → retrieve → LLM draft → LLM critic |
| POST | `/api/drafts/:sectionId/submit-review` | Enter multi-tier review |
| GET/POST | `/api/review` | List / approve / reject / escalate / esign / comment |
| GET | `/api/requirements` | Requirement units, checklist, guideline changes |
| POST | `/api/requirements` | `action: crawl \| notify` |
| POST | `/api/requirements/query` | Grounded NL Q&A (LLM if configured) |
| GET/POST | `/api/validation/:programId` | validate, assemble, download meta, gateway-export, remediate, keywords, **wire-hyperlinks** |
| GET | `/api/export/section/:sectionId` | Binary **PDF** or **DOCX** leaf (`?format=&programId=`) |
| GET | `/api/export/dossier-toc/:programId` | Multi-leaf comprehensive TOC PDF |
| GET | `/api/export/package/:programId` | Full **eCTD ZIP** (PDFs + XML + util/) |
| GET | `/api/sources/:id` | Source document + optional highlight |
| GET | `/api/audit` | Events; `?pack=1&entityId=` inspection export |
| GET | `/api/agents/activity` | Live agent rail |
| GET/POST | `/api/governance` | CoU registry / generation events |
| GET/POST | `/api/lifecycle/:programId` | Lifecycle / cumulative views |
| GET | `/api/standards` | HA eCTD v3.2.2 / v4.0 catalog (`?region=`) |
| POST | `/api/system/reset` | Reset demo store to seed |

## Agent pipeline (generate) — LangGraph + OpenAI

`src/lib/ai/langgraph-pipeline.ts` (`StateGraph`):

1. **plan** — Orchestrator plans sequence (no substantive prose)  
2. **retrieve** — Dossier data-room files → effective SOPs → library (ARC-02; no open web)  
3. **draft** — Domain specialist via **ChatOpenAI** + structured output (quotes required)  
4. **verify** — Independent LLM critic (CC-06); node name `verify` (not `critic` — channel collision)  
5. **Human gate** — multi-tier review; `final` only via signatory e-sign with meaning (M2-25)  
6. **Publishing** — deterministic validation + backbone + ZIP leaf PDFs (ARC-05)

**Default model:** `gpt-4o-mini`  
**Fallback:** template specialists if `OPENAI_API_KEY` missing or LLM errors  

## Provenance subsystem

```
LLM quote / template snippet
  → resolveProvenance (char offsets, page, matchScore)
  → DraftBlock.provenance[]
  → UI: ProvenanceChip · CitationMap · SourceOverlay · HighlightedSourcePane
  → Export appendix (DOCX/PDF)
```

Client-safe logic: `src/lib/provenance-core.ts` (no `fs`).  
Server store access: `src/lib/services/provenance.ts`.

## Export & package builder

| Module | Role |
|---|---|
| `export-document.ts` | Single-leaf DOCX (`docx`) + PDF (`pdf-lib`, US Letter) |
| `package-builder.ts` | Dossier TOC PDF, hyperlink wiring, **JSZip** eCTD tree |
| `validation.ts` | Validation suite, assemble metadata package, gateway flag |
| `publishing-extras.ts` | CV keywords, hyperlink graph, remediation |

## Grounding rules

- Every AI narrative block requires provenance (CC-01/02)  
- Tables bind to datasets / programmatic render (CC-03)  
- Insufficient support → abstention flag (CC-04)  
- All generation/edit/approve steps append audit events (CC-11)  
- PDF text sanitized to WinAnsi-safe glyphs for standard fonts  

## Key source directories

```
src/app/           pages + API routes
src/components/    layout, UI, provenance
src/lib/ai/        LangGraph + prompts + schemas
src/lib/services/  domain + agents + export + package
src/lib/data/      mock seed + source pages + CoU
src/lib/store/     memory store
docs/              specs, standards, current state
```

## Persistence, dependencies, and grade

This is a **demo / engineering scaffold**, not an enterprise-grade GxP platform.

| Layer | What exists today | What enterprise systems use |
|---|---|---|
| **System of record** | In-memory singleton `src/lib/store/memory-store.ts` | Postgres / Oracle + WORM audit store |
| **Durability** | Optional `.data/store.json` (gitignored) written on each mutate | WAL, backups, PITR, regional replicas |
| **Objects / files** | Document *text* lives in the JSON store; no blob store | S3 / Azure Blob + virus scan + checksum |
| **AuthN/Z** | Sidebar “Act as role” demo personas (`src/lib/users.ts`) | SSO (SAML/OIDC), RBAC + ABAC, MFA e-sign |
| **Queue / jobs** | Synchronous request path (LangGraph inside the API route) | Queue + workers for crawl, generate, publish |
| **Search / retrieval** | In-process keyword score over allow-listed excerpts | OpenSearch / vector index over versioned EDMS |
| **Integrations** | None (no Veeva, LIMS, ESG) | RIM, QMS, EDMS, LIMS, gateway adapters |
| **Observability** | `console.error` + audit event array | OpenTelemetry, SIEM, model telemetry |
| **Validation** | Structural ZIP/XML demo | Agency-certified eCTD validator |

**Runtime dependencies** (see `package.json`): Next.js 16, React 19, TypeScript, Tailwind 4, LangGraph / LangChain / OpenAI, `docx`, `pdf-lib`, `jszip`, Zod, Lucide. There is no database driver, no Redis, no object-store SDK, no auth library.

**Data flow:** UI → `/api/*` route handlers → `src/lib/services/*` → `store` (RAM + `.data/store.json`). Seed data: `src/lib/data/mock.ts`, `sops.ts`, `ha-standards-catalog.ts`. Realistic test documents: `fixtures/e2e/`.

## Original specifications

- `eCTD-Agentic-AI-Platform-Feature-Spec.md` — target feature IDs (M1/M2/CC/ARC)  
- `eCTD-Agentic-AI-Platform-UX-UI-Design.md` — personas, IA, design system  
- `GAP_ANALYSIS.md` — gaps vs practice  
- `CURRENT_STATE.md` — **implemented** demo scope  
