# Regulation Review Log — 2026-08-30

Successor to [`REGULATION_REVIEW_2026-08.md`](REGULATION_REVIEW_2026-08.md) (15 Aug HA-catalog review). This pass re-verifies the pinned HA catalog and adds **AI-for-regulatory directive** tracking, aligned to the effort in [`REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md`](REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md) and [`REGULATORY_CONFORMANCE_REVIEW_2026-08-30.md`](REGULATORY_CONFORMANCE_REVIEW_2026-08-30.md).

## What changed in this refresh (WS3)

| Source | Fact | Product change |
|---|---|---|
| FDA AI guidance (FDA-2024-D-4689, Jan 2025 draft) | 7-step risk-based credibility framework; model risk = influence × consequence; per-COU credibility. **Still draft** — verify finalization. | `HaStandardEntry.aiDirective` for FDA; `/standards` **AI directive** column; full framework implemented in Governance (WS1). |
| EMA reflection paper (EMA/CHMP/CVMP/83833/2023, final Sep 2024) + EMA/HMA LLM principles | Risk-based, human oversight, data governance, transparency; LLM confidentiality/verification. | `aiDirective` for EMA; EMA principles panel in `/governance`. |
| MHRA AI strategy + AI Airlock (2024–2025) | UK pro-innovation, transparency, human accountability; diverges from EMA. | `aiDirective` for MHRA. |
| EU AI Act (Reg. (EU) 2024/1689) | GPAI transparency/technical-documentation duties; human oversight. | Recorded in plan §0 + conformance review; AI-disclosure manifest in package (WS1 AI-08). |
| Catalog holistic re-review | eCTD dates (FDA v4.0 IG v1.7 / CV v1.0.3, EMA VC v1.1 applicable 2026-07-15, PMDA v4.0 mandatory 2026-04-01, ICH M8 support pkg 2026-07-30) unchanged since 22 Aug review. | `CATALOG_REVIEW_DATE` re-stamped **2026-08-30**. |

## Files updated

- `src/lib/data/ha-standards-catalog.ts` — `aiDirective` field + FDA/EMA/MHRA entries; `CATALOG_REVIEW_DATE = 2026-08-30`.
- `src/app/standards/page.tsx` — **AI directive** column (badge + tooltip).
- Governance (WS1): `src/lib/ai/credibility.ts`, `src/lib/services/governance.ts`, `/governance` UI.

## Still demo / not certified

Agency validation engines, official ICH/FDA/EU schema packages, PDF/A font embedding, Part 11 MFA e-sign, and live crawlers remain **not** claimed. The FDA AI guidance is a **draft**; re-verify finalization before any filing SLA. Catalog remains a planning aid — re-verify primary notices before filing.

## Primary URLs

- FDA AI guidance: https://www.fda.gov/regulatory-information/search-fda-guidance-documents/considerations-use-artificial-intelligence-support-regulatory-decision-making-drug-and-biological
- EMA AI reflection paper: https://www.ema.europa.eu/en/documents/scientific-guideline/reflection-paper-use-artificial-intelligence-ai-medicinal-product-lifecycle_en.pdf
- EU AI Act: https://eur-lex.europa.eu/eli/reg/2024/1689/oj
- FDA eCTD: https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/electronic-common-technical-document-ectd
- EMA eSubmission: https://esubmission.ema.europa.eu/eCTD%20NMV/eCTD.html
