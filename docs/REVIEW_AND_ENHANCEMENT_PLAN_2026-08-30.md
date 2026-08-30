# Review & Enhancement Plan — Aether eCTD Platform

**Date:** 2026-08-30
**Author:** Engineering (regulatory-alignment + UI/UX workstream)
**Scope:** Full codebase review against the latest FDA/EMA/ICH/PMDA publications, explicit alignment to the **regulatory directives for the use of AI in eCTD/regulatory submissions**, targeted enhancements, tests, and a **screen-by-screen UI/UX + workflow review**.
**Status of repo at start:** `tsc` clean, e2e 55/55 (per `HANDOFF.md` / `TEST_RUN_2026-08-16.md`). In-memory demo scaffold; not agency-certified.
**Follow-on (same day):** WS0–4 delivered. Code + docs review against all `/docs` files found a **remaining UI design-system / theming gap** plus a few demo-feasible GAP items. **WS5–7** below close that — they were not in the original WS0–4 cut.

> This is a planning document. It defines the work items (with IDs, regulatory basis, target files, and acceptance criteria) to be executed in the order below. Nothing here claims production GxP validation.

---

## 0. Regulatory basis (latest publications consulted)

| Ref | Publication | Status / date | Relevance to this plan |
|---|---|---|---|
| **FDA-AI-1** | FDA Draft Guidance — *Considerations for the Use of Artificial Intelligence To Support Regulatory Decision-Making for Drug and Biological Products* (Docket **FDA-2024-D-4689**) | **Draft, Jan 2025** (content current 01/06/2025). Comment period closed Apr 2025; **verify finalization** before filing SLAs. | Core: **7-step risk-based credibility assessment framework**; **model risk = f(model influence, decision consequence)**; Context of Use (COU); lifecycle maintenance/monitoring. |
| **FDA-AI-2** | FDA Draft Guidance — *AI-Enabled Device Software Functions* (Jan 2025) | Draft | Device scope; used only for cross-reference terminology (total product lifecycle, PCCP). Not primary here. |
| **EMA-AI-1** | EMA *Reflection paper on the use of AI in the medicinal product lifecycle* (EMA/CHMP/CVMP/83833/2023) | **Final, Sep 2024** | Risk-based approach across lifecycle; human oversight; data governance; technical robustness; GMLP; transparency/documentation. |
| **EMA-AI-2** | EMA/HMA *Guiding principles on the use of Large Language Models in regulatory science / by regulators* | 2024–2025 | LLM-specific: human accountability, traceability, confidentiality of unpublished data, no reliance without verification. |
| **EU-AI-ACT** | Regulation (EU) 2024/1689 — **EU AI Act** (incl. GPAI obligations) | In force 2024; phased application 2025–2027 | Risk tiering, GPAI transparency/technical documentation, human oversight — informs COU risk + disclosure. Note: submission-authoring AI is generally *not* high-risk under Annex III, but transparency duties apply. |
| **GAMP5-2** | ISPE **GAMP 5 (2nd edition)** + GAMP AI/ML guidance | 2022–2025 | Computerized-system validation lifecycle for AI/ML; supports CSV/CSA + credibility plan artifacts. |
| **ICH-AI** | ICH reflection/discussion on AI & GenAI in regulatory science | Emerging (no binding guideline) | Watch item; no conformance claim — recorded for completeness. |
| **MHRA-AI** | MHRA AI regulatory strategy / AI Airlock; UK pro-innovation approach | 2024–2025 | UK divergence note for AI transparency expectations. |
| **PMDA-AI** | PMDA/MHLW discussion papers on AI use in reviews | Emerging | JP watch item. |
| **WHO-AI** | WHO guidance on AI/LMM ethics & governance for health | 2024 | Ethics/governance principles cross-reference. |
| **FDA-ECTD-1** | FDA eCTD v4.0 & Regional M1 standards (ICH IG Package, CV Package, M1 IG) | v4.0 accepted for new submissions since 2024-09-16 | WS3 catalog + backbone/CV hooks. |
| **FDA-ECTD-2** | FDA eCTD v3.2.2 Validation Criteria / File Format Spec | VC 4.5 (2025-10-20) per prior review | WS3 validation codes. |
| **EMA-ECTD-1** | EU eSubmission — EU Validation Criteria (VC) v1.1 (applicable 2026-07-15); EU CV v3; FC pilot | Per prior review | WS3 catalog + validation info codes. |
| **PMDA-1** | PMDA eCTD v4.0 mandatory 2026-04-01; JP M1 + JP CV | Per prior review | WS3 warning hooks. |
| **ICH-1** | ICH M4 (CTD), M8 (eCTD) support package (updated 2026-07-30) | Per prior review | WS3 catalog row. |
| **21 CFR Part 11 / EU Annex 11** | Electronic records & signatures | In force | WS1 audit payload + WS4 e-sign strength. |

**Primary URLs**
- FDA AI guidance: https://www.fda.gov/regulatory-information/search-fda-guidance-documents/considerations-use-artificial-intelligence-support-regulatory-decision-making-drug-and-biological
- FDA eCTD v4.0: https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v40-and-regional-m1
- EMA AI reflection paper: https://www.ema.europa.eu/en/documents/scientific-guideline/reflection-paper-use-artificial-intelligence-ai-medicinal-product-lifecycle_en.pdf
- EU AI Act: https://eur-lex.europa.eu/eli/reg/2024/1689/oj

