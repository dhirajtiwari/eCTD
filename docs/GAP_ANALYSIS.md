# Specification Gap Analysis — Agentic AI eCTD Platform

**Date:** 2026-08-12 (HA catalog 2026-08-15; SOP/data-room demo 2026-08-16 — see `CURRENT_STATE.md` and `TEST_RUN_2026-08-16.md`)  
**Scope:** Functional gaps relative to regulatory practice, end-user needs, and 2025–2026 health-authority expectations. Complements the engineering handoff feature list (M1/M2/CC/ARC).

---

## Summary

The feature specification is strong on **grounded AI drafting**, **requirement knowledge graph**, and **human-in-the-loop GxP gates**. Gaps cluster in: (1) eCTD v4.0 data-centric operations, (2) operational publishing details that cause Refuse-to-File / technical rejection, (3) enterprise collaboration & RIM integration depth, (4) AI credibility / Part 11 audit completeness for generative systems, and (5) regional/lifecycle edge cases common in global portfolios.

Recommended approach: treat items below as backlog extensions with IDs **GAP-xx**, prioritized by risk of validation failure or inspection failure.

---

## Critical gaps (ship-blocking for real filings)

| ID | Gap | Why it matters | Suggested feature |
|---|---|---|---|
| GAP-01 | **eCTD v4.0 controlled vocabulary & keyword management** | v4.0 is data-centric; submissions fail when keywords, context groups, and CV packages are wrong or outdated. Spec mentions v4.0 backbone (M2-27) but not CV package version pinning or keyword assignment UX. | Versioned ICH/FDA CV packages; per-leaf keyword editor; CV drift alerts linked to M1-02. |
| GAP-02 | **Hyperlink integrity management as first-class workflow** | Broken internal/external links are a top late-stage validation failure. M2-28 validates hyperlinks but does not describe creation, maintenance, or bulk-repair tooling. | Link graph editor; auto-relink on leaf replace; pre-assembly link report. |
| GAP-03 | **Checksum / file integrity & STF completeness** | Agency validators reject packages with bad checksums, missing Study Tagging Files, or wrong STF study identifiers. | Auto-generate checksums; STF builder with CDISC study ID mapping; package integrity report. |
| GAP-04 | **Concurrent collaborative authoring + conflict resolution** | Multiple writers edit related leaves; Word/email handoffs are the status quo. Spec has review workflow but not simultaneous edit locks, presence, or merge. | Leaf check-out/check-in; real-time presence; conflict UI for overlapping claims. |
| GAP-05 | **AI generation audit payload (Part 11 + FDA AI credibility)** | Part 11 + FDA 2025 AI draft guidance expect model ID/version, retrieval set, raw output, human delta, and Context of Use. CC-11 lists many of these but not structured **credibility assessment artifacts** or **field-level** before/after. | Structured generation event schema; field-level audit; CoU + risk class per agent task; exportable inspection package. |
| GAP-06 | **Electronic signature strength (MFA, meaning, delegation)** | EMA Annex 11 / industry practice push MFA for critical GxP e-signatures; signatures need displayed meaning (reviewed/approved/authored) and delegation of authority. | MFA-bound e-sign; signature meaning dictionary; time-bound delegation; training-record gate for signatories. |
| GAP-07 | **Bidirectional RIM synchronization** | M2-13 lists RIM as a connector; practice requires product/application/sequence metadata as **system of record** sync (not one-way pull). | Two-way RIM sync for application numbers, sequences, HA correspondence IDs, registration status. |

---

## High-priority operational gaps

