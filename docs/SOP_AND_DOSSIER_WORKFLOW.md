# SOP library, data room & dossier start — guidelines, market, Aether

**Date:** 2026-08-16 (fixtures + e2e recorded in `TEST_RUN_2026-08-16.md`)  

## Are the prior HA / export updates done?

Yes. Leaf DOCX/PDF, multi-leaf TOC, inter-leaf hyperlinks, eCTD ZIP, HA standards catalog, and the Aug 2026 regulation review are in the running app and documented in `CURRENT_STATE.md` / `REGULATION_REVIEW_2026-08.md`. This note is the **SOP + dossier-start** layer on top of that.

---

## Do we have the workflow you described?

| Need | In the app now | Honest limit |
|---|---|---|
| Company SOP library + upload | **`/sops`** — file (txt/md/pdf extract) or paste; version, owner, CTD map | Not a QMS: no training records, virus scan, or Veeva connector |
| Drafting references SOPs | Retrieval **boosts effective SOPs** for the CTD section; prompt treats SOP as company constraint; generate **pins SOP versions** (M1-17) | Only `effective` SOPs are used |
| Keep SOPs aligned with official pubs | **Fetch official pubs** (HA catalog → change feed) + **alignment check**; guideline crawl also runs this | **Not a live crawl** of FDA.gov / ema.europa.eu. Catalog + seeded change feed |
| Then SOPs are updated | Human **Revise** (supersede prior version) or **Acknowledge**. **Never auto-rewritten** | Matches GxP: HA pubs are inputs to change control |
| Responsible user starts drafting | **`/programs/new`** — role switcher (Reg lead / author / QA) | Role is demo persona, not ABAC |
| Pick module, type, dates, study ID | Wizard: submission type, regions, eCTD 3.2.2/4.0, study ID, due date, planned submit, **focus module** | Skeleton is a shared ICH TOC clone, not type-specific M1 forms |
| Create the dossier | POST `/api/programs` → own TOC + empty data room | In-memory / `.data/store.json` |
| Upload several source docs **for this dossier** | Content plan **Dossier data room** — files bound to `programId` | Text extract; no EDMS checkout |
| Those docs are dossier-specific | Retrieval order: **this dossier’s files → effective SOPs → library** | Library sources still exist as fallback for the demo |

---

## What guidelines and GxP actually say

This is **not** an ICH eCTD XML requirement. ICH/FDA/EMA tell you **how to file**. **How you author** is company quality-system + GxP:

| Theme | Source of the expectation | What “good” looks like |
|---|---|---|
| **Controlled SOPs** | 21 CFR 211.22 / 211.100, EU GMP Ch. 4, ICH Q10 | Unique ID, version, effective date, owner, supersession, training before use |
| **Guidance vs SOP** | FDA/ICH guidance is *not* law unless adopted; company SOP is the implemented procedure | If SOP is **stricter**, follow SOP. If **looser**, do **not** silently follow SOP — QA resolves |
| **No silent conflict resolution** | Annex 11, ALCOA+, data-integrity culture, spec **M1-05** | Flag and queue humans. Agents must not rewrite SOPs |
| **Version binding** | Inspection reconstruction; spec **M1-17** | A filed sequence records **which SOP version** governed authoring |
| **Data room / snapshot** | ALCOA+; spec **M2-14** | Cite the exact source version used. Upstream LIMS/CSR updates must not silently change a frozen draft |
| **Submission planning** | ICH M4 Comprehensive TOC; regional Module 1 | Submission *type* drives skeleton and lifecycle (new / replace / append) |
| **Study identity** | STF / `define.xml`; eCTD 4.0 study UUID | Stable study ID on the dossier from day one |
| **HA publications** | FDA Federal Register / ESG pages, EMA eSubmission, ICH Q/E/M, PMDA | Inputs to **SOP change control**, not automatic SOP rewrites |
| **AI drafting** | FDA 2025 AI credibility (CoU), Part 11, Annex 11 | Human review/approval; revalidatable model pin; generation event with retrieval set |

