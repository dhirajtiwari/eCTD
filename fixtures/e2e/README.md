# Realistic e2e fixtures

Multi-page GxP-style documents used by `scripts/e2e-realistic-dossier.mjs`.

| Path | Role |
|---|---|
| `sops/` | Company SOPs (CMC, stability QA, medical writing) |
| `dossier/` | Sequence-specific sources: protocol, stability report, spec, CoA, CSR, tox, cover |
| `manifest.json` | Upload metadata (CTD map, versions, program fields) |

Page breaks use `===PAGE n===` so the data-room ingest builds real page offsets.

These are **synthetic** but structurally realistic. They are not extracted from a real filing.