| ID | Gap | Why it matters | Suggested feature |
|---|---|---|---|
| GAP-08 | **Continuous / incremental publishing** | eCTD 4.0 + modern RIM patterns favor continuous publish, not big-bang assembly. | Leaf-level publish readiness; differential package build; same-day resubmit path. |
| GAP-09 | **PDUFA / regulatory clock & milestone calendar** | Leads need clocks (PDUFA goals, IR response due dates, clock-stops) — not only “commitments” (M2-34). | Agency clock objects; auto-calc from correspondence; dashboard deadline heat. |
| GAP-10 | **Health authority correspondence as first-class object** | IRs, CRLs, advice letters drive work; M2-11 drafts responses but correspondence lifecycle (receipt, triage, commitment extraction) is thin. | Correspondence inbox; auto-link to sections; commitment extraction into M2-34. |
| GAP-11 | **DMF / ASMF / CEP / LoA reference handling** | CMC filings routinely reference Type II DMFs, ASMFs, CEPs with LoAs and holder communications. | External reference registry; LoA expiry tracking; Module 1/3 cross-links. |
| GAP-12 | **Labeling & SPL-specific workflow** | Module 1 labeling / SPL / PLR has different structure and validation than narrative CTD leaves. | SPL editor integration; labeling negotiation version chain; carton/container artwork linkage. |
| GAP-13 | **Cross-sequence lifecycle preview** | Authors need cumulative vs current-sequence views before publish (Mei’s pain). M2-33 archives after submit; need **pre-submit** cumulative preview. | Lifecycle operator simulator; cumulative TOC preview; “as agency will see it” viewer (extends M2-30). |
| GAP-14 | **Granularity ruleset enforcement** | Wrong document granularity causes technical rejection. Spec maps requirements to sections but not agency granularity rules as a validator. | Per-agency granularity rules; block attach if leaf violates hierarchy. |
| GAP-15 | **Change control for the requirement ruleset itself** | Extracted requirements (M1-06+) are GxP-impacting configuration. Need formal change control, approval, and effective dating — not only SOP binding (M1-17). | Ruleset change requests; dual approval; effective/expiry dates; impact analysis on live drafts. |

---

## Regional & portfolio gaps

| ID | Gap | Why it matters |
|---|---|---|
| GAP-16 | **Broader agency footprint** | Spec lists FDA, EMA, HC, PMDA, MHRA. Global portfolios also need TGA, Swissmedic, ANVISA, NMPA, HSA, MFDS, WHO PQ, etc., with region toggles. |
| GAP-17 | **NeeS / non-eCTD channels** | Some markets still accept NeeS or portal-specific formats; pure eCTD export is insufficient. |
| GAP-18 | **UK MHRA divergence post-Brexit** | MHRA Module 1 and process diverge from EMA; needs explicit template/ruleset, not “EMA-like.” |
| GAP-19 | **IDMP operational depth** | CC-16 mentions IDMP alignment; EU practice needs PMS/SPOR integration points, substance/organization IDs, not only a data model flag. |
| GAP-20 | **Multi-application product family** | One molecule → IND/NDA/BLA/MAA + supplements; need product family view and shared Module 3 reuse across applications. |

---

## Collaboration, UX & enterprise gaps

| ID | Gap | Why it matters |
|---|---|---|
| GAP-21 | **Command palette / keyboard-first navigation** | Expert users live in dense tools; 2026 SaaS baseline is ⌘K jump-to-section/action. Spec’s progressive disclosure benefits from this. |
| GAP-22 | **Notification preference center** | M1-19 alerts exist; needs channel prefs (in-app/email), digest vs real-time, quiet hours for global teams. |
| GAP-23 | **Accessibility (WCAG 2.2 AA)** | GxP enterprise procurement increasingly requires a11y; dense instrument UIs often fail. |
| GAP-24 | **Training mode vs production data segregation** | CC-22 sandbox is good; need hard environment walls, watermarking, and no accidental promotion of training content. |
| GAP-25 | **Comment @mentions & task assignment** | Review comments (M2-24) without assignment/SLA become noise. |
| GAP-26 | **Offline / air-gapped deployment runbook** | CC-14 mentions on-prem; need offline model packaging, CV/ruleset update channels for air-gapped GxP sites. |

---

## AI / grounding gaps