---

## 0a. Deliverables (artifacts produced by this effort)

| Deliverable | Covers instruction | Where |
|---|---|---|
| **This plan** | "record and plan" | `docs/REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md` |
| **Regulatory Conformance Review** — full matrix mapping every applicable rule set (eCTD v3.2.2/v4.0 validation criteria, ICH M4/M8, FDA TCG, PDF specs, Part 11/Annex 11, FDA/EMA AI directives) → what the code does today → gap/severity | "check against **all** regulatory rules & guideline alignments" | `docs/REGULATORY_CONFORMANCE_REVIEW_2026-08-30.md` (**new — WS0**) |
| **AI-directive research memo** — landscape of AI-for-regulatory directives (FDA, EMA, EU AI Act, GAMP 5, ICH, MHRA, PMDA, WHO) + what each requires of a submission-authoring AI | "research … the regulatory directives and recommendations for Use of AI" | folded into WS0 report §AI + plan §0 |
| **UI/UX + Workflow Review** — screen-by-screen **and** end-to-end workflow walkthrough | "UI/UX … screen by screen and also the workflow" | `docs/UI_UX_REVIEW_2026-08-30.md` (**WS2**) |
| **Code + updated state** | "update, enhance and test" | WS1/3/4 code + refreshed `CURRENT_STATE.md` / `HANDOFF.md` |

---

## Workstream 0 — Consolidated Regulatory Conformance Review + light code/security pass [PRECEDES all]

**Goal:** One authoritative review artifact answering "does this codebase conform to all applicable regulatory rules, per the latest publications?" — the thing the user literally asked for.

| ID | Task | Output |
|---|---|---|
| **REV-01** | Build a **conformance matrix**: rows = rule sets (eCTD backbone/checksums/CV/STF/hyperlinks/path-length/leaf-title, ICH M4 CTD structure, ICH M8, FDA TCG, FDA/EMA PDF specs, Part 11/Annex 11 e-records & e-sign, FDA-AI-1 7-step, EMA-AI-1/2, EU AI Act transparency); cols = requirement → current implementation → gap → severity → workstream that closes it. | `docs/REGULATORY_CONFORMANCE_REVIEW_2026-08-30.md` |
| **REV-02** | **Light code/security pass**: retrieval allow-list enforcement (no open web), secret handling (`.env.local`), input validation on API routes, injection surfaces, dependency risk (`xmllint-wasm`, MD5-by-spec note), audit immutability caveats. Findings feed the matrix; no OWASP Top-10 refactor beyond flagging. | Section in REV report |
| **REV-03** | Cross-check the review against `GAP_ANALYSIS.md` so nothing is double-counted; link each open gap to WS1/3/4 or "deferred (infra)". | REV report appendix |

**Acceptance:** REV report exists, every rule set has a status (Conforms / Partial / Demo-only / Not-implemented) with severity, and each gap points to a workstream or an explicit deferral.

---

## 1. FDA 7-step credibility framework — the model to implement

The FDA draft guidance (FDA-AI-1) defines a **risk-based credibility assessment framework**. Steps:

1. **Define the question of interest** — the specific question/decision the AI output informs.
2. **Define the Context of Use (COU)** — what the model does and how its output is used (role + scope).
3. **Assess AI model risk** — determined by **model influence** (contribution of the AI output relative to other evidence) × **decision consequence** (severity if the decision is wrong). Yields a risk ranking (e.g., Low/Medium/High).
4. **Develop a credibility plan** — activities to establish credibility proportionate to risk (data, evaluation, testing, acceptance criteria).
5. **Execute the plan.**
6. **Document results & deviations.**
7. **Determine adequacy** of the model for the COU (and define lifecycle monitoring/maintenance).

**Mapping to code:** today the app has a flat `riskClass: High|Medium|Low` on each CoU entry. We will make risk **derived** from `modelInfluence` × `decisionConsequence`, attach a **7-step credibility record** per CoU, link **generation events** to the COU credibility state, and add an **inspection export** for the credibility dossier.

---

## Workstream 1 — AI-for-eCTD regulatory alignment (Governance) [PRIORITY 1]

**Goal:** Make the platform demonstrably conform to FDA-AI-1 + EMA-AI-1/2 for AI used in submission authoring.

