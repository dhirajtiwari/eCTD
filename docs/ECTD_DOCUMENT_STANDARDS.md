# eCTD Leaf Document Standards (Export Target)

**Last reviewed:** 2026-08-15 against FDA TCG / Validation Criteria (Oct 2025), EMA EU eCTD v4.0 VC v1.1 (Mar 2026 / applicable Jul 2026), ICH M8 support package (Jul 2026).

Companion to the platform feature spec. Used by the export engine when generating **PDF** (submission leaf candidate) and **DOCX** (authoring intermediate). Live catalog: `/standards` and `GET /api/standards`.

## 1. What agencies actually receive

eCTD is **not** a single Word/PDF dossier file. A submission sequence is a package:

```
{application}/
  {sequence}/          e.g. 0001
    index.xml          ICH backbone (v3.2.2) or submission.xml (v4.0)
    us/                regional Module 1 (FDA)
      us-regional.xml
    m1/ … m5/          content leaves (PDF primary)
```

Each **CTD leaf** (e.g. `3.2.P.8 Stability`) is typically **one PDF file** with a lifecycle operation (`new` / `replace` / `append` / `delete`) relative to prior sequences.

| Format | Role in this platform |
|---|---|
| **PDF** | Primary leaf content for eCTD (FDA Technical Conformance Guide) |
| **DOCX** | Authoring / QC intermediate — convert to PDF before packaging |
| **Package ZIP** | Structural backbone + leaf metadata (Validation screen) |

## 2. PDF technical requirements (FDA-oriented)

Aligned with FDA eCTD Technical Conformance Guide and validation criteria:

| Requirement | Practice |
|---|---|
| PDF version | 1.4–1.7 |
| Page size | US Letter for FDA; A4 often for EMA |
| Fonts | Fully embedded (no external font refs) |
| Security | No password / encryption / restricted printing |
| Searchable text | Required (not scan-only without OCR) |
| Bookmarks | Recommended/required for documents **>5 pages**; hierarchy mirrors document headings / TOC |
| Hyperlinks | Internal TOC + cross-refs; external links to other leaves must resolve in package |
| Dynamic content | No JavaScript, multimedia, 3D, or annotations that hinder archive |
| Path length | Full path ≤ 150 characters; safe file naming (no spaces preferred) |
| Leaf title | Human-readable; ≤ 512 characters |

## 3. CTD content structure (ICH M4)

| Module | Content | Export structure |
|---|---|---|
| **M1** | Regional admin (forms, cover, labeling) | Region-specific templates; not common CTD |
| **M2** | Overviews / summaries (2.3 QOS, 2.5 Clinical Overview…) | Must **not** introduce claims absent from M3–M5 |
| **M3** | Quality / CMC (3.2.S, 3.2.P…) | Specs/stability tables from validated data; narrative grounded |
| **M4** | Nonclinical | Study reports / summaries; SEND where applicable |
| **M5** | Clinical | CSR, ISS/ISE; SDTM/ADaM packages + `define.xml` separate from narrative PDF |

**Leaf document body order (recommended):**

1. Document control block (application, sequence, CTD code, leaf title, lifecycle, version, status)  
2. Hyperlinked table of contents (if multi-heading / >5 pages)  
3. Hierarchical body (H1 = CTD section title; H2/H3 = subsections)  
4. Tables/figures with captions and dataset IDs (programmatic numbers)  
5. Cross-references / list of source citations (traceability appendix for GxP; not a substitute for hyperlinks in package)  
6. Footer: page N of M, file name, confidential marking, “DRAFT” watermark if not final  

## 4. Cross-linking (per-linking) rules

| Link type | Purpose | Implementation |
|---|---|---|
| **Intra-document** | TOC → section; “see Table 1” → table anchor | PDF named destinations / DOCX bookmarks |
| **Inter-leaf** | QOS claim → `3.2.P.5.1` leaf | Relative path hyperlinks in assembled package |
| **Provenance** | Claim → source report page/snippet | Citation appendix + platform overlay (audit); optional footnote markers |
| **Lifecycle** | Replace prior leaf | Sequence operation in backbone, not in body text alone |

Broken hyperlinks are a common FDA validation medium-severity finding — export validates internal bookmark targets where possible.

## 5. File naming (leaf)

Pattern used by the platform (compliant spirit of lowercase module folders):

```
m{module}/{section-no-dots}-{slug}.pdf
# e.g. m3/32p8-stability.pdf
```

DOCX authoring twin:

```
m{module}/{section-no-dots}-{slug}-draft.docx
```

## 6. Human gate

PDF/DOCX marked **FINAL / submission-ready** only when section status is `final` after signatory e-sign. Otherwise header/footer carry:

`DRAFT — NOT FOR SUBMISSION — AI-assisted content pending qualified human approval`

## 7. Platform package ZIP layout

Download via **Validation → Download eCTD ZIP** or:

```
GET /api/export/package/{programId}
GET /api/export/dossier-toc/{programId}
```

```
{APPLICATION}/
  seq{NNNN}/
    index.xml | submission.xml     backbone (v3.2.2 ectd:ectd | v4.0 RPS submissionUnit)
    index-md5.txt                  MD5 of index.xml (v3.2.2 only)
    us/us-regional.xml             regional M1 stub
    util/
      dtd/ich-ectd-3-2.dtd         backbone DTD referenced by index.xml (v3.2.2)
      style/ectd-2-0.xsl           stylesheet referenced by index.xml PI (v3.2.2)
      dossier-toc.pdf              multi-leaf comprehensive TOC + hyperlink matrix
      hyperlinks.json              machine-readable inter-leaf edges + relativeHref
      manifest.json                checksums, readiness, reference-resolution status
      readme.txt / readme-util.txt
    m1/… m5/                       leaf PDFs (content or stub)
    m5/stf-….xml                   study tagging file (demo)
```

Each content PDF gets a final **Cross-references** page listing outgoing/incoming package-relative paths (`../m3/32p8-stability.pdf#anchor`).

**Checksums:** eCTD **v3.2.2** leaf/backbone checksums use **MD5** (with `index-md5.txt`); **v4.0** uses **SHA-256**. Each `checksum` attribute equals the hash of the actual packaged leaf file.

**Backbone by version:** v3.2.2 emits `ectd:ectd` with leaves nested under real ICH module elements (`m1-administrative-information-and-prescribing-information` … `m5-clinical-study-reports`), a resolvable DOCTYPE, and an `xml-stylesheet` PI. v4.0 emits an HL7 **RPS**-style `submissionUnit` (id/code/statusCode, `componentOf/submission/sequenceNumber`, per-leaf `contextOfUse` + `document` with SHA-256 `integrityCheck`).

**Validation:** the suite parses the backbone (`fast-xml-parser`) for real well-formedness and structural checks — root/namespace, module containers, per-leaf required attributes and md5 checksum-type (v3.2.2), and RPS document/integrity structure (v4.0). Findings surface as `XML-WF-*`, `XML-ST-*`, `XML-LEAF-*`, `XML-RPS-*` codes. This is structural validation, **not** an agency-certified validator.

## 8. References (tracked inputs)

- ICH M4 / M4Q / M4E / M4S  
- ICH M2 / M8 eCTD  
- FDA eCTD Technical Conformance Guide (v3.2.2 / v4.0)  
- FDA Specifications for eCTD Validation Criteria  
- EMA EU Module 1 & validation criteria  
- 21 CFR Part 11 (records of generation/approval — audit trail, not the PDF alone)  

These standards revise over time; Module 1 monitoring (M1-02) should version this document as an input.
