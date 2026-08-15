# Implementation Plan — Dossier Workflow Hardening

**Date:** 2026-08-12  
**Goal:** Make the Aether eCTD scaffold a trustworthy end-to-end demo of regulatory dossier processing: multi-program, multi-section drafting, multi-tier review with e-sign finalization, validation, package assembly/download, and live audit — all API-backed and tested.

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
2. Specialist agents remain deterministic templates (GxP-demo safe) with provenance + abstention rules.  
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

## Phase 2 — Regulatory depth (2026-08-12)

Extends P0–P5 with GAP-priority capabilities:

| Phase | Deliverable | Acceptance |
|---|---|---|
| P2.1 | Generation events + CoU registry | Every generate writes structured event; `/api/governance` lists CoU + events |
| P2.2 | CV keywords, hyperlink graph, remediation | Assign keywords; repair links; Remediate clears CV/STF/HL issues |
| P2.3 | Lifecycle cumulative preview | `/lifecycle/:id` as-agency-sees + set lifecycle op + archive sequence |
| P2.4 | Role switcher + MFA e-sign UI | Sidebar act-as; signatory requires MFA checkbox + meaning |
| P2.5 | Tests | Extended E2E green; production server for review |