| ID | Task | Regulatory basis | Target files | Acceptance |
|---|---|---|---|---|
| **AI-01** | Extend `CouRegistryEntry` with `questionOfInterest`, `modelInfluence` (`High/Medium/Low`), `decisionConsequence` (`High/Medium/Low`), derived `riskClass`, `credibilityPlan` (7-step statuses), `lifecycleMonitoring`, `humanOversight`. | FDA-AI-1 steps 1–3,7 | `src/lib/types.ts`, `src/lib/data/cou-registry.ts` | Types compile; seed CoUs populated with influence/consequence; `riskClass` matches matrix. |
| **AI-02** | Add `deriveModelRisk(influence, consequence)` matrix helper + unit-usage in seed. | FDA-AI-1 step 3 | `src/lib/services/governance.ts` (or new `src/lib/ai/credibility.ts`) | Matrix returns High/Medium/Low deterministically; used to compute `riskClass`. |
| **AI-03** | Represent the **7-step credibility record** per CoU (each step: `status` = not-started/in-progress/complete, `note`, `evidenceRef`). | FDA-AI-1 steps 1–7 | data + types | Each seed CoU has 7 steps; governance summary counts incomplete steps. |
| **AI-04** | Governance summary + API expose credibility metrics (steps complete, revalidation due, high-risk COUs, EMA principles checklist). | FDA-AI-1, EMA-AI-1 | `src/lib/services/governance.ts`, `src/app/api/governance/route.ts` | `GET /api/governance` returns `credibility` block. |
| **AI-05** | Governance UI: per-CoU **credibility drawer/expander** showing question, influence×consequence→risk, 7-step progress, human oversight, lifecycle monitoring; EMA principles panel. | FDA-AI-1, EMA-AI-1/2 | `src/app/governance/page.tsx` | Screen shows 7-step chips + risk derivation; no console errors. |
| **AI-06** | Link **generation events** to COU credibility snapshot (risk + step-7 adequacy at generate time) and surface in inspection pack. | FDA-AI-1 step 6, Part 11 | `src/lib/services/agents/orchestrator.ts`, `src/lib/services/governance.ts`, `src/lib/services/audit.ts` | Each new event stores `credibilityStatus`; inspection pack includes it. |
| **AI-07** | **Credibility inspection export** (`GET /api/governance?credibilityPack=1`) — machine-readable dossier per COU (7 steps + events). | FDA-AI-1, Annex 11 | governance route + service | Endpoint returns JSON dossier; e2e asserts shape. |
| **AI-08** | Add **AI transparency disclosure** to exported leaves/package `util/` (which sections had AI assistance, model, COU, human approver). | EMA-AI-2 transparency; FDA-AI-1 documentation | `src/lib/services/package-builder.ts`, `docs/ECTD_DOCUMENT_STANDARDS.md` | `util/ai-disclosure.json` in ZIP; documented. |

**Out of scope (documented, not built):** quantitative groundedness eval gate (RAGAS), model drift telemetry pipeline, external model cards.

---

## Workstream 2 — Screen-by-screen UI/UX + workflow review [PRIORITY 2]

**Goal:** A written review of every route with concrete, prioritized fixes; apply low-risk high-value fixes.

**Method:** For each route, capture: purpose, primary persona, workflow position (1–6 step strip), findings (nav/IA, clarity, density, a11y WCAG 2.2 AA, empty/loading/error states, provenance legibility), and a fix list (P1/P2/P3).

| Route | Screen | Review focus |
|---|---|---|
| `/` | Home / guided start | Onboarding clarity, next-step CTAs, readiness signals |
| `/programs/[id]` | Dossier plan & data room | Module focus, source room affordances |
| `/drafting/[sectionId]` | Draft (3-pane) | Provenance chips, conformance panel, generate/edit/submit flow, keyboard |
| `/review` | Review & sign | Multi-tier advance clarity, e-sign meaning, MFA prompt |
| `/validation/[id]` | Validate & package | Issue triage, remediate, assemble, ZIP affordances |
| `/lifecycle/[id]` | Lifecycle preview | Cumulative vs sequence view legibility |
| `/requirements` | Requirements Q&A | NL query UX, empty states |
| `/guidelines` | Guidance changes | Change cards, connector toggles |
| `/audit` | Audit trail | Filter/search, inspection pack export |
| `/governance` | AI model controls | (WS1) credibility legibility |
| `/standards` | HA standards | Version status legibility |
| `/sops` | Company SOPs | Upload/align/effective flow |
| `/programs/new` | Start a dossier | Form validation, defaults |
| ⌘K | Command palette | Discoverability |

**End-to-end workflow walkthrough (explicit):** in addition to per-screen findings, trace the full submission lifecycle as a persona journey and flag friction/dead-ends at each hop:
`/programs/new` (start dossier) → `/programs/[id]` (plan + data room) → `/drafting/[sectionId]` (generate → provenance → conformance gate → submit review) → `/review` (multi-tier approve + e-sign) → `/validation/[id]` (validate → remediate → assemble → ZIP) → `/lifecycle/[id]` (cumulative preview) → `/audit` + `/governance` (inspection). Assess handoffs, status continuity, back-navigation, and whether the 1–6 step strip matches reality.

**Deliverable:** `docs/UI_UX_REVIEW_2026-08-30.md` (screen-by-screen findings **+ end-to-end workflow section** + prioritized fix backlog). Apply P1 fixes that are low-risk (labels, empty/loading/error states, a11y roles, focus order, contrast) in this pass.

---

## Workstream 3 — Latest HA standards / eCTD rule refresh [PRIORITY 3]

**Goal:** Re-verify the pinned HA catalog against the newest publications and add/adjust validation info codes.

