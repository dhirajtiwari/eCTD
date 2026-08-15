# Regulation Review Log — 2026-08-15

Later product work (SOP library, dossier data room, NX-402 fixtures, e2e) is recorded in `CURRENT_STATE.md`, `SOP_AND_DOSSIER_WORKFLOW.md`, and `TEST_RUN_2026-08-16.md`. This file remains the HA-catalog review from 15 Aug.

Review of Aether eCTD codebase + docs against **public** FDA, EMA, ICH, PMDA, Health Canada, Swissmedic, and MHRA eCTD materials current as of mid-August 2026.

## Findings applied in this refresh

| Source | Fact | Product change |
|---|---|---|
| FDA eCTD page / Data Standards Catalog | v4.0 accepted for **new** NDA/BLA/ANDA/IND/MF since **2024-09-16**; **no forward compatibility** | Validation info `FDA-FC-01`; catalog + v4 backbone comment |
| FDA v3.2.2 standards page | Validation Criteria PDF **4.5 / 2025-10-20**; XLS removed; File Format Spec **v9.2** | Catalog `validationPack` / `ICH_ECTD_V4` |
| FDA v4.0 standards page | ICH IG Package **v1.6**; CV Package **v1.0** date-support **2025-02-21**; M1 IG update **2025-10-20** | CV package rename `ICH-eCTD-v4.0-CV` v1.0 effective 2025-02-21 |
| EMA eSubmission | EU **VC v1.1** published **2026-03-13**, applicable **2026-07-15**; optional CAP **2025-12-22**; recommended **Q1 2027**; mandatory new CAP MAA **Q1 2028** | `EMA-VC-11`; enterprise research dates corrected from older “2027 mandatory” shorthand |
| EMA | EU CV **v3** Nov 2025; Practical Guidance v1 Dec 2025; FC pilot since Mar 2026 | Catalog notes |
| PMDA / industry | **v4.0 mandatory 2026-04-01**; JP Module 1 + JP CV | Warning `PMDA-V4-01` if sequence still 3.2.2 |
| Swissmedic | IG package **v1.1 July 2026**; tech by end-2026; go-live **2027** | Catalog row |
| ICH M8 | Support package update **2026-07-30** | Catalog ICH row |
| FDA TCG | Path length ~**150**; leaf title **512**; US Letter; no security | `PATH-150` check; PDF baseline in catalog |
| EMA/EU | A4 regional PDFs | `PDF-PAGE-01` info for A4 regions |

## Docs updated

- `ENTERPRISE_eCTD_MARKET_AND_GUIDELINES_RESEARCH.md` — timelines corrected  
- `ECTD_DOCUMENT_STANDARDS.md` — review stamp + catalog pointer  
- `CURRENT_STATE.md`, `ARCHITECTURE.md`, `README.md`, `IMPLEMENTATION_PLAN.md` — `/standards` + API  

## App updated

- `src/lib/data/ha-standards-catalog.ts` — pinned HA table  
- `GET /api/standards` and `/standards` UI  
- Validation suite HA hooks + v4 `submissionUnit` backbone (UUID, CV pin, checksum-type)  
- E2E covers catalog, TOC PDF, leaf PDF  

## Still demo / not certified

Agency validation engines, real ESG/EMA Gateway, JP Module 1 templates, and certified PDF/A font embedding are **not** claimed. Catalog is a planning aid — re-verify primary notices before filing SLAs.

## Primary URLs

- https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/electronic-common-technical-document-ectd  
- https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v40-and-regional-m1  
- https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v322-and-regional-m1  
- https://esubmission.ema.europa.eu/eCTD%20NMV/eCTD.html  
- https://ich.org/page/ich-electronic-common-technical-document-ectd-v40  
- https://www.swissmedic.ch/swissmedic/en/home/services/submissions/ectd-v4-0-2.html  
