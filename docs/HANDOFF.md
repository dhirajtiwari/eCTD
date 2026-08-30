# Handoff — eCTD Validator-Compliance Workstream

**For:** the next builder (grok build) taking this forward.
**Repo:** `dhirajtiwari/eCTD` · Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · in-memory store.
**Date of handoff:** 2026-08-22.
**Status:** All planned validator/drafting-compliance work is implemented, wired, and verified. `tsc` clean, ESLint clean on new files, `npm run test:e2e:realistic` = 55/55, `npm run build` compiles.

> This document is self-contained. Read it top to bottom before changing the validation, packaging, or drafting code paths.

---

## 1. What this workstream delivered

The goal was to make the platform's **outputs** (eCTD backbone + leaves + AI-drafted content) conform to what real eCTD validators and reviewers expect — not just look plausible. Three layers were added:

1. **Backbone conformance** — correct checksums, real ICH module structure, faithful HL7-RPS v4.0, shipped `util/` reference files, and a proper FDA regional Module 1 backbone.
2. **Real XML/schema validation** — well-formedness + structural checks (fast-xml-parser) *and* grammar validation against bundled ICH-compatible schemas (libxml2 via WASM): RelaxNG for v3.2.2, XSD for v4.0 RPS, RelaxNG for the FDA regional backbone.
3. **Drafting content-conformance** — a rules engine that gates `submit-review` on grounding/provenance, ICH-M4 completeness, ungrounded numbers, and M2→M3-5 traceability, surfaced in the drafting UI.

Everything is honest about scope: schemas are **ICH-compatible demo schemas authored here**, not the agency-issued packages, and nothing is an **agency-certified** validator. See §7.

---

## 2. Prior fixes already in place (earlier in this effort)

- **Checksums by version:** eCTD **v3.2.2 → MD5** (+ `index-md5.txt`), **v4.0 → SHA-256**, full-length, and the backbone `checksum` attributes now equal the hash of the **actual packaged leaf file**.
- **XLink namespace** corrected to `http://www.w3.org/1999/xlink`.
- **v3.2.2 hierarchy:** leaves nested under real ICH module elements (`m1-administrative-information-and-prescribing-information` … `m5-clinical-study-reports`), `xlink:type="simple"`, DOCTYPE + `xml-stylesheet` PI.
- **v4.0 backbone:** replaced the invented shape with a faithful **HL7 RPS R2** `submissionUnit` (id/code/statusCode, `componentOf/submission/sequenceNumber`, per-leaf `contextOfUse` + `document` with SHA-256 `integrityCheck`).

---

## 3. New / changed files (map)

### New files
| File | Purpose |
|---|---|
| `src/lib/data/ectd-util-assets.ts` | Bundled `util/` payload: `ICH_ECTD_3_2_DTD`, `ECTD_2_0_XSL`, `UTIL_README`, `US_REGIONAL_DTD`. |
| `src/lib/data/ectd-schemas.ts` | Authored validation schemas: `RPS_SUBMISSIONUNIT_XSD` (v4.0), `ECTD_V322_RNG` (v3.2.2 RelaxNG), `US_REGIONAL_RNG` (FDA regional). |
| `src/lib/data/ctd-requirements.ts` | `CTD_REQUIREMENTS` — ICH-M4 required-subsection/keyword map driving completeness checks. |
| `src/lib/services/xml-validation.ts` | `validateBackboneXml()` — well-formedness + structural checks via `fast-xml-parser` (sync). |
| `src/lib/services/schema-validation.ts` | `validateBackboneSchema()`, `validateRegionalSchema()`, `runSchemaValidation()` — grammar validation via `xmllint-wasm` (async). |
| `src/lib/services/content-conformance.ts` | `checkContentConformance()`, `ContentConformanceError`, `conformanceForSection()` — drafting compliance engine. |
| `src/lib/services/pdf-validation.ts` | `runPdfTechnicalChecks()` — real pdf-lib inspection of a generated leaf PDF. |