| ID | Task | Target files | Acceptance |
|---|---|---|---|
| **STD-01** | Re-verify catalog dates (FDA v4.0 IG/CV/M1, EMA VC v1.1, PMDA v4.0, ICH M8, Swissmedic) vs. `REGULATION_REVIEW_2026-08.md`; stamp a fresh review date. | `src/lib/data/ha-standards-catalog.ts`, new `docs/REGULATION_REVIEW_2026-08-30.md` | Catalog notes updated; review log added. |
| **STD-02** | Add **AI-use** column/flag to standards where an authority has issued AI directives (FDA, EMA). | catalog + `/standards` UI | Standards screen shows AI-directive status. |
| **STD-03** | Validation info codes for any new dates (e.g., EMA VC applicability, PMDA v4.0 mandatory). | `src/lib/services/validation.ts` | Codes emitted where relevant; e2e stable. |

---

## Workstream 4 — Targeted GAP-xx closures [PRIORITY 4]

Pick the highest-leverage, self-contained gaps (avoid infra-heavy items).

| ID | Gap | Task | Target files | Acceptance |
|---|---|---|---|---|
| **GAP-01** | eCTD v4.0 CV keywords | Per-leaf keyword model + CV package version pin + drift note surfaced in validation. | types, `validation.ts`, validation UI | Keywords present on v4.0 leaves; CV pin shown. |
| **GAP-02** | Hyperlink integrity | Pre-assembly link report already partial — add broken-link summary + count to validation UI. | `validation.ts`, validation page | Link report visible; counts correct. |
| **GAP-10** | HA correspondence | Minimal correspondence object (IR/CRL) linked to commitments, read-only demo. | types, mock, a small surface | Correspondence appears; links to commitments. |

**Deferred (documented only):** GAP-04 concurrent authoring, GAP-06 MFA e-sign hardening, GAP-07 RIM sync, GAP-31 ABAC — require infra/licensing.

---

## Execution order & testing

0. **WS0** (conformance review + code/security pass) → produces the review artifact that scopes the rest.
1. **WS1** (AI credibility) → `tsc` + build + targeted e2e assertions.
2. **WS3** (standards refresh) → e2e catalog checks.
3. **WS4** (selected gaps) → e2e.
4. **WS2** (UI/UX + workflow review doc + P1 fixes) → manual + build.

**Test commands**
```bash
npx tsc --noEmit
npm run build
npm run dev &            # for e2e
npm run test:e2e:realistic
```

**Definition of done**
- [x] WS0: `REGULATORY_CONFORMANCE_REVIEW_2026-08-30.md` — full rule-set matrix + code/security pass.
- [x] WS1: 7-step credibility model + risk matrix + governance UI + inspection export + AI disclosure in ZIP.
- [x] WS2: `UI_UX_REVIEW_2026-08-30.md` — screen-by-screen + end-to-end workflow + applied P1 fixes.
- [x] WS3: catalog re-stamped + `REGULATION_REVIEW_2026-08-30.md` + AI-directive column.
- [x] WS4: GAP-01/02 confirmed surfaced + GAP-10 correspondence implemented.
- [x] `tsc` clean, build compiles, e2e 59/59 (added 3 credibility + 1 correspondence assertions); `CURRENT_STATE.md` updated.
- [x] Honest-scope notes retained (no agency-certified claims).

---

## Honesty / scope guardrails (unchanged)
- Schemas remain **ICH-compatible demo schemas**, not agency-issued packages.
- No claim of agency-certified validation, PDF/A, Part 11 MFA, or production RIM/gateway integration.
- FDA AI guidance referenced is a **draft**; re-verify finalization before any filing decision.

---

## Appendix A — Instruction → work traceability (nothing dropped)

Every clause of the original request mapped to a work item and its verification.

| # | Your exact words | Interpreted ask | Covered by | Evidence of done |
|---|---|---|---|---|
| A1 | "review this codebase" | Full-codebase review (regulatory + code + UI) | WS0 (REV-01/02), WS2 | Conformance report + UI/UX report exist |
| A2 | "check against **all** the regulatory rules and guideline alignments" | Conformance matrix vs every applicable rule set | WS0 REV-01 | Every rule set has status + severity |
| A3 | "as per the **latest and greatest publications**" | Use newest FDA/EMA/ICH/PMDA/EU publications | §0 basis table + WS3 STD-01 | Dates verified + review log `REGULATION_REVIEW_2026-08-30.md` |
| A4 | "check what are the **regulatory directives and recommendations for Use of AI for eCTD**" | Research AI-for-regulatory directives | §0 (FDA/EMA/EU-AI-Act/GAMP5/ICH/MHRA/PMDA/WHO) + WS0 §AI | Research memo folded in REV report |
| A5 | "**accordingly update, enhance**" | Implement changes to align to those directives | WS1 (AI-01..08), WS3, WS4 | Code merged; `tsc`/build green |
| A6 | "**and test out**" | Verify with automated + manual tests | Appendix B test plan | e2e green; assertions added |
| A7 | "The UI/UX also see a **review screen by screen**" | Per-route UX review + fixes | WS2 (14 routes) | Screen-by-screen findings + P1 fixes |
| A8 | "and **also the workflow**" | End-to-end lifecycle walkthrough | WS2 workflow section | Journey map + friction list |
| A9 | "create a documented **todo plan with today's date in details**" | This dated, detailed plan | This document (2026-08-30) | Plan approved |
| A10 | "exhaustive and comprehensive plan for **all** instruction related ask" | Completeness guarantee | Appendices A–E | Traceability closed |

