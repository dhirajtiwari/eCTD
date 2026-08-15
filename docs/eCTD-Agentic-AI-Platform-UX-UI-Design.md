# Agentic eCTD Platform — UX/UI Design Document
## Personas, Journeys, Information Architecture & Design System

Companion document to `eCTD-Agentic-AI-Platform-Feature-Spec.md`. Every persona pain point and journey stage below is mapped to specific feature IDs from that spec (M1-xx, M2-xx, CC-xx, ARC-xx), so this doubles as a UX rationale layer for the engineering backlog, not just a design mood board.

---

## 1. Research basis

Regulatory affairs, medical writing, and CMC authoring are established, well-documented professional roles with consistent, industry-recognized responsibilities and friction points — cross-functional coordination overhead, harmonizing data from variably structured sources (CoAs, stability tables, batch records), keeping pace with evolving regional guidance, and the manual propagation of changes across cross-referenced documents. Existing RIM/publishing tools in this space are frequently described by their own users and vendors as functional but utilitarian, requiring significant training investment, particularly where configurability has been prioritized over usability. These characteristics inform the personas and design principles below.

---

## 2. Personas

### 2.1 Priya — Regulatory Affairs Medical Writer
**Owns:** Module 2 (Summaries) and Module 5 (Clinical) narrative content.
**Goals:** Produce accurate, well-organized summaries that faithfully represent underlying clinical data; keep pace with review cycles without sacrificing clarity.
**Daily friction:** Chasing down which version of a CSR or dataset is current; manually re-verifying that a summary still matches source data after upstream revisions; formatting and cross-reference upkeep consuming time that should go to content judgment; uncertainty about whether a cited guideline is still in force.
**Moment that matters:** Drafting a Clinical Overview section and needing to trust, at a glance, that every claim in it is still backed by current source data.
**Primary features:** M2-07, M2-10, CC-01, CC-02, CC-04, CC-05, M2-18, M2-20, M2-21.

### 2.2 Daniel — CMC/Quality Regulatory Author
**Owns:** Module 3 (Quality) content — drug substance/drug product sections, specs, stability, validation.
**Goals:** Translate dense, variably-formatted lab and manufacturing data (batch records, Certificates of Analysis, stability tables from multiple CDMOs) into accurate, submission-ready narrative and tables without transcription error.
**Daily friction:** Source data arrives in inconsistent formats across contract manufacturers; a single transcription slip in a spec or acceptance criterion carries outsized regulatory risk; keeping specs consistent across products and markets is manual cross-checking today; unclear which SOP version governed a given historical submission when revisiting it.
**Moment that matters:** Confirming that every number in a stability section came directly from validated source data, not from a model's best guess.
<br>**Primary features:** M2-08, M2-15 (CC-03), M2-16, M1-17, M2-19, M2-20.

### 2.3 Mei — Regulatory Operations / Publishing Specialist
**Owns:** Content plan assembly, technical publishing, validation, and gateway submission.
**Goals:** Assemble a technically flawless eCTD package on the first attempt; avoid late-stage discoveries of broken links, wrong granularity, or lifecycle-operation errors.
**Daily friction:** Technical validation issues (naming, hyperlinks, checksums, lifecycle operations) are typically caught late, close to a filing deadline; coordinating last-minute author changes into an already-assembled package; manually tracking which document belongs to which lifecycle operation across a growing sequence history.
**Moment that matters:** The final pre-submission validation pass — needing total confidence nothing will trigger a gateway rejection.
**Primary features:** M2-01, M2-03, M2-27, M2-28, M2-29, M2-30, M2-32.

### 2.4 Sarah — Regulatory Affairs Lead / Program Director
**Owns:** Portfolio-level submission strategy, timelines, and health-authority relationship.
**Goals:** See real-time status and risk across every active program without chasing individual authors; make resourcing and timeline decisions early, not after a deadline slips.
**Daily friction:** Program status today typically means status meetings, shared spreadsheets, and delayed visibility into where a submission is genuinely stuck versus nominally "in progress."
**Moment that matters:** A steering meeting where she needs to state, with confidence, exactly what's blocking each active filing.
**Primary features:** CC-18, CC-19, M1-13, M1-14, M2-35.

