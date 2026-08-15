# UI Reference Screenshots

Viewport: **1440×900 @2x** (PNG 2880×1800). Full-page unless noted.  
Companion to [`../CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md`](../CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md).

## For Claude Code (read this first)

1. Open **`03-drafting-workspace.png`** and **`01-portfolio-dashboard.png`** before coding.  
2. Match **chrome + layout + status language**, not the demo molecule names or numbers.  
3. Wire the **host app’s real APIs**; do not invent backend fields to force parity.  
4. Fidelity priority: drafting → portfolio → review → validation → shell → rest.  
5. If a local workflow beats the reference, **keep the workflow** and note it in `UI_UX_REDESIGN_DECISIONS.md`.

Use these as **visual ground truth** when redesigning another eCTD app’s UI.

## Portfolio Dashboard

- **File:** `01-portfolio-dashboard.png`
- **Route:** `/`
- **Look for:** KPI strip, program cards with readiness meters, intelligence rail, status pills

![Portfolio Dashboard](./01-portfolio-dashboard.png)

## Content Plan / TOC

- **File:** `02-content-plan.png`
- **Route:** `/programs/prg-nx-401`
- **Look for:** Program header, module TOC, status badges, lifecycle, deep links to drafting

![Content Plan / TOC](./02-content-plan.png)

## Drafting Workspace (flagship three-pane)

- **File:** `03-drafting-workspace.png`
- **Route:** `/drafting/3.2.P.8?programId=prg-nx-401`
- **Look for:** Source viewer | AI draft with provenance | agent rail + human gate

![Drafting Workspace (flagship three-pane)](./03-drafting-workspace.png)

## Drafting — Clinical Overview (summaries agent)

- **File:** `04-drafting-clinical.png`
- **Route:** `/drafting/2.5?programId=prg-nx-401`
- **Look for:** Abstention/flag pattern for cross-module conflict

![Drafting — Clinical Overview (summaries agent)](./04-drafting-clinical.png)

## Review Queue

- **File:** `05-review-queue.png`
- **Route:** `/review`
- **Look for:** Multi-tier table, KPIs, comments, escalation panel

![Review Queue](./05-review-queue.png)

## Validation & Publishing

- **File:** `06-validation-publishing.png`
- **Route:** `/validation/prg-nx-401`
- **Look for:** Issue list, PDF checks, package preview, remediation actions

![Validation & Publishing](./06-validation-publishing.png)

## Lifecycle Cumulative Preview

- **File:** `07-lifecycle-preview.png`
- **Route:** `/lifecycle/prg-nx-401`
- **Look for:** As-agency-sees states, lifecycle ops, sequence archive

![Lifecycle Cumulative Preview](./07-lifecycle-preview.png)

## Requirement Explorer

- **File:** `08-requirements.png`
- **Route:** `/requirements`
- **Look for:** NL knowledge query + requirement units

![Requirement Explorer](./08-requirements.png)

## Guideline Change Feed

- **File:** `09-guidelines.png`
- **Route:** `/guidelines`
- **Look for:** Authority filters, impact chips, notify owners

![Guideline Change Feed](./09-guidelines.png)

## Audit Log / Evidence

- **File:** `10-audit.png`
- **Route:** `/audit`
- **Look for:** Append-only stream, inspection pack export

![Audit Log / Evidence](./10-audit.png)

## Model Governance & CoU

- **File:** `11-governance.png`
- **Route:** `/governance`
- **Look for:** CoU registry table, generation events, policy cards

![Model Governance & CoU](./11-governance.png)

## Command Palette

- **File:** `12-command-palette.png`
- **Route:** `/ (⌘K open)`
- **Look for:** Keyboard-first jump; dialog overlay on instrument chrome

![Command Palette](./12-command-palette.png)