| ID | Gap | Why it matters |
|---|---|---|
| GAP-27 | **Context-of-Use registry per agent task** | FDA AI credibility framework: each model use needs defined CoU and risk class. |
| GAP-28 | **Human edit delta metrics** | Measure how much humans rewrite AI drafts (drift signal + validation evidence). |
| GAP-29 | **Retrieval allow-list enforcement UI** | ARC-02 says no general web retrieval; need admin UI for allow-listed corpora and blocked sources. |
| GAP-30 | **Numeric claim lint vs source tables** | Beyond isolation (CC-03): automated re-diff of every number in narrative against data room snapshot after upstream data refresh. |

---

## Security, privacy & multi-tenancy gaps

| ID | Gap | Why it matters |
|---|---|---|
| GAP-31 | **Attribute-based access (ABAC) by program/region/module** | CC-10 RBAC is necessary but not sufficient for “CMC confidential vs clinical” and partner CDMO visibility. |
| GAP-32 | **PHI / PII scanning before agent context** | CC-13 de-ID is stated; need automated PHI scanners before documents enter retrieval for drafting. |
| GAP-33 | **Tenant data residency proof & encryption keys** | Procurement asks for residency attestations and customer-managed keys. |
| GAP-34 | **Business continuity for submission packages** | Immutable archive of **as-submitted** bytes with disaster recovery RPO/RTO for inspection. |

---

## Content types under-specified

| ID | Gap |
|---|---|
| GAP-35 | Meeting packages / briefing documents / Type B/C meeting requests as templates with same grounding rules. |
| GAP-36 | Annual reports / DSUR / PBRER structured generation paths. |
| GAP-37 | REMS document set & REMS assessments as structured objects. |
| GAP-38 | Pediatric plans (PIP/PSP) lifecycle separate from main CTD sequence. |
| GAP-39 | Artwork / mockups / patient information leaflets localization queue. |

---

## Mapping: personas → missing capabilities

| Persona | Spec coverage | Still missing |
|---|---|---|
| Priya (Medical writer) | Strong (grounding, summaries) | Concurrent edit, hyperlink maintenance, literature library UX polish, edit-delta feedback |
| Daniel (CMC) | Strong (numeric isolation) | DMF/LoA registry, multi-CDMO data mapping UI, unit conversion governance |
| Mei (Publishing) | Strong (validation) | Continuous publish, granularity rules, checksum/STF, cumulative pre-view, CV keywords |
| Sarah (Lead) | Good (dashboard) | Regulatory clocks, portfolio capacity, multi-app product family |
| Arjun (QA) | Good (audit) | Field-level AI audit, MFA e-sign, CoU registry, inspection export pack |
| Elena (Intel) | Good (change feed) | Ruleset change control, broader agency sources, impact simulation for SOP updates |

---

## Recommended additions to build sequence

Insert after Foundation (Module 1), before heavy drafting agents:

1. **GAP-05 / GAP-27** — Generation event schema + CoU registry (validation of AI path).  
2. **GAP-01 / GAP-03 / GAP-14** — v4.0 CV, STF, granularity (publishing correctness).  
3. **GAP-02 / GAP-13** — Hyperlinks + cumulative preview (Mei’s RTF prevention).  
4. **GAP-06 / GAP-15** — E-sign MFA + ruleset change control (Arjun’s inspection path).  
5. **GAP-07 / GAP-09 / GAP-10** — RIM sync, clocks, correspondence (Sarah/Elena operations).

---

## Design system note (Aug 2026 UX)

Spec visual direction (precision instrument, provenance chips) remains correct. Modernization applied in the application:

- Command palette (GAP-21), AI activity rail, calmer density with clearer hierarchy  
- Status-first chips + bento portfolio layout  
- Keyboard affordances, reduced decorative motion  
- Provenance chip retained as signature component; confidence states more legible  
- Optional dark instrument chrome for drafting marathon sessions without pure black glass illegibility  

---

## Conclusion

Do **not** rewrite the core spec — extend it. The largest real-world risks if ignored are **technical validation failures (GAP-01–03, 14)**, **inspection-grade AI audit (GAP-05–06, 27)**, and **RIM/lifecycle operations (GAP-07–10)**. The application scaffold implements the priority screens from §6 of the UX doc and surfaces several GAP items in the UI as first-class concepts for iterative engineering.
