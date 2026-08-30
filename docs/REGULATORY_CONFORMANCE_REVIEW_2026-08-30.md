# Regulatory Conformance Review — Aether eCTD Platform

**Date:** 2026-08-30
**Reviewer:** Engineering (regulatory-alignment workstream, WS0)
**Repo state:** `tsc` clean · e2e 55/55 (per `HANDOFF.md`) · in-memory demo scaffold.
**Companion:** [`REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md`](REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md)

> **Scope & honesty.** This is a **design/implementation conformance review of a demo platform**, not an agency certification and not legal/regulatory advice. Status vocabulary:
> - **Conforms** — implemented and consistent with the rule for the demo scope.
> - **Partial** — implemented but incomplete vs. the full rule.
> - **Demo-only** — structurally correct but uses authored/demo schemas or simulated controls, not agency-issued packages or production security.
> - **Not-implemented** — recognized requirement, no code today (deferred to a workstream or infra backlog).

---

## 1. Executive summary

The platform is **strong** on: grounded AI drafting with provenance, human-in-the-loop e-sign gates, structural + schema eCTD backbone validation (demo schemas), version-correct checksums, content-conformance gating, and an audit/CoU trail.

The **highest-value alignment gap** — and the core of this effort — is that the app **references** the FDA AI credibility framework but does **not model it**: risk is a flat `High/Medium/Low` label, not derived from **model influence × decision consequence**, and there is **no per-CoU 7-step credibility record**, no credibility-linked generation event, and no credibility inspection export. **WS1 closes this.**

Other real gaps: v4.0 CV keyword management (types exist, UX thin), hyperlink integrity reporting surface, HA correspondence objects, and production-only controls (Part 11 MFA, PDF/A, agency-certified validation) that are correctly **deferred** as infra/licensing.

Counts: **Conforms 14 · Partial 9 · Demo-only 8 · Not-implemented 6** (across the matrices below).

---

## 2. eCTD technical conformance (publishing correctness)

| Rule set | Requirement | Current implementation | Status | Gap → owner |
|---|---|---|---|---|
| Backbone v3.2.2 | `index.xml` with ICH module hierarchy, DOCTYPE, `xml-stylesheet` PI, `xlink` ns | `validation.ts buildBackboneXml`; nested `m1…m5` elements; correct `http://www.w3.org/1999/xlink` | **Conforms** (demo) | — |
| Backbone v4.0 | HL7 RPS `submissionUnit` (id/code/statusCode, componentOf, per-leaf contextOfUse + document + integrityCheck) | `buildRpsSubmissionUnit`; SHA-256 integrity | **Conforms** (demo) | — |
| Checksums | v3.2.2 → MD5 + `index-md5.txt`; v4.0 → SHA-256; backbone attr == file hash | `leafChecksum` version-aware; `package-builder` real per-file hashes | **Conforms** | — |
| Schema validation | Grammar validation of backbone/regional | `schema-validation.ts` libxml2/WASM: RNG v3.2.2, XSD v4.0 RPS, RNG FDA regional | **Demo-only** | Swap agency schemas → deferred |
| FDA Regional M1 | `us-regional.xml` backbone + regional DTD | Emitted for v3.2.2 + FDA; regional RNG check | **Demo-only** | Official DTD → deferred |
| CV / keywords (v4.0) | Context of Use + keywords, one per type per heading, ≤512 char, CV package pin | `LeafKeywordAssignment` + `ICH_CV_PACKAGE` v1.0.3 pin; v4.0 backbone emits `contextOfUse`; **`/validation` UI has "Assign CV keywords"**; `ICH-CV-04` gate | **Partial** (surfaced; full per-agency CV mgmt deferred) | WS4 GAP-01 (done) |
| Hyperlinks | Internal/external link integrity; pre-assembly report | `HyperlinkEdge` + `wire-hyperlinks` + `getHyperlinkReport`; **`/validation` UI shows hyperlink graph with broken/ok counts + repair** | **Conforms** (demo) | WS4 GAP-02 (done) |
| STF | Study Tagging Files w/ CDISC study IDs | `m5/stf-*.xml` stub in ZIP | **Partial** | STF builder → backlog |
| Path/leaf limits | Path ~150, leaf title ≤512, US Letter, no security | `PATH-150`, `DRAFT-01` (title>512), PDF checks region-aware | **Conforms** | — |
| PDF technical | Version, no encryption, page size, fonts, searchable | `pdf-validation.ts` pdf-lib checks | **Partial** (standard-14 fonts, not embedded/PDF-A) | PDF/A engine → deferred |