**Original spec ID coverage (M1/M2/CC/ARC):** WS1 advances CC-11/CC-12 (model governance, AI audit) and GAP-05/27; WS3 advances M2-27 (v4.0) + HA catalog; WS4 advances M2-28 (hyperlinks), GAP-01 (CV), GAP-10 (correspondence). Items requiring infra remain in `GAP_ANALYSIS.md` as deferred (see WS4 "Deferred").

---

## Appendix B — Detailed verification / test plan

| WS | Automated checks | Manual checks | Pass criteria |
|---|---|---|---|
| WS0 | none (doc) | Peer-read matrix vs `GAP_ANALYSIS.md`; every rule set has a status | No rule set left "Unknown" |
| WS1 | `npx tsc --noEmit`; extend `scripts/e2e-realistic-dossier.mjs` to assert `GET /api/governance` returns `credibility` block, `?credibilityPack=1` shape, and a generation event carries `credibilityStatus`; ZIP contains `util/ai-disclosure.json` | Open `/governance`: 7-step chips + influence×consequence→risk render; expand a CoU | e2e count increases and all pass; UI renders without console errors |
| WS3 | e2e asserts `/api/standards` includes AI-directive flag + refreshed dates | `/standards` shows AI column; spot-check dates vs §0 | Catalog dates match review log |
| WS4 | e2e asserts v4.0 leaves carry keywords + CV pin; validation response includes hyperlink report counts; correspondence endpoint returns linked commitment | `/validation/[id]` shows link report; correspondence visible | Counts correct; no regression |
| WS2 | `npm run build` clean after P1 fixes | Keyboard-only pass of core flow; contrast check on chips; empty/loading/error states on each route | Build compiles; no new a11y regressions |
| Global | `npx tsc --noEmit` · `npm run build` · `npm run test:e2e:realistic` (dev server up) · `npm run test:e2e` | Reset store (`POST /api/system/reset`) before runs | tsc clean, build compiles, e2e green (≥ prior 55/55) |

---

## Appendix C — Dependencies & sequencing

```
WS0 (review) ──▶ scopes ──▶ WS1 ──▶ WS3 ──▶ WS4 ──▶ WS2 (UI review + P1 fixes)
                                   │                     ▲
                                   └── WS1 governance UI ─┘ (WS2 reviews the WS1 screen last)
```
- **Hard dependency:** WS2's `/governance` review must run **after** WS1 (screen changes).
- **Soft dependency:** WS3 AI-directive flag reuses WS1 terminology; do WS1 first.
- **Independent:** WS4 GAP-02/10 can proceed anytime after WS0.
- **Seam of least risk:** all data changes go through `src/lib/store/memory-store.ts` and `src/lib/data/*`; API surface stays stable.

---

## Appendix D — Risk register & rollback

| Risk | Likelihood | Impact | Mitigation | Rollback |
|---|---|---|---|---|
| Type changes to `CouRegistryEntry` break `governance` UI / orchestrator | Med | Med | Make new fields optional; migrate seed in same commit | `git revert` the WS1 commit; types are additive |
| e2e count drift from new assertions masks a real failure | Low | Med | Add assertions incrementally; run before/after | Restore prior `scripts/*.mjs` |
| ZIP `ai-disclosure.json` inflates package / breaks builder | Low | Low | Gate behind existing package assembly; small JSON | Remove writer line in `package-builder.ts` |
| Over-claiming conformance in REV report | Med | High (credibility) | Use Conforms/Partial/Demo-only/Not-implemented only; keep guardrails | Edit report; no code impact |
| P1 UI fixes cause visual regressions | Low | Low | Limit to labels/states/a11y/contrast; build after each | Revert specific edit |

---

## Appendix E — Assumptions & open questions

- **Assumption:** demo/in-memory scope stays; no new infra (Postgres/S3/SSO) introduced.
- **Assumption:** FDA-AI-1 remains the operative framework; if finalized guidance differs, WS1 fields are structured to absorb it (7 steps + influence/consequence are stable concepts).
- **Open Q1:** Should the credibility inspection export be per-CoU or per-program (or both)? *Default:* per-CoU, filterable by program.
- **Open Q2:** Should AI transparency disclosure ship in the eCTD ZIP `util/` (visible to reviewers) or only in the internal inspection pack? *Default:* `util/ai-disclosure.json` + internal pack; flag if agency-visibility is undesired.
- **Open Q3:** WS4 depth — implement GAP-01/02/10 as functional demos or just surface? *Default:* functional demo surfaces, no infra.

**DECISION (2026-08-30):** User accepted all defaults ("do all the above"). Resolved:
- Q1 → credibility export **per-CoU, filterable by program**.
- Q2 → AI disclosure ships in **eCTD ZIP `util/ai-disclosure.json` + internal inspection pack**.
- Q3 → WS4 GAP-01/02/10 as **functional demo surfaces, no infra**.
Execution proceeds WS0 → WS1 → WS3 → WS4 → WS2.

---

## Appendix F — Execution log & change record (what was actually changed)

**Status: ALL WORKSTREAMS COMPLETE.** `tsc --noEmit` clean · `npm run build` compiles · `npm run test:e2e:realistic` **59/59** (was 55/55; +3 credibility, +1 correspondence assertions). Nothing committed to git — changes are working-tree only (commit/push left to the maintainer).

