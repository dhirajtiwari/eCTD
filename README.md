# Aether eCTD — Agentic Regulatory Submission Platform

Source-grounded agentic drafting, regulatory requirement knowledge graph, multi-tier review, and eCTD validation/publishing for GxP environments.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Press **⌘K** for the command palette.

Production build:

```bash
npm run build && npm start
```

End-to-end API flow test (server must be running):

```bash
npm run test:e2e
# or: node scripts/e2e-dossier-flow.mjs http://localhost:3000
```

## Documentation (`docs/`)

| File | Description |
|---|---|
| [`IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) | Hardening plan & acceptance criteria |
| [`CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md`](docs/CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md) | **Portable prompt** for redesigning another (Vite) eCTD app UI to match this design system |
| [`ui-reference-screenshots/`](docs/ui-reference-screenshots/) | **12 PNGs** visual ground truth for Claude Code (+ `README.md` index) |
| [`eCTD-Agentic-AI-Platform-Feature-Spec.md`](docs/eCTD-Agentic-AI-Platform-Feature-Spec.md) | Engineering feature specification |
| [`eCTD-Agentic-AI-Platform-UX-UI-Design.md`](docs/eCTD-Agentic-AI-Platform-UX-UI-Design.md) | UX/UI design document |
| [`GAP_ANALYSIS.md`](docs/GAP_ANALYSIS.md) | Research gaps vs regulatory practice (2026) |
| [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) | API surface, agent pipeline, grounding rules |

## Screens

| Route | Screen |
|---|---|
| `/` | Portfolio Dashboard (API) |
| `/drafting/[section]` | Drafting Workspace — multi-domain agents, edit/save, critic |
| `/review` | Review Queue — multi-tier advance + signatory e-sign |
| `/validation/[programId]` | Validation & Publishing — assemble + download XML/JSON |
| `/requirements` | Requirement Explorer + NL query API |
| `/programs/[programId]` | Content Plan / TOC (honors program id) |
| `/audit` | Audit Log + inspection pack export |
| `/guidelines` | Guideline Change Feed (crawl / notify) |
| `/governance` | Model CoU registry + generation events |
| `/lifecycle/[programId]` | Cumulative lifecycle preview & sequence archive |

## Demo happy path

1. Open `/` — portfolio from live store  
2. Open Content Plan for **NX-401** or **VR-220**  
3. Draft `3.2.P.8` (or `2.5`, `1.2`, `4.2.3`, `5.3.5.1`) → **Generate**  
4. **Edit** narrative → **Save edits**  
5. **Submit for review** → `/review` → **Approve** through tiers  
6. At **Signatory**, apply **e-sign** with meaning → section becomes `final`  
7. `/validation/prg-nx-401` → validate → **Remediate** issues / assign CV keywords → assemble → download  
8. `/lifecycle/prg-nx-401` → cumulative “as agency sees” preview · set lifecycle ops  
9. Sidebar **Act as role** → switch to QA → e-sign with MFA checkbox  
10. `/governance` → CoU registry + structured generation events  
11. `/audit` → export inspection pack  

## Backend & agentic AI

- **LangGraph** pipeline: plan → retrieve → LLM draft → LLM critic → human gate  
- **LangChain + OpenAI** (`gpt-4o-mini` by default)  
- FDA/ICH-style **Markdown** drafts with provenance chips  
- Numeric **tables** remain programmatic (CC-03), not free-text LLM  
- In-memory store with optional `.data/store.json` snapshot  
- Hard finalization gate: `final` only via signatory e-sign with meaning  

### Configure OpenAI

```bash
cp .env.example .env.local
# OPENAI_API_KEY=sk-...
# OPENAI_MODEL=gpt-4o-mini
```

### Download CTD leaves (DOCX / PDF)

From **Drafting** (`/drafting/3.2.P.8`): use **DOCX** or **PDF leaf**.

Or API:

```bash
# Authoring intermediate (Word)
curl -OJ "http://localhost:3000/api/export/section/3.2.P.8?format=docx&programId=prg-nx-401"

# eCTD leaf candidate (PDF, US Letter, provenance appendix)
curl -OJ "http://localhost:3000/api/export/section/3.2.P.8?format=pdf&programId=prg-nx-401"
```

See [`docs/ECTD_DOCUMENT_STANDARDS.md`](docs/ECTD_DOCUMENT_STANDARDS.md) for FDA/ICH structure, hyperlinks, and package rules. **Agencies receive a sequence package (XML + PDF leaves), not a single Word file.**

### Full eCTD ZIP (PDFs + backbone + TOC + hyperlinks)

From **Validation** (`/validation/prg-nx-401`):

1. **Wire hyperlinks** — compute package-relative `from -> to` paths  
2. **Dossier TOC PDF** — multi-leaf inventory + hyperlink matrix  
3. **Download eCTD ZIP** — real folder tree with leaf PDFs  

```bash
curl -OJ "http://localhost:3000/api/export/dossier-toc/prg-nx-401"
curl -OJ "http://localhost:3000/api/export/package/prg-nx-401"
```

ZIP layout: `{APP}/seq{NNNN}/index|submission.xml`, `m1–m5/*.pdf`, `util/dossier-toc.pdf`, `util/hyperlinks.json`, `util/manifest.json`.

### Reset demo data

```bash
curl -X POST http://localhost:3000/api/system/reset
```

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind · LangGraph · LangChain · OpenAI · Lucide

## GxP note

This is a functional UI + service scaffold with a complete **workflow demo**. Production requires full CSV/CSA validation, Part 11 controls, real eCTD validators, and validated connectors — not implied by the demo store alone. Package XML is structural (not agency-certified).