### Changed files
| File | Change |
|---|---|
| `src/lib/services/validation.ts` | Version-aware `leafChecksum`, `buildBackboneXml` (v3.2.2 + `buildRpsSubmissionUnit`), `buildUsRegionalXml`, `toPackageLeaves`, wired `validateBackboneXml` into `runValidationSuite`; `getValidation.pdfChecks` now uses real results. |
| `src/lib/services/package-builder.ts` | Real per-file checksums, `index-md5.txt`, ships `util/dtd` + `util/style` + `us-regional.dtd`, writes proper `us/us-regional.xml`, reference-resolution check, awaits `runSchemaValidation` + `runPdfTechnicalChecks`. |
| `src/app/api/validation/[programId]/route.ts` | Default `validate` action runs sync rules → `runPdfTechnicalChecks` → `runSchemaValidation`. |
| `src/app/api/drafts/[sectionId]/route.ts` | GET + PUT attach `conformance`. |
| `src/app/api/drafts/[sectionId]/submit-review/route.ts` | Returns **422 + conformance** when blocked; accepts `acknowledgeConformance`. |
| `src/lib/services/drafts.ts` | `requestReview` gates on conformance, returns `{ review, conformance }`. |
| `src/app/drafting/[sectionId]/page.tsx` | Conformance panel + "Acknowledge & submit" flow. |
| `src/lib/store/memory-store.ts` | Added `pdfChecks` field. |
| `next.config.ts` | **`serverExternalPackages` includes `xmllint-wasm`** (required — see §6). |
| `docs/ECTD_DOCUMENT_STANDARDS.md` | ZIP layout + checksum/RPS/validation notes. |

### Dependencies added
- `fast-xml-parser` (pure JS — structural validation)
- `xmllint-wasm` (WASM libxml2 — schema validation)

---

## 4. Validation findings reference (codes)

**Structural XML (`xml-validation.ts`)**
`XML-WF-00/01` well-formed · `XML-ST-00/01/02` structure/root · `XML-NS-01` xlink namespace · `XML-DTD-01` dtd-version · `XML-MOD-01` module container · `XML-LEAF-01..05` leaf attrs/title · `XML-CS-01` md5 checksum-type · `XML-RPS-01..04` RPS structure/integrity.

**Schema (`schema-validation.ts`, libxml2/WASM)**
`SCHEMA-RNG-00/01` v3.2.2 RelaxNG · `SCHEMA-XSD-00/01` v4.0 RPS XSD · `SCHEMA-REG-00/01` FDA regional RelaxNG · `SCHEMA-99` runner error.

**Drafting content (`content-conformance.ts`)**
`CONTENT-01` no content (error) · `CONTENT-02` ungrounded AI narrative (error) · `CONTENT-03` coverage <80% · `CONTENT-04` unresolved flag/abstain · `CONTENT-05` ungrounded numeric · `CONTENT-06` M2 source not traceable to M3-5 · `CONTENT-07` thin narrative · `GRN-04` missing ICH-M4 subsection · `DRAFT-01` leaf title >512 · `CONTENT-00` pass.

**PDF technical (`pdf-validation.ts`)**
PDF version · Encryption/security · Page count · Page size (region-aware US Letter/A4) · Font embedding (warns: standard-14 not embedded) · Searchable text.

---

## 5. How to run & verify

```bash
npm install
npm run dev                     # http://localhost:3000
npm run build                   # production build (must compile)
npx tsc --noEmit                # type-check
npm run test:e2e:realistic      # 55/55 (dev server must be running)
```

Quick manual checks (server running):
```bash
# schema validation codes for a v3.2.2 FDA program
curl -s -X POST localhost:3000/api/validation/prg-vr-220 -H 'Content-Type: application/json' -d '{"action":"validate"}' \
 | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).issues.map(i=>i.code).filter(c=>/SCHEMA/.test(c))))"
# expect: [ 'SCHEMA-RNG-00', 'SCHEMA-REG-00' ]

# drafting gate: an ungrounded draft returns 422; add acknowledgeConformance:true to override
```

**Verification already performed:** v3.2.2→`SCHEMA-RNG-00`, v4.0→`SCHEMA-XSD-00`, FDA v3.2.2→`SCHEMA-REG-00`; negative RelaxNG/XSD cases rejected (bad `operation`/`checksum-type`); ungrounded draft → `CONTENT-02` → HTTP 422, acknowledge → 200; region-aware PDF checks; `CONTENT-06` on M2 citing a source absent from M3-5; ZIP leaf checksums == MD5(file), `index-md5.txt` matches.

---

## 6. Gotchas / non-obvious constraints (read before editing)

