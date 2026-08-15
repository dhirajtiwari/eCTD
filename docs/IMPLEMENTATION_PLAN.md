# Implementation Plan — Dossier Workflow Hardening

**Date:** 2026-08-16 (SOP/data-room/fixtures complete; P0–P5 + P3.x + P4.x done as demo)  
**Goal:** Make the Aether eCTD scaffold a trustworthy end-to-end demo of regulatory dossier processing: multi-program, multi-section drafting, multi-tier review with e-sign finalization, validation, package assembly/download, and live audit — all API-backed and tested.

**Latest test record:** [`TEST_RUN_2026-08-16.md`](TEST_RUN_2026-08-16.md) — realistic suite 55/55, platform suite 67/67.

## Scope (in)

| Phase | Deliverable | Acceptance |
|---|---|---|
| P0 | Multi-program wiring, no hardcoding | Content plan respects `programId`; portfolio/TOC/draft/review use APIs |
| P1 | Multi-domain agents + editable drafts | Modules 1–5 generate; human edit saves via PUT; no wrong-section fallback |
| P2 | Multi-tier review + e-sign gate | Approve advances tiers; signatory e-sign sets `final`; gate enforced |
| P3 | Publishing package | Validation suite; assemble generates backbone XML + leaf manifest; download works |
| P4 | Live chrome | Agent activity, commitments, guidelines actions append audit; role context |
| P5 | Tests + run | Build green; scripted API flow passes; dev server for review |

## Scope (out / still scaffold)

- Real LLM providers, real EDMS/LIMS/RIM connectors, FDA ESG network submit  
- Production Part 11 WORM storage, MFA IdP, CSV/CSA package  
- Full ICH validation criteria engines for all regions  

## Architecture decisions

1. Keep in-memory store; add optional JSON file snapshot under `.data/` for restart continuity in local demos.  
2. Specialist agents use LangGraph + OpenAI when `OPENAI_API_KEY` is set; deterministic templates remain the fallback.  
3. Publishing agent remains non-LLM: builds `index.xml` / RPS skeleton + package JSON for download.  
4. Review chain is fixed SOP order: author → qc → scientific → regulatory_lead → qa → signatory.

## Demo happy path (post-implementation)

1. Dashboard loads programs from API  
2. Open Content Plan for any program  
3. Draft `3.2.P.8` (or `2.5`, `1.2`, …) → Generate → edit → Save  
4. Submit for review → advance tiers → signatory e-sign → `final`  
5. Validation → Assemble → Download package  
6. Audit → Export inspection pack  

## Risk notes

Not a production filing system. Package XML is structural demo output for workflow validation, not agency-certified.

---

## Phase 3 — HA catalog alignment (2026-08-15)

| Phase | Deliverable | Acceptance |
|---|---|---|
| P3.1 | Versioned HA standards catalog | `/standards` + `/api/standards` list FDA/EMA/PMDA/HC/MHRA/TGA/Swissmedic with v4 dates |
| P3.2 | Validation rule hooks | FDA-FC-01, EMA-VC-11, PMDA-V4-01, PATH-150, PDF-PAGE-01 emitted from catalog |
| P3.3 | eCTD v4 backbone | submissionUnit + document UUID + ICH CV package pin + checksum-type |
| P3.4 | Docs + E2E | Regulation review doc; e2e covers catalog, TOC PDF, section PDF |

## Phase 2 — Regulatory depth (2026-08-12)

Extends P0–P5 with GAP-priority capabilities:

| Phase | Deliverable | Acceptance |
|---|---|---|
| P2.1 | Generation events + CoU registry | Every generate writes structured event; `/api/governance` lists CoU + events |
| P2.2 | CV keywords, hyperlink graph, remediation | Assign keywords; repair links; Remediate clears CV/STF/HL issues |
| P2.3 | Lifecycle cumulative preview | `/lifecycle/:id` as-agency-sees + set lifecycle op + archive sequence |
| P2.4 | Role switcher + MFA e-sign UI | Sidebar act-as; signatory requires MFA checkbox + meaning |
| P2.5 | Tests | Extended E2E green; production server for review |

## Phase 4 — SOP library, dossier start, fixtures (2026-08-16)

| Phase | Deliverable | Acceptance | Status |
|---|---|---|---|
| P4.1 | SOP library | `/sops` upload, fetch official pubs, align, revise, mark effective | **Done** |
| P4.2 | Dossier wizard + data room | `/programs/new`; per-program documents; retrieval isolation | **Done** |
| P4.3 | SOP version pin | Generate records `sopVersionsUsed` (M1-17) | **Done** |
| P4.4 | Realistic fixtures | `fixtures/e2e/` multi-page SOPs + NX-402 CMC/CSR/tox/admin | **Done** |
| P4.5 | E2E | `npm run test:e2e:realistic` green; results in `TEST_RUN_2026-08-16.md` | **Done** |

### Still open (enterprise, not demo)

- Live HA website crawl, QMS training gate, Veeva/EDMS connectors  
- Postgres + blob store + WORM audit (replace `.data/store.json`)  
- Agency-certified validator and gateway  
- MFA IdP e-sign, CSV/CSA package