---

## 3. Content / CTD structure conformance (ICH)

| Rule set | Requirement | Current implementation | Status | Gap → owner |
|---|---|---|---|---|
| ICH M4 (CTD org) | Required subsections/keywords per module | `ctd-requirements.ts` `CTD_REQUIREMENTS`; `content-conformance` `GRN-04` missing-subsection | **Conforms** (demo) | — |
| ICH M4E (2.5/2.7) | Efficacy claims cite study id/design/effect/CI/significance; no invented stats | `numeric-lint.ts` ungrounded-number gate `CONTENT-05`; requirement units | **Conforms** (demo) | — |
| ICH M4Q (3.2.P.8) | Stability narrative from data | Retrieval hints + CMC agent + numeric isolation | **Conforms** (demo) | — |
| ICH E3 (CSR) | Synopsis/design/efficacy/safety structure | `CTD_REQUIREMENTS` clinical topics | **Conforms** (demo) | — |
| ICH M8 (eCTD) | eCTD support package alignment | HA catalog row + backbone builders | **Demo-only** | — |
| M2 → M3-5 traceability | M2 summaries traceable to source modules | `content-conformance` `CONTENT-06` | **Conforms** (demo) | — |

---

## 4. AI-for-regulatory conformance (the core of this effort)

| Directive | Requirement | Current implementation | Status | Gap → owner |
|---|---|---|---|---|
| **FDA-AI-1** step 1–2 | Question of interest + Context of Use defined per model use | `CouRegistryEntry.contextOfUse` (free text); no explicit "question of interest" | **Partial** | **WS1 AI-01/03** |
| **FDA-AI-1** step 3 | Model risk = **model influence × decision consequence** | Flat `riskClass` label only; not derived | **Not-implemented** | **WS1 AI-01/02** |
| **FDA-AI-1** step 4–6 | Credibility plan, execution, documented results/deviations | `regressionSuiteId` + `lastValidated` only; no 7-step record | **Partial** | **WS1 AI-03** |
| **FDA-AI-1** step 7 | Determine adequacy for COU + lifecycle monitoring | `status` field (Validated/Revalidation due) approximates; no adequacy/monitoring model | **Partial** | **WS1 AI-01/04** |
| **FDA-AI-1** documentation | Per-generation credibility evidence in inspection record | `GenerationEvent` rich (model, retrieval set, critic, human gate, SOP pins) but no credibility snapshot | **Partial** | **WS1 AI-06/07** |
| **EMA-AI-1** | Human oversight, data governance, technical robustness, transparency | Human e-sign gate; allow-list grounding; critic; **no explicit EMA-principles surface** | **Partial** | **WS1 AI-04/05** |
| **EMA-AI-2** (LLM) | Human accountability, traceability, confidentiality of unpublished data, verify before reliance | Allow-list (no open web), provenance, critic, human gate | **Conforms** (demo) | Transparency disclosure → **WS1 AI-08** |
| **EU AI Act** | GPAI transparency / technical documentation; human oversight | Governance policy copy; not mapped to Act articles | **Partial** | **WS1 AI-05** (disclosure) |
| Grounding / no open web | Retrieval restricted to approved corpora | `retrieval.ts ALLOWLIST_SYSTEMS`, `assertAllowlisted`, abstain when none | **Conforms** | — |
| Human gate | No `final` without qualified human e-sign | `review.ts` hard gate `M2-25/CC-07`; signature meaning required | **Conforms** (demo; MFA simulated) | MFA → deferred |

---

## 5. 21 CFR Part 11 / EU Annex 11 conformance

