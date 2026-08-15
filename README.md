# Aether eCTD — Agentic Regulatory Submission Platform

Source-grounded agentic drafting, regulatory requirement knowledge graph, multi-tier review, and eCTD validation/publishing for GxP **demo** environments.

**Repository:** https://github.com/dhirajtiwari/eCTD  

For a full inventory of what works today vs. roadmap specs, read **[`docs/CURRENT_STATE.md`](docs/CURRENT_STATE.md)**.

## Quick start

```bash
npm install
cp .env.example .env.local   # set OPENAI_API_KEY for LLM drafting
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Press **⌘K** for the command palette.

```bash
npm run build && npm start   # production
npm run test:e2e             # API flow test (dev server must be running)
npm run test:e2e:realistic   # NX-402 fixtures: SOPs + data room + draft + ZIP
```

## Documentation (`docs/`)

| File | Description |
|---|---|
| **[`CURRENT_STATE.md`](docs/CURRENT_STATE.md)** | **Implemented app state** (screens, AI, export, APIs, gaps) |
| **[`ENTERPRISE_eCTD_MARKET_AND_GUIDELINES_RESEARCH.md`](docs/ENTERPRISE_eCTD_MARKET_AND_GUIDELINES_RESEARCH.md)** | **Market + guidelines research** (global eCTD, v4.0, tools, enterprise roadmap) |
| [`REGULATION_REVIEW_2026-08.md`](docs/REGULATION_REVIEW_2026-08.md) | Aug 2026 HA review log — what changed in app + docs |
| [`SOP_AND_DOSSIER_WORKFLOW.md`](docs/SOP_AND_DOSSIER_WORKFLOW.md) | SOP library, data room, dossier start vs GxP and market tools |
| [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Layers, full API table, provenance & package builder |
| [`ECTD_DOCUMENT_STANDARDS.md`](docs/ECTD_DOCUMENT_STANDARDS.md) | FDA/ICH leaf PDF rules + ZIP package layout |
| [`GAP_ANALYSIS.md`](docs/GAP_ANALYSIS.md) | Spec vs 2026 regulatory practice gaps |
| [`IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) | Hardening plan & acceptance criteria |
| [`TEST_RUN_2026-08-16.md`](docs/TEST_RUN_2026-08-16.md) | Last e2e results + where audits live |
| [`eCTD-Agentic-AI-Platform-Feature-Spec.md`](docs/eCTD-Agentic-AI-Platform-Feature-Spec.md) | Original engineering handoff (**target** scope) |
| [`eCTD-Agentic-AI-Platform-UX-UI-Design.md`](docs/eCTD-Agentic-AI-Platform-UX-UI-Design.md) | Original UX handoff (**target** IA/design) |
| [`ui-reference-screenshots/`](docs/ui-reference-screenshots/) | Visual ground truth (12 PNGs) |
| [`CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md`](docs/CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md) | Portable redesign prompt for other apps |

Original feature/UX specs describe the **full product vision**. `CURRENT_STATE.md` describes the **running demo**.

## Screens

| Route | Screen |
|---|---|
| `/` | Portfolio Dashboard |
| `/programs/[programId]` | Content Plan / TOC |
| `/drafting/[section]` | Drafting — LLM generate, provenance overlay, **DOCX/PDF**, review submit |
| `/review` | Multi-tier review + signatory e-sign |
| `/validation/[programId]` | Validation, hyperlinks, assemble, **dossier TOC**, **eCTD ZIP** |
| `/lifecycle/[programId]` | Cumulative lifecycle preview |
| `/requirements` | Requirement explorer + NL query |
| `/guidelines` | Guideline change feed |
| `/audit` | Audit log / inspection pack |
| `/governance` | Model CoU registry |
| `/standards` | HA eCTD v3.2.2 / v4.0 catalog (FDA, EMA, PMDA, …) |
| `/sops` | Company SOP library + alignment vs guidance |
| `/programs/new` | New dossier wizard (type, study, dates) |

## Demo happy path

1. `/sops` — upload company SOP (file or paste) → **Fetch official pubs** → mark effective  
2. `/` → **New dossier** — type, study ID, due date, planned submit, focus module  
3. Content plan → **Dossier data room** — upload CSR / CoA / stability text for *this* dossier  
4. `/drafting/3.2.P.8?programId=…` → **Generate** (LangGraph + OpenAI if key set; retrieval = dossier → SOP → library)  
4. Click a **provenance chip** → source overlay with highlight  
5. **Edit** narrative → **Save** → **Submit for review**  
6. `/review` → approve through tiers → signatory e-sign  
7. Download **PDF leaf** / **DOCX** from drafting toolbar  
8. `/validation/prg-nx-401` → validate → **Wire hyperlinks** → **Dossier TOC PDF** → **Download eCTD ZIP**  
9. `/audit` → inspection pack · `/governance` → CoU events  

## Capabilities (current)

- **LangGraph + LangChain + OpenAI** (`gpt-4o-mini`) drafting with structured provenance quotes  
- Template fallback if no API key  
- Citation map + page-level source highlight overlay  
- Multi-tier review + mandatory human finalization  
- Leaf **DOCX** / **PDF** (US Letter, control block, provenance appendix)  
- **eCTD ZIP**: backbone XML, `m1–m5` PDFs, `util/dossier-toc.pdf`, `util/hyperlinks.json`  
- In-memory store + optional local snapshot  

### OpenAI

```bash
# .env.local (never commit)
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

### Export APIs

```bash
curl -OJ "http://localhost:3000/api/export/section/3.2.P.8?format=docx&programId=prg-nx-401"
curl -OJ "http://localhost:3000/api/export/section/3.2.P.8?format=pdf&programId=prg-nx-401"
curl -OJ "http://localhost:3000/api/export/dossier-toc/prg-nx-401"
curl -OJ "http://localhost:3000/api/export/package/prg-nx-401"
```

### Reset demo data

```bash
curl -X POST http://localhost:3000/api/system/reset
```

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind · LangGraph · LangChain · OpenAI · docx · pdf-lib · jszip · Lucide

## GxP note

This is a **functional scaffold / demo**, not a validated computerized system. Production needs CSV/CSA, Part 11 controls, certified eCTD validators, and real connectors. Package XML/PDF structure is illustrative, not agency-certified.
