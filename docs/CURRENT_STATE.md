# Current Application State — Aether eCTD Platform

**As of:** 2026-08-30 (WS5 theming + design-system pass + clocks / edit-delta / allow-list)  
**Repo:** https://github.com/dhirajtiwari/eCTD  
**Runtime:** Next.js 16 App Router · React 19 · TypeScript · Tailwind 4  

This document is the **source of truth for what is implemented today** (demo/scaffold). It does not claim production GxP validation or agency-certified eCTD tooling.

---

## 1. Product summary

Two product modules + cross-cutting controls, as specified in the handoff:

| Module | Intent | Implementation status |
|---|---|---|
| **Module 1** — Guidelines & requirements | Ingest guidance/SOPs → structured requirements → knowledge graph / query | **UI + mock/API scaffold** (sources, requirements list, NL query, change feed, checklist gaps) — not live agency crawlers |
| **Module 2** — Dossier drafting & assembly | Agentic draft → review → publish | **Core demo path working**: LLM draft, provenance, multi-tier review, e-sign gate, validation, leaf export, ZIP package |
| **Cross-cutting** | Grounding, audit, multi-region, portfolio | Provenance + audit + CoU registry + portfolio dashboard **demoed**; multi-tenant/Part 11 MFA not production-grade |

---

## 2. Screens (UI routes)

| Route | Screen | Key capabilities live today |
|---|---|---|
| `/` | Home | Guided 6-step start + programs, readiness, intel, **regulatory clocks** (planned submit / due / IR / commitments) |
| `/programs/[programId]` | Dossier plan & sources | ICH-style leaves, **per-dossier data room**, focus module, links to draft/validate |
| `/drafting/[sectionId]` | Draft (step 4) | 3-pane: sources (highlight) · editor · citation map/agents; Generate; Edit/Save; Submit review; **back to data room**; **DOCX/PDF leaf download** |
| `/review` | Review & sign | Approve / reject / escalate; multi-tier advance; **e-sign dialog** (meaning + demo MFA) |
| `/validation/[programId]` | Validate & package | Validate, CV keywords, remediate, assemble, **wire hyperlinks**, **dossier TOC PDF**, **eCTD ZIP** |
| `/lifecycle/[programId]` | Lifecycle preview | Cumulative / sequence archive style views |
| `/requirements` | Requirements Q&A | Requirement units + **NL knowledge query** (LLM if key set) |
| `/guidelines` | Guidance changes | Change cards, connector toggles, crawl/notify demo |
| `/audit` | Audit trail | Event stream, inspection pack export |
| `/governance` | AI model controls | CoU registry, generation events, policy copy; **FDA 7-step credibility framework**; **retrieval allow-list**; human-edit Δ% on events; credibility inspection pack export |
| `/standards` | HA standards | Pinned FDA/EMA/ICH/PMDA/HC/MHRA/TGA/Swissmedic eCTD 3.2.2 vs 4.0 status; **AI-directive column** (FDA/EMA/MHRA) |
| `/sops` | Company SOPs | Upload company SOPs (file or paste), fetch official pubs, alignment vs guidance, human revise / mark effective |
| `/programs/new` | Start a dossier | Responsible user: type, regions, eCTD version, study ID, due date, planned submit, focus module |
| ⌘K | Command palette | Jump to screens / actions · **Appearance: Light / Dark / System** |

**Wayfinding (16 Aug):** Persistent **1–6 step strip** under the title bar; sidebar grouped as Start here / This dossier / Rules & evidence. Same routes and APIs — labels and next-step banners only.

**Design system:** Ink/Paper/Verified/Pending/Flagged palette · **chrome** token (always-dark sidebar/primary) · Space Grotesk + Inter + IBM Plex Mono · Provenance chips · density-first instrument layout · **Light / Dark / System appearance** (`data-theme`, localStorage `aether-appearance`) · breadcrumbs in the top bar (see UX spec + screenshots under `docs/ui-reference-screenshots/`).

---

## 3. Agentic AI / LLM

| Piece | Location | Behavior |
|---|---|---|
| LangGraph pipeline | `src/lib/ai/langgraph-pipeline.ts` | `plan → retrieve → draft → verify` |
| OpenAI | `src/lib/ai/config.ts` | Default **`gpt-4o-mini`** via `OPENAI_API_KEY` / `OPENAI_MODEL` |
| Structured draft | `src/lib/ai/schemas.ts` | Markdown paragraphs + **verbatim quotes** for provenance |
| Critic | same pipeline | Independent LLM verification; can flag unsupported claims |
| Fallback | `orchestrator.ts` + `specialists.ts` / `cmc-agent.ts` | Deterministic templates if no API key or LLM error |
| Grounding | retrieval allow-list | **Dossier files → effective SOPs → library** (EDMS/QMS/LIMS/SOP) — no open web |