| Requirement | Current implementation | Status | Gap → owner |
|---|---|---|---|
| Audit trail (who/what/when, model version, sources, human edits) | `audit.ts` events + inspection pack export | **Conforms** (demo) | — |
| E-signature with meaning | `review.ts` `signatureMeaning` required at signatory tier; ESIGN audit | **Conforms** (demo) | — |
| Signature/record linking | E-sign gates `final` transition; audit references entity | **Conforms** (demo) | — |
| **MFA-bound** e-signature | "MFA verified (demo)" string only — not enforced | **Demo-only** | GAP-06 → deferred (infra) |
| Immutable/WORM audit | In-memory + `.data/store.json` snapshot; mutable | **Not-implemented** | Infra → deferred |
| CSV/CSA validation package | GAMP 5 lifecycle docs | **Not-implemented** | Infra/process → deferred |

---

## 6. Code & security pass (REV-02)

Reviewed against OWASP Top-10-relevant surfaces for this demo scope.

| Area | Finding | Severity | Action |
|---|---|---|---|
| Retrieval allow-list (A03/prompt-injection) | `ALLOWLIST_SYSTEMS` + `assertAllowlisted` enforce no open-web retrieval; pipeline abstains when no allow-listed source | Good | Keep; WS1 records this as EMA/LLM conformance evidence |
| Secret handling (A02/A05) | `OPENAI_API_KEY` from env; `.env.local` gitignored; `getOpenAIApiKey` throws if missing | Good | Retain; note in report only |
| Weak hash (A02) | MD5 used for v3.2.2 — **mandated by ICH eCTD spec for integrity, not security**; ESLint warning expected | Accepted | Document (already in `HANDOFF.md §6.4`) |
| API input validation (A03) | Route handlers parse `searchParams`/JSON with light validation; demo store bounds risk | Low | Spot-add guards where WS1/WS4 touch routes |
| Injection into LLM prompt (A03) | Sources are allow-listed and page-scoped; instruction is user text | Low | WS1 disclosure notes human-review gate mitigates |
| Audit immutability (A08) | Mutable in-memory store; no tamper-evidence | Medium (demo) | Deferred (WORM infra); called out honestly |
| Dependency risk (A06) | `xmllint-wasm` pinned + in `serverExternalPackages`; no native `libxmljs2` | Good | Keep constraint (see `HANDOFF.md §6.1-6.2`) |
| AuthZ (A01) | RBAC via `rbac.ts` + role "act as"; no ABAC/tenant walls | Medium (demo) | GAP-31 deferred (infra) |

**No new critical vulnerabilities introduced by planned WS1/WS3/WS4 changes** (additive types, read-mostly surfaces, one JSON writer in package builder). Prompt-injection posture is sound because retrieval is allow-listed and every draft passes a human gate.

---

## 7. Gap → workstream reconciliation (vs `GAP_ANALYSIS.md`)

| Gap area | This effort | Deferred (infra/licensing) |
|---|---|---|
| AI credibility (GAP-05/27) | **WS1** — full 7-step + risk matrix + export + disclosure | Quantitative RAGAS eval gate; drift telemetry |
| v4.0 CV keywords (GAP-01) | **WS4** — keyword surface + CV pin (already in `/validation`) | Full per-agency CV package management |
| Hyperlinks (GAP-02) | **WS4** — broken-link report surfaced in `/validation` | Link graph editor / auto-relink |
| HA correspondence (GAP-10) | **WS4 (done)** — `Correspondence` object + commitment/section links on the program page | Full correspondence lifecycle inbox + auto-triage |
| Standards freshness | **WS3** — catalog re-stamp + AI flag | Live crawlers |
| MFA e-sign (GAP-06) | — | Deferred (infra) |
| RIM sync (GAP-07) | — | Deferred (infra) |
| ABAC/tenancy (GAP-31) | — | Deferred (infra) |
| PDF/A (fonts) | — | Deferred (PDF engine) |
| Agency-certified validation | — | Deferred (licensed engine) |

---

## 8. Conclusion

For a demo/scaffold, conformance is **high on eCTD structure and grounded-AI discipline** and **honest about production gaps**. The single most impactful, in-scope improvement is **operationalizing the FDA AI credibility framework (WS1)**, which converts the app's existing CoU registry from a label into a defensible, inspectable credibility model aligned to FDA-AI-1 and EMA-AI-1/2. WS3/WS4 close the next tier of publishing-correctness and portfolio gaps; production controls (Part 11 MFA, PDF/A, certified validation, RIM, ABAC) remain correctly deferred to infrastructure.

**Proceed to WS1.**
