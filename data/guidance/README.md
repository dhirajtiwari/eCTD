# Corpus B — regulatory guidance (pinned)

This directory is the **rules corpus** used at Generate time (separate from the product data room).

## Official files already here

US government works (public domain), downloaded from FDA:

| File | Source |
|---|---|
| `fda-portable-document-format-specifications.pdf` | https://www.fda.gov/media/76797/download (v4.1) |
| `fda-ectd-v40-tcg.pdf` | https://www.fda.gov/media/179700/download (TCG v1.5, June 2026) |
| `fda-ectd-v40-validation-criteria.pdf` | https://www.fda.gov/media/179723/download |
| `fda-745a-ectd-specifications-r8.pdf` | https://www.fda.gov/media/135373/download (Rev 8, Sept 2024) |

Working extracts used for retrieval live in `*.md` next to these PDFs. Re-extract after replacing a PDF.

## Drop official ICH packages here (not bundled)

ICH Implementation Guide / M4 / Q1A / E3 PDFs are ICH-copyrighted. Place copies your organization is licensed to use:

```
data/guidance/ich-m4q.md          (or .pdf)
data/guidance/ich-m4e.md
data/guidance/ich-q1a.md
data/guidance/ich-e3.md
data/guidance/ich-ectd-v40-ig.pdf
```

Markdown files need a header:

```
id: gdn-ich-m4e
title: ICH M4E Clinical Overview
authority: ICH
version: "R2"
effectiveDate: 2016-06-15
ctdSections: 2.5, 5.3.5.1
sourceUrl: https://www.ich.org/...
kind: official
```

New or replaced markdown is picked up on the next server boot or `POST /api/system/reset` (Corpus B rows are refreshed from this directory without wiping the rest of the store).

## Official schemas (packaging)

Drop agency schema/DTD files in `data/schemas/` — see `data/schemas/README.md`. Generate still uses Corpus B for *content*; schemas validate the ZIP.