Official sites **do not** publish “update this company’s SOP.” Regulatory intelligence (Elena persona) watches HA sites → impact assessment → SOP revision → training → only then authors use the new SOP.

---

## How frontier applications do this

| Product class | What they own | Pattern |
|---|---|---|
| **Veeva Vault QMS** | SOP lifecycle, training, periodic review, CAPA | Effective SOP is gated on training. Authoring systems **read** the effective version; they do not own QMS. |
| **Veeva Vault RIM / Submissions** | Application, sequence, HA, dates, content plan | Planning object (IND/NDA/MAA + sequence + due date). Content comes from Vault Docs. Publishing consumes **approved, versioned** docs. |
| **Veeva Vault Docs / Documentum / OpenText** | EDMS / data room | Per-submission binder or snapshot. Version lock at sequence freeze. |
| **LORENZ docuBridge / EXTEDO eCTDmanager** | Compile, validate, gateway | Assume **already-controlled** PDFs. They do not replace SOP management or medical writing. |
| **MasterControl / Veeva QMS periodic review** | SOP vs new ISO/ICH/FDA | Gap assessment → change control → CAPA if SOP is stale. |
| **Regulatory intelligence tools** (Cortellis, AgencyIQ, in-house crawlers) | HA change feed | Feed QMS / RIM; never auto-edit GxP procedures. |
| **Newer “AI medical writing” tools** | Draft from CSR/CMC sources | Best-in-class still require: allow-listed sources, SOP constraints, human sign-off. Few pin SOP version per generation event. |

**Aether position:** SOP library + dossier data room **inside the authoring workbench**, so agents cannot draft without company constraints and this-sequence sources — then still publish through the eCTD compile path. We do **not** replace QMS or a certified publisher.

Typical large-pharma sequence (what we model):

```
HA publication / crawl
  → impact assessment (open finding)
  → SOP revision + training (human)
  → responsible role creates dossier (type, study, dates, module)
  → data-room snapshot for this sequence
  → draft leaves (grounded)
  → multi-tier review + e-sign
  → validate + ZIP
```

---

## Intended user flow (now in the app)

1. **Regulatory intelligence / QA** uploads SOPs at `/sops` (file or paste). Status starts **in review**.  
2. **Fetch official pubs** (or guideline crawl) compares SOPs to HA catalog + change feed. Conflicts are **not** auto-resolved.  
3. Human **revises** SOP (prior version superseded) and **marks effective**.  
4. **Responsible role** (Reg lead / author) opens **New dossier**.  
5. Enters **code, type, regions, eCTD version, study ID, due date, planned submit date, focus module**.  
6. System creates **CTD skeleton** + empty data room.  
7. Team **uploads dossier sources** (CSR, CoA, stability report) mapped to CTD sections — **this dossier only**.  
8. Author opens the **focus module / section** → Generate. Retrieval: **this dossier’s files → effective SOPs → library**. Generation event records **SOP versions used**.  
9. Review → e-sign → validate → ZIP.

---

## API

| Method | Path |
|---|---|
| GET/POST | `/api/sops` (`action: fetch \| align \| revise \| status \| acknowledge`) |
| GET | `/api/sops?findings=1` |
| GET/POST | `/api/programs` (POST = create dossier) |
| GET/POST | `/api/programs/:id/documents` |
| GET | `/api/drafts/:sectionId?programId=` (scoped retrieval) |

---

## Test documents

Realistic multi-page fixtures: `fixtures/e2e/` (SOPs + NX-402 protocol, R-4401, spec, CoA, CSR, tox, cover).  
Run: `npm run test:e2e:realistic`. Results: `docs/TEST_RUN_2026-08-16.md`.

---

## Still to build for enterprise QMS parity

- Binary file store + virus scan + checksum + production OCR (M2-16)  
- Training-gated SOP effective date  
- Live HA website fetch on a schedule (today: catalog + mock crawl)  
- Connector pull from Veeva QMS / EDMS instead of paste/upload  
- Type-specific Module 1 forms (not only a shared ICH skeleton)  