### 2.5 Arjun — QA / Compliance Reviewer
**Owns:** GxP compliance sign-off, audit readiness, model/process governance oversight.
**Goals:** Be able to reconstruct, for any submitted section, exactly what was AI-generated, what was human-edited, who approved it, and against what source data and guideline version — on demand, for an inspector.
**Daily friction:** Reconstructing authorship and review history after the fact is currently a manual archaeology exercise across email, shared drives, and document metadata.
**Moment that matters:** An inspection question about a specific claim in a specific section, needing a complete answer in minutes, not days.
**Primary features:** CC-07, CC-09, CC-10, CC-11, CC-12, M2-25, M2-26.

### 2.6 Elena — Regulatory Intelligence Analyst
**Owns:** Monitoring global guidance changes and translating them into internal requirement and SOP updates.
**Goals:** Catch a relevant guidance change before it becomes a submission problem; communicate its impact to the right program teams quickly and precisely.
**Daily friction:** Global guidance changes continuously across many agencies; today, catching a relevant change and manually figuring out which active programs and sections it touches is slow and easy to miss.
**Moment that matters:** A guideline revision lands, and she needs to know within the hour which live drafts are now potentially out of date.
**Primary features:** M1-02, M1-19, M1-14, M1-05, CC-19.

---

## 3. Design principles

These are the non-negotiables that should shape every screen, derived directly from the personas' moments that matter and from the accuracy requirements in the feature spec (§3.1 of the feature spec).

1. **Provenance is never optional chrome.** Every AI-authored sentence carries a visible, one-click path back to its source. This is Priya's and Daniel's core trust requirement, and it is Arjun's core audit requirement — one design decision serves both.
2. **Status before content.** A user should know a section's state (drafting / flagged / in review / approved / published) before reading a word of it. Status is never buried in a sidebar the user has to go looking for.
3. **The system never silently resolves ambiguity.** Low-confidence content, source conflicts, and SOP-vs-guideline divergence are always surfaced as visible, actionable flags — never smoothed into fluent-sounding text.
4. **Progressive disclosure, not simplification.** These are expert users with years of domain training. Density is appropriate; the goal is organizing density so the right depth is available at the right moment, not hiding complexity from people who need it.
5. **One verb, one meaning, everywhere.** "Draft," "Flag," "Verify," "Approve," "Publish" mean exactly the same thing on every screen they appear on. A button labeled "Approve" always produces the same state transition.
6. **Design for the audit, not just the author.** Every screen should be reconstructable as evidence months later — this shapes what gets logged and surfaced, not just what gets displayed live.
7. **Respect the domain's own vocabulary.** Use CTD section numbers, ICH terminology, and the personas' own job titles and language throughout — never generic SaaS terms ("items," "records") where a domain term ("leaf," "sequence," "requirement unit") exists and is what the user already thinks in.

---

## 4. Core user journeys

### 4.1 Guideline change → drafting impact (Elena → Priya/Daniel)
| Stage | Persona action | Pain today | Platform response | Features |
|---|---|---|---|---|
| 1. Detection | Elena's feed shows a revised FDA guidance | Manual monitoring across agency sites | Automated change detection with diff and changelog | M1-02 |
| 2. Impact scoping | Elena checks which CTD sections/programs are touched | Manual cross-referencing against every active program | Knowledge graph auto-resolves affected sections/programs | M1-11, M1-12, M1-19 |
| 3. Notification | Affected authors are notified | Ad hoc email/Slack, easy to miss | Targeted alert routed to section owner with direct link to the requirement delta | M1-19, CC-19 |
| 4. Draft update | Priya/Daniel review the delta and update affected content | No structured way to know a draft is now stale | Section flagged "requirement updated since last draft," diff shown inline | M1-14, CC-05 |
| 5. Re-verification | Updated section re-enters review | Manual re-check | Standard review workflow, with the guideline-change reason visible to reviewers | M2-23, M2-26 |