> Scope note: `git status` shows many other modified/untracked files (e.g., `retrieval.ts`, `langgraph-pipeline.ts`, `prompts.ts`, `critic.ts`, `specialists.ts`, `drafts.ts`, `validation.ts`, `sidebar.tsx`, `docs/HANDOFF.md`) that were **already uncommitted before this effort** and are **not** part of it. The list below is only what this effort touched.

### New files
| File | Workstream | Purpose |
|---|---|---|
| `docs/REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md` | plan | This dated plan + appendices |
| `docs/REGULATORY_CONFORMANCE_REVIEW_2026-08-30.md` | WS0 | Full rule-set conformance matrix + code/security pass |
| `docs/REGULATION_REVIEW_2026-08-30.md` | WS3 | HA catalog re-review + AI-directive tracking |
| `docs/UI_UX_REVIEW_2026-08-30.md` | WS2 | Screen-by-screen + workflow review + fix backlog |
| `src/lib/ai/credibility.ts` | WS1 | FDA risk matrix, 7-step builder, snapshot, EMA principles |

### Modified files
| File | Workstream | Change |
|---|---|---|
| `src/lib/types.ts` | WS1/WS4 | `RiskLevel`, `CredibilityStep`, `CredibilitySnapshot`; CoU credibility fields; `GenerationEvent.credibilitySnapshot`; `Correspondence` |
| `src/lib/data/cou-registry.ts` | WS1 | Seed rebuilt via `makeCou` (derived risk + 7-step plan + oversight/monitoring) |
| `src/lib/services/governance.ts` | WS1 | `credibilityMetrics()`, `credibilityDossier()` |
| `src/app/api/governance/route.ts` | WS1 | `?credibilityPack=1` endpoint |
| `src/lib/services/agents/orchestrator.ts` | WS1 | Attach credibility snapshot to both generation-event sites |
| `src/lib/services/package-builder.ts` | WS1 | `util/ai-disclosure.json` writer |
| `src/app/governance/page.tsx` | WS1/WS2 | Credibility card, EMA panel, 7-step expander; a11y (scope, keyboard, labels, error state) |
| `src/lib/data/ha-standards-catalog.ts` | WS3 | `aiDirective` field (FDA/EMA/MHRA); review date → 2026-08-30 |
| `src/app/standards/page.tsx` | WS3/WS2 | AI-directive column; loading/error state; header scope |
| `src/lib/data/mock.ts` | WS4 | `correspondence` seed (linked to commitments) |
| `src/lib/store/memory-store.ts` | WS4 | `correspondence` field wired (seed/persist/load/reset) |
| `src/lib/services/programs.ts` | WS4 | `listCorrespondence()` |
| `src/app/api/programs/[id]/route.ts` | WS4 | Include correspondence in detail response |
| `src/app/programs/[programId]/page.tsx` | WS4/WS2 | HA correspondence card; header scope |
| `scripts/e2e-realistic-dossier.mjs` | tests | +4 assertions (credibility block, pack, event snapshot, correspondence) |
| `docs/CURRENT_STATE.md` | docs | Governance/standards rows + document map |

### Verification evidence
- `npx tsc --noEmit` → clean.
- `npm run build` → compiles (all routes).
- `npm run test:e2e:realistic` → **59 passed, 0 failed** (includes "governance credibility block", "credibility pack (FDA 7-step)", "generation event carries credibility snapshot", "HA correspondence linked to commitment").
- Manual API smoke: `GET /api/governance` (credibility 96% steps, 4 high-risk, adequacy 6/7), `?credibilityPack=1` (7 CoUs, derived risk), `GET /api/standards` (reviewed 2026-08-30, FDA/EMA/MHRA AI directives).

### Remaining backlog after WS0–4 (documented, NOT done in that cut)
- **UI design-system pass:** shared `Button`/`StatusBadge`/font/table refactor, confirmation dialogs (lifecycle archive, SOP mark-effective), breadcrumbs, drafting "back to data room" (see `UI_UX_REVIEW` §5–6).
- **Theming & appearance:** GAP_ANALYSIS design-system note calls for optional dark instrument chrome; the running app is light-only (`globals.css` tokens, no `data-theme`, no toggle).
- **Demo-feasible GAP items still thin:** GAP-09 clocks are commitment-only (no PDUFA/planned-submit heat); GAP-28 human edit-delta not recorded; GAP-29 retrieval allow-list has no admin surface.
- **Infra-deferred:** Part 11 MFA e-sign, PDF/A, agency-certified validators, RIM sync, ABAC (see conformance review §7).
- Pre-existing SonarLint advisories (nested ternary, `role="button"` on `<tr>`, MD5-by-spec, `Math.random`) left as-is — non-blocking per `HANDOFF.md §6.8`.

---

## Follow-on review (all `/docs` + codebase) — 2026-08-30 afternoon

Cross-checked WS0–4 against every file in `docs/` (`ARCHITECTURE`, `CURRENT_STATE`, `GAP_ANALYSIS`, `HANDOFF`, `IMPLEMENTATION_PLAN`, `ECTD_DOCUMENT_STANDARDS`, `SOP_AND_DOSSIER_WORKFLOW`, UX spec, feature spec, enterprise research, UI reference pack, CLAUDE redesign prompt, both regulation reviews, conformance review, UI/UX review).