**Human gate:** content cannot become `final` without signatory e-sign with meaning (M2-25 / CC-07). AI drafts stay editable / reviewable.

---

## 4. Provenance & traceability

| Capability | Implementation |
|---|---|
| Provenance fields | `snippet`, `claimText`, `page`, `charStart`/`charEnd`, `matchScore`, `blockId` |
| Source pages | `src/lib/data/source-pages.ts` multi-page bodies |
| Resolver | `src/lib/provenance-core.ts` (client-safe) + `services/provenance.ts` (server/store) |
| Citation map | Right rail on drafting — claim → source quote |
| Source highlight | Left pane + **Source overlay** modal (amber span, page tabs) |
| Export appendix | DOCX/PDF leaf §5 lists citations |

---

## 5. Export & packaging

| Deliverable | How | Notes |
|---|---|---|
| **DOCX leaf** | Drafting toolbar or `GET /api/export/section/:id?format=docx` | Authoring intermediate; US Letter; TOC bookmarks; provenance section |
| **PDF leaf** | Drafting toolbar or `?format=pdf` | US Letter; standard fonts; draft banner unless `final`; provenance + eCTD notes |
| **Dossier TOC PDF** | Validation or `GET /api/export/dossier-toc/:programId` | All leaves + hyperlink matrix |
| **eCTD ZIP** | Validation **Download eCTD ZIP** or `GET /api/export/package/:programId` | Folder tree with backbone XML, `m1–m5` PDFs (content or stub), `util/*` |
| **Wire hyperlinks** | Validation button / `action: wire-hyperlinks` | Fills `relativeHref` on edges; JSON in ZIP |

**Standards doc:** `docs/ECTD_DOCUMENT_STANDARDS.md`  
**Important:** ZIP/XML are **structural demos**, not agency-certified validators.

ZIP shape:

```
{APP}/seq{NNNN}/
  index.xml | submission.xml
  us/us-regional.xml
  util/dossier-toc.pdf
  util/hyperlinks.json
  util/manifest.json
  util/readme.txt
  m1/… m5/*.pdf
  m5/stf-….xml
```

---

## 6. API surface (complete)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/programs` | Portfolio (`?summary=1` includes **clocks**); `?wizard=1` for submission-type options |
| POST | `/api/programs` | Create dossier (M2-01) — own CTD skeleton + empty data room |
| GET | `/api/programs/:id` | Content plan + commitments |
| GET/POST | `/api/programs/:id/documents` | Dossier-specific data room (M2-14) |
| GET/PUT | `/api/drafts/:sectionId` | Load draft / save human edits (`?programId=` scopes retrieval) |
| POST | `/api/drafts/:sectionId/generate` | LangGraph LLM generate; pins SOP versions (M1-17) |
| GET/POST | `/api/sops` | SOP library; `action: fetch \| align \| revise \| status \| acknowledge` |
| POST | `/api/drafts/:sectionId/submit-review` | Enter review chain |
| GET/POST | `/api/review` | List; approve/reject/escalate/esign/comment |
| GET/POST | `/api/requirements` | Requirements; crawl/notify |
| POST | `/api/requirements/query` | NL KB query |
| GET/POST | `/api/validation/:programId` | validate, assemble, download meta, gateway-export, remediate, keywords, wire-hyperlinks |
| GET | `/api/export/section/:sectionId` | `format=pdf\|docx` binary download |
| GET | `/api/export/dossier-toc/:programId` | Comprehensive TOC PDF |
| GET | `/api/export/package/:programId` | Full eCTD ZIP binary |
| GET | `/api/audit` | Events; inspection pack |
| GET | `/api/agents/activity` | Agent rail |
| GET | `/api/sources/:id` | Source + optional highlight params |
| GET/POST | `/api/governance` | CoU / generation events |
| GET/POST | `/api/lifecycle/:programId` | Lifecycle / cumulative |
| GET | `/api/standards` | Versioned HA eCTD catalog (`?region=FDA`) |
| POST | `/api/system/reset` | Reset demo store |

---

## 7. Data & persistence