### 4.2 Drafting a CTD section with full traceability (Daniel, Module 3)
| Stage | Persona action | Pain today | Platform response | Features |
|---|---|---|---|---|
| 1. Source assembly | Daniel points the section at relevant batch/stability data | Manually hunting across CDMO files, inconsistent formats | Data room resolves and snapshots the correct source version | M2-13, M2-14, M2-16 |
| 2. Draft generation | Agent drafts narrative from source data | N/A (currently manual) | Specialist CMC agent drafts narrative; numeric values render from data pipeline, not free text | M2-08, M2-15 |
| 3. Grounding check | Daniel reviews the draft | Trusting AI output on faith, or re-deriving everything by hand | Every claim carries an inline citation to the exact source record; low-confidence spans are flagged, not smoothed | CC-01, CC-02, CC-04 |
| 4. Verification pass | — | — | Independent critic agent checks draft against source before it reaches Daniel | CC-06 |
| 5. Human edit & sign-off | Daniel edits and submits for review | Manual redline via Word/email | In-app redline, routed through the configured review chain, hard gate before "final" | M2-24, M2-25, M2-23 |
| 6. Audit trail | — | Reconstructed manually after the fact | Full generation/edit/approval history captured automatically | CC-11 |

### 4.3 Assembly, validation & submission (Mei)
| Stage | Persona action | Pain today | Platform response | Features |
|---|---|---|---|---|
| 1. Content plan check | Mei confirms every required leaf is present | Manual checklist against guidance | Content plan pre-populated from Module 1 requirement checklist; gaps visible before assembly starts | M2-02, M1-13, M1-14 |
| 2. Package assembly | Mei assembles the sequence | Manual folder/XML construction | One-click assembly with correct lifecycle operations per leaf | M2-03, M2-27 |
| 3. Technical validation | Mei checks for errors | Often caught late, close to deadline | Full agency validation-rule check runs pre-finalization, with a gateway preview | M2-28, M2-29, M2-30 |
| 4. Exception handling | Mei fixes flagged issues | Manual investigation | Each validation failure links directly to the offending leaf/element for one-click navigation | M2-29 |
| 5. Submission | Mei submits | Manual gateway upload, hoping nothing was missed | Direct gateway integration with delivery receipt tracking | M2-32 |

### 4.4 Portfolio oversight (Sarah)
| Stage | Persona action | Pain today | Platform response | Features |
|---|---|---|---|---|
| 1. Morning check | Sarah opens her dashboard | Status meetings, spreadsheets | Live readiness view across all active programs | CC-18 |
| 2. Risk scan | Sarah looks for what's blocked | Finds out reactively | Gaps, flags, and overdue items surfaced by severity, not just a list | CC-18, M1-14 |
| 3. Guideline impact | Sarah checks if a recent guidance change affects her portfolio | Relies on Elena reaching out individually | Portfolio-level regulatory intelligence view | CC-19 |
| 4. Drill-down | Sarah opens a specific blocked program | Requests a status update from the team | One click into the program's own dashboard and the specific blocking section | CC-18 |

---

## 5. Information architecture

```
Home / Portfolio Dashboard        (Sarah's primary view — CC-18, CC-19)
│
├── Guidelines & Requirements      (Module 1 — Elena's primary workspace)
│   ├── Source Library             (M1-01, M1-03, M1-04)
│   ├── Requirement Explorer       (knowledge graph browser — M1-11, M1-12)
│   ├── Guideline Change Feed      (M1-02, M1-19)
│   ├── SOP Crosswalk              (M1-15, M1-16, M1-17)
│   └── Ask the Knowledge Base     (natural-language query — M1-18)
│
├── Programs                       (per asset/product)
│   └── [Program Name]
│       ├── Requirement Checklist & Gaps   (M1-13, M1-14)
│       ├── Content Plan / TOC             (M2-02)
│       ├── Drafting Workspace             (Priya's & Daniel's primary view — M2-06..M2-12, CC-01..CC-08)
│       ├── Review Queue                   (M2-23..M2-26)
│       ├── Validation & Publishing        (Mei's primary view — M2-27..M2-32)
│       ├── Submission Archive             (M2-33)
│       └── Commitments & Obligations      (M2-34, M2-35)
│
└── Governance                     (Arjun's primary workspace)
    ├── Audit Log                  (CC-11)
    ├── Model Governance           (CC-12)
    └── Access & Roles             (CC-10)
```