### What the original plan got right
WS1 (FDA 7-step credibility), WS3 (HA catalog + AI-directive column), WS4 (CV keywords / hyperlink report / correspondence), and the WS0/WS2 *documents* are the correct regulatory spine. Do **not** reopen infra-deferred items (MFA IdP, PDF/A, certified validator, RIM, ABAC, live crawlers).

### What was missing from WS0–4 (add now)

| Gap found | Source | Why it belongs in this plan |
|---|---|---|
| **No appearance / theme system** | `GAP_ANALYSIS.md` design-system note (“optional dark instrument chrome”); UX spec §7 palette is light-only; user request **Theming and Appearance**; `globals.css` has a single `:root` | Drafting marathons + WCAG contrast. Tokens already exist — flipping them is the highest-leverage visual change left. |
| **Shared design-system pass not done** | `UI_UX_REVIEW` §5 P1 items 1–8; plan Appendix F remaining backlog | Recurring a11y failures (icon-only buttons, color-only status, missing `scope`/`label`, silent errors, destructive actions without confirm, drafting dead-end). |
| **Breadcrumb + back-to-data-room** | UI review W1/W4 | Workflow continuity; drafting is a dead-end today. |
| **MFA e-sign is an inline checkbox, not a prompt** | UI review §2.5 P1; GAP-06 demo | Signatory meaning is easy to miss in a table cell. Modal still demo-MFA (honest), but the *step* is explicit. |
| **Regulatory clocks are commitment-only** | GAP-09; screenshot `01-portfolio-dashboard.png` “intel + clocks rail”; `rbac.ts` hint “Blocked programs and clocks” | Home already has a clocks card — extend it with planned-submit / internal due / IR response heat. No new infra. |
| **No human-edit delta** | GAP-28 | Generation events exist; PUT draft does not record how much the human changed vs the last generate. Needed for inspection evidence. |
| **Retrieval allow-list has no UI** | GAP-29; ARC-02; EMA-AI-2 | Enforcement is in `retrieval.ts`; QA cannot *see* the allow-list on `/governance`. |
| **`CURRENT_STATE.md` stale (16 Aug)** | Document map | After this pass, restamp screens + theming + clocks. |

### Explicitly still deferred (do not pull into this cut)
GAP-04 concurrent authoring · GAP-06 real MFA IdP · GAP-07 RIM sync · GAP-08 continuous publish · GAP-11 DMF/LoA · GAP-12 SPL · GAP-14 full granularity engine · GAP-15 ruleset change control · GAP-16–20 extra agencies/IDMP · GAP-22 notification prefs · GAP-31 ABAC · PDF/A · agency schemas · WORM audit · live crawlers.

---

## Workstream 5 — Theming, appearance & design system [PRIORITY 1 remaining]

**Goal:** One tokenized light/dark instrument theme + shared primitives so P1 a11y fixes land once, not 13 times.

| ID | Task | Target files | Acceptance |
|---|---|---|---|
| **THEME-01** | Split **chrome** (always-dark brand: sidebar, primary buttons) from **ink** (body text that flips). Dark canvas is navy, **not** pure black (GAP_ANALYSIS). | `src/app/globals.css` | Light and `[data-theme="dark"]` tokens; `bg-chrome` for inverse chrome; existing `bg-paper`/`text-ink`/`border-line` flip correctly. |
| **THEME-02** | Appearance: **Light / Dark / System**. Persist `localStorage`; follow `prefers-color-scheme` when System. FOUC-prevention boot script on `<html>`. | `src/lib/theme-boot.ts`, `src/lib/theme.tsx`, `src/app/layout.tsx`, `src/components/layout/Providers.tsx` | Toggle does not flash white; System tracks OS; reload restores choice. |
| **THEME-03** | Appearance control in TopBar + ⌘K commands (“Appearance: Light/Dark/System”). | `ThemeToggle`, `TopBar`, `CommandPalette` | Keyboard-reachable; `aria-label`; visible in both themes. |
| **DS-01** | `Button` accepts `aria-label` (and uses it as `title` fallback). Primary uses `bg-chrome`. | `Button.tsx` | Icon-only buttons can be named. |
| **DS-02** | `StatusBadge` / `ConfidenceBadge` / `SeverityBadge` render **icon + text** (WCAG 1.4.1), 12px min. | `StatusBadge.tsx` | No status conveyed by color alone. |
| **DS-03** | `Th` / small table helpers with `scope="col"`. | `src/components/ui/DataTable.tsx` | New/edited tables use it. |
| **DS-04** | Shared `Field` (wrapping label) + `Fieldset`. | `src/components/ui/Field.tsx` | Forms associate labels. |
| **DS-05** | `ConfirmDialog` (role=dialog, Esc, labelled). | `src/components/ui/ConfirmDialog.tsx` | Used for Archive + Mark-effective + e-sign. |
| **DS-06** | `ToastBar` with `role="status"` `aria-live="polite"`. | `src/components/ui/Toast.tsx` | Replaces ad-hoc toast strips. |
| **DS-07** | `EmptyState` + `ErrorBanner`. | `src/components/ui/EmptyState.tsx` | Shared empty/error. |
| **DS-08** | Breadcrumb in TopBar (`Home › {code} › Draft 3.2.P.8`). | `src/components/layout/Breadcrumb.tsx`, `AppShell`/`TopBar` | Present on dossier-scoped routes. |