- **Store:** `src/lib/store/memory-store.ts` — in-memory singleton (process RAM)  
- **Optional durability:** `.data/store.json` (gitignored) snapshot on mutate; lost if the file is deleted  
- **Seed data:** `src/lib/data/mock.ts` programs, TOC, requirements, sources, reviews  
- **Realistic fixtures:** `fixtures/e2e/` — multi-page SOPs + NX-402 dossier sources (`npm run test:e2e:realistic`)  
- **Roles:** `src/lib/users.ts` + sidebar “Act as” for demo personas  
- **Not present:** Postgres, S3, Redis, SSO, job queue, certified validator  

---

## 8. What is **not** production-ready (gaps still open)

From `GAP_ANALYSIS.md` and implementation reality:

- Live FDA/EMA/ICH website crawlers (today: HA catalog ingest + mock change feed)  
- Binary SOP/PDF OCR store, virus scan, checksum (text/PDF extract is demo-grade)  
- Training-gated SOP effective dating / QMS connector (Veeva QMS)  
- Real RIM/LIMS/EDC bidirectional integrations  
- Agency-certified eCTD validation engines  
- True PDF font embedding suite / PDF/A / production hyperlink integrity in Acrobat  
- Part 11 MFA e-sign, immutable WORM audit store, CSV/CSA packages  
- Multi-tenant ABAC, air-gap deploy, full IDMP/SPOR  
- Specialist agents for all domains fully LLM-parity (CMC path strongest)  

---

## 9. Local setup

```bash
git clone https://github.com/dhirajtiwari/eCTD.git
cd eCTD
cp .env.example .env.local   # set OPENAI_API_KEY
npm install
npm run dev                  # http://localhost:3000
```

**Secrets:** never commit `.env.local` (gitignored). Rotate any key that was pasted into chat.

---

## 10. Document map

| Document | Role |
|---|---|
| **This file (`CURRENT_STATE.md`)** | What the app does **now** |
| `README.md` | Quick start + routes + export how-to |
| `ARCHITECTURE.md` | Layers + full API table |
| `ECTD_DOCUMENT_STANDARDS.md` | FDA/ICH leaf & package rules for exporters |
| `GAP_ANALYSIS.md` | Spec vs industry gaps |
| `IMPLEMENTATION_PLAN.md` | Hardening backlog / acceptance |
| `eCTD-Agentic-AI-Platform-Feature-Spec.md` | Original engineering handoff (**as-is requirements**) |
| `eCTD-Agentic-AI-Platform-UX-UI-Design.md` | Original UX handoff (**as-is**) |
| `ui-reference-screenshots/` | Visual reference pack |
| `ENTERPRISE_eCTD_MARKET_AND_GUIDELINES_RESEARCH.md` | Global eCTD guidelines, market tools, enterprise roadmap |
| `SOP_AND_DOSSIER_WORKFLOW.md` | SOP + data-room flow vs GxP and market tools |
| `TEST_RUN_2026-08-16.md` | Last e2e results + where audits live |
| `REGULATION_REVIEW_2026-08.md` | HA catalog review log (15 Aug) |
| `REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md` | Dated plan: AI credibility + UI/UX + standards + gaps (WS0–4) |
| `REGULATORY_CONFORMANCE_REVIEW_2026-08-30.md` | Full rule-set conformance matrix + code/security pass |
| `REGULATION_REVIEW_2026-08-30.md` | HA catalog re-review + AI-directive tracking (30 Aug) |
| `UI_UX_REVIEW_2026-08-30.md` | Screen-by-screen + end-to-end workflow review + fix backlog |
Original feature/UX specs describe **target product scope** and are kept **as-is**. This file describes **implemented demo scope**. Use both: specs for roadmap, CURRENT_STATE for the running app.

---

## 11. Tests and audits (where to look)

| Kind | Location |
|---|---|
| Last recorded run | [`TEST_RUN_2026-08-16.md`](TEST_RUN_2026-08-16.md) — 55/55 realistic, 67/67 platform. **30 Aug follow-on:** realistic **62/62** (credibility + correspondence + clocks + allow-list + edit-delta). |
| How to re-run | `npm run test:e2e:realistic` then `npm run test:e2e` (dev server up) |
| Fixture documents | `fixtures/e2e/` |
| Live audit UI | `/audit` · inspection pack `GET /api/audit?pack=1&entityId=3.2.P.8` |
| Generation events | `/governance` · `GET /api/governance?events=1` |
| Local snapshot | `.data/store.json` (gitignored; **reset by e2e**) |

E2e scripts call `POST /api/system/reset`. The durable evidence of a passing run is this repo’s test-run markdown, not the leftover store.