---

## 6. Screen inventory (priority order for build)

| Screen | Primary persona | Purpose | Key features surfaced |
|---|---|---|---|
| Portfolio Dashboard | Sarah | Cross-program status, risk, readiness | CC-18, CC-19 |
| Drafting Workspace | Priya, Daniel | Source-grounded section drafting with inline provenance | CC-01, CC-02, CC-04, CC-06, M2-08 |
| Review Queue | Reviewers (all) | Structured multi-tier review with redline | M2-23, M2-24, M2-25, M2-26 |
| Validation & Publishing | Mei | Technical compliance check and package assembly | M2-27–M2-30 |
| Requirement Explorer | Elena, all authors | Browse/query the regulatory knowledge graph | M1-11, M1-18 |
| Content Plan / TOC | Mei, program team | Section-by-section status and ownership | M2-02, M1-13 |
| Audit Log / Evidence View | Arjun | Full reconstruction of a section's history | CC-11 |

The first two rows (Portfolio Dashboard, Drafting Workspace) are mocked up at higher fidelity below, since they represent the two extremes of the product's information density — portfolio glance vs. deep single-section work — and most other screens inherit their visual language.

---

## 7. Visual design system

**Direction:** the product should read as a precision instrument for domain experts, not a consumer SaaS tool — closer to an avionics or laboratory-instrument panel than a marketing site. Density is a feature, not a flaw, as long as it's organized. Trust is communicated through visible provenance, not through soft, reassuring visual language.

**Palette**
- `#12213B` — Ink (primary — navigation, headers, primary text)
- `#EDF0F4` — Paper (background — cool, not warm-cream; evokes a clean instrument surface, not a document mockup cliché)
- `#FFFFFF` — Surface (cards/panels)
- `#2F7A6F` — Verified teal (grounded/approved status, citation chips)
- `#C9862A` — Pending amber (in-review, awaiting action)
- `#B54C3D` — Flagged clay (conflicts, low-confidence, validation failures)
- `#5B6B84` — Muted slate (secondary text, metadata)

**Typography**
- Display/UI headers: **Space Grotesk** — geometric, technical, no editorial warmth; used at restrained sizes, not oversized hero type, since this is a working tool, not a landing page.
- Body/UI text: **Inter** — high legibility at small sizes for dense tables and forms.
- Data, citations, document IDs, section numbers: **IBM Plex Mono** — every citation chip, sequence number, and CTD section reference uses the mono face, so structured/traceable data is visually distinct from prose at a glance.

**Signature element — the Provenance Chip**
A small, consistently-styled tag attached inline to any AI-generated or AI-assisted content: `[3.2.P.8 · Stability Report R-2291 · p.14]` in mono type, with a colored left edge (teal/amber/clay) indicating confidence, and a click target that opens the source document scrolled to the exact location. This single component is the visual embodiment of the platform's core promise — nothing is asserted without a visible, checkable source — and it recurs everywhere content appears: drafting workspace, review queue, audit log, even the dashboard's flagged-item lists.

**Layout logic**
- Drafting Workspace: three-pane instrument layout — source viewer (left) / draft editor (center) / status-and-provenance rail (right) — so verification never requires leaving the writing surface.
- Dashboard: card-per-program grid with a readiness meter, not a single aggregate score, since Sarah needs to see where risk lives, not just that risk exists.
- Motion: minimal and functional only — status transitions animate briefly to draw the eye to a change, provenance panels slide rather than jump. No ambient or decorative motion; this is a tool used for hours at a stretch, not a moment of delight.

Two flagship screens are built out at high fidelity as companion files: `drafting-workspace-mockup.html` and `portfolio-dashboard-mockup.html`.