---

## Workstream 6 — Remaining P1/P2 screen + workflow fixes

Apply the UI review backlog that WS2 deferred to the design-system pass.

| ID | Task | Acceptance |
|---|---|---|
| **UX-01** | Home: error + empty dossier state; clocks rail uses new clock objects; status pills keep text (not color-only). | Failure shows retry; empty shows “Start a dossier”. |
| **UX-02** | `/programs/new`: Fieldset for regions; date fields described. | Labels associated. |
| **UX-03** | `/programs/[id]`: parallel program+documents fetch; correspondence/TOC `Th`; status not color-only. | Faster load; a11y. |
| **UX-04** | Drafting: **Back to data room**; panes `role="region"`; overlay Close labelled “Close (Esc)” (Esc already wired). | Dead-end W1 closed. |
| **UX-05** | Review: **e-sign ConfirmDialog** (meaning + MFA checkbox); empty queue; comment `<label>`; icon-only actions `aria-label`; Escalated KPI click-filters. | MFA step is an explicit prompt (still demo). |
| **UX-06** | Validation: loading state; actions numbered **1 Validate → 2 Assemble → 3 Download**; Wire/Gateway demoted; toast live region. | Sequence obvious. |
| **UX-07** | Lifecycle: confirm **Archive as-submitted**; lifecycle `<select>` labelled; `Th`. | No silent destructive archive. |
| **UX-08** | Requirements: search labelled (htmlFor). | P1. |
| **UX-09** | Guidelines: drift/impact badges include text; pin table `scope`. | Not color-only. |
| **UX-10** | Audit: error state; actor icons `aria-label`; empty feed. | P1/P2. |
| **UX-11** | SOPs: confirm **Mark effective**; alignment badge has text. | Destructive confirm. |
| **UX-12** | Governance: allow-list card (WS7); edit-delta on events; `Th`. | Surfaces new data. |

---

## Workstream 7 — Demo-feasible GAP extras (no new infra)

| ID | Gap | Task | Acceptance |
|---|---|---|---|
| **CLK-01** | GAP-09 | Build `RegulatoryClock[]` from program `dueDate` / `plannedSubmitDate`, commitments, and correspondence `responseDueAt`. Heat = overdue / ≤14d / ok. Expose on `GET /api/programs?summary=1`. | Home clocks rail shows days remaining + heat, not just commitment dates. |
| **EDT-01** | GAP-28 | On generate, store `generatedWordCount`. On human save, attach `humanEditDeltaPct` to the latest generation event for that section. | Governance events show “human Δ ±N%”; e2e can assert the field exists after save. |
| **ALW-01** | GAP-29 | Export retrieval allow-list + blocked sources from `retrieval.ts`; include on `GET /api/governance`. Read-only card on `/governance`. | QA can see EDMS/QMS/LIMS/SOP/… and that open-web is blocked. |

**Out of scope (unchanged):** quantitative RAGAS, model-drift pipeline, real MFA, PDF/A, official schemas.

---

## Follow-on definition of done (WS5–7)

- [x] THEME-01..03: Light / Dark / System; no FOUC; chrome stays dark; canvas is instrument-navy in dark (not #000).
- [x] DS-01..08: shared primitives in use on touched screens.
- [x] UX-01..12: P1 backlog from `UI_UX_REVIEW` §5 closed (or explicitly re-deferred with reason).
- [x] CLK-01, EDT-01, ALW-01 live + e2e assertions.
- [x] `tsc --noEmit` clean · `npm run build` · `npm run test:e2e:realistic` green (62/62).
- [x] `CURRENT_STATE.md` restamped; this plan’s execution log updated.
- [x] Honest-scope notes retained.

### WS5–7 execution log

**Status: COMPLETE.** `tsc --noEmit` clean · `npm run build` compiles · `npm run test:e2e:realistic` **62/62** (was 59/59; +3: retrieval allow-list, human-edit Δ, regulatory clocks). Playwright UI smoke `scripts/verify-theme-ux.mjs` **11/11**.

New files: `src/lib/theme-boot.ts`, `src/lib/theme.tsx`, `src/lib/clocks.ts`, `src/components/layout/ThemeToggle.tsx`, `src/components/layout/Breadcrumb.tsx`, `src/components/ui/ConfirmDialog.tsx`, `src/components/ui/Field.tsx`, `src/components/ui/DataTable.tsx`, `src/components/ui/EmptyState.tsx`, `src/components/ui/Toast.tsx`, `scripts/verify-theme-ux.mjs`.

Appearance: `data-theme` on `<html>`, `aether-appearance` in localStorage (`light` | `dark` | `system`). Sidebar/primary buttons use `--chrome` so they stay dark when body text flips.

P3 still open: audit pagination, tablet 3-pane collapse, top-bar step counter. Infra-deferred items unchanged.

**Test commands (unchanged)**
```bash
npx tsc --noEmit
npm run build
npm run dev &
npm run test:e2e:realistic
```