1. **`xmllint-wasm` MUST stay in `next.config.ts` `serverExternalPackages`.** Otherwise Turbopack bundles it and the `.wasm` file can't be found at runtime (`ENOENT … xmllint.wasm` → `SCHEMA-99`).
2. **Do not use `libxmljs2`.** The native build fails on Node 24 (C++20 `concept` errors in node headers). The WASM build is the supported path.
3. **This `xmllint-wasm` build only supports `schema` (XSD) and `extension:'relaxng'`.** It has **no** `--valid` / `--dtdvalid`. That's why v3.2.2 uses **RelaxNG**, not DTD, for validation. The DTD is shipped in `util/dtd/` purely so the `DOCTYPE` reference resolves in the package.
4. **Checksum algorithm is version-specific:** MD5 for v3.2.2, SHA-256 for v4.0. The ESLint "weak hash (MD5)" warning is **expected and correct** — MD5 is mandated by the ICH eCTD v3.2.2 spec for file integrity, not security.
5. **`runValidationSuite` is sync; schema + PDF validation are async.** They're layered separately (`runSchemaValidation`, `runPdfTechnicalChecks`) and merged into `store.validationIssues` / `store.pdfChecks`. `runSchemaValidation` strips prior `SCHEMA-*` before re-adding so results stay fresh.
6. **Regional backbone is emitted only for v3.2.2 + `regions.includes("FDA")`.** For v4.0, Module 1 is carried in the RPS submission unit; a minimal wrapper is written instead.
7. **Store `pdfChecks` is in-memory only** (not serialized) — regenerated on validate/ZIP build.
8. **Pre-existing SonarLint advisories** (cognitive complexity, nested ternaries, array-index keys) exist across the repo and are non-blocking; the build does not fail on them.

---

## 7. What is intentionally NOT done (out-of-repo / enterprise scope)

These require licenses, infrastructure, or org processes that can't live in this demo repo. They are the real gate to production use:

- **Agency-certified validation** — integrate a certified engine (Lorenz eValidator, GlobalSubmit/CSC, Extedo) and run generated packages through it in CI.
- **Official schema packages** — replace the authored demo schemas with the agency-issued ICH/FDA/EU schema/DTD sets and validate against those.
- **PDF/A output** — current leaves use pdf-lib standard-14 fonts (not embedded). Needs a real engine (Apryse/PDFTron or Ghostscript) for embedded fonts, XMP metadata, OutputIntent.
- **21 CFR Part 11 / EU Annex 11** — MFA-bound e-signatures, immutable/WORM audit, and CSV/CSA validation package.
- **Platform foundation** — Postgres/Oracle system of record, object store (S3/Blob) with virus scan + checksum, SSO (SAML/OIDC) + RBAC/ABAC.
- **Real integrations** — FDA ESG / EMA eSubmission gateways; Veeva RIM, EDMS, LIMS, QMS.
- **AI trust** — vector/hybrid retrieval over a versioned EDMS; automated groundedness/faithfulness eval gate (RAGAS-style) beyond the single LLM critic; model governance.
- **Live guidance crawlers** — replace the pinned catalog + mock change feed.

---

## 8. Suggested next tasks (prioritized for grok build)

1. **Swap in official schemas** for validation (highest credibility, lowest effort): drop the agency ICH/FDA/EU schema packages into `src/lib/data/`, point `schema-validation.ts` at them, and add a CI step that validates fixture packages.
2. **PDF/A pipeline**: replace/extend `export-document.ts` to embed a Unicode font and emit PDF/A-2b; update `pdf-validation.ts` to assert PDF/A conformance (OutputIntent, XMP, no standard-14).
3. **Persistence**: introduce Postgres + an object store behind the `store` interface (`src/lib/store/memory-store.ts` is the single seam); keep the API surface identical.
4. **Part 11 e-sign + WORM audit**: harden `review`/`audit` services; make the e-sign meaning-bound and the audit append-only.
5. **Groundedness eval gate**: add a measurable faithfulness score to the LangGraph `verify` node and let it feed `content-conformance` (e.g., a new `CONTENT-08`).

**Where to start reading code:** `src/lib/services/validation.ts` (backbone builders) → `schema-validation.ts` (schema layer) → `content-conformance.ts` (drafting gate) → `package-builder.ts` (assembly). The API entry points are `src/app/api/validation/[programId]/route.ts` and `src/app/api/drafts/[sectionId]/*`.

---

## 9. Definition of done for this workstream (met)

- [x] Version-correct checksums + `index-md5.txt`; backbone checksums == real file hashes.
- [x] Real ICH v3.2.2 hierarchy + faithful RPS v4.0 + shipped `util/` reference files.
- [x] Well-formedness + structural validation (fast-xml-parser).
- [x] Grammar/schema validation via libxml2/WASM (RelaxNG v3.2.2, XSD v4.0, RelaxNG FDA regional).
- [x] Proper FDA `us-regional.xml` backbone + bundled regional DTD + schema validation.
- [x] Real PDF technical checks (region-aware).
- [x] Drafting content-conformance engine + submit-review gate + UI panel + acknowledge flow.
- [x] Cross-section M2→M3-5 traceability check.
- [x] `tsc` clean · ESLint clean (new files) · e2e 55/55 · production build compiles.
