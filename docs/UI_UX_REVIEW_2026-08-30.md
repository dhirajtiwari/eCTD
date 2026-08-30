# UI/UX & Workflow Review — Aether eCTD Platform

**Date:** 2026-08-30
**Reviewer:** Engineering (WS2 of [`REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md`](REVIEW_AND_ENHANCEMENT_PLAN_2026-08-30.md))
**Method:** Read-only review of all 13 routes + `AppShell`, `WorkflowStrip`, `CommandPalette`, `NextStepBanner`. Criteria: purpose/persona, loading/empty/error states, WCAG 2.2 AA a11y, density/IA, and end-to-end workflow continuity.
**Priority key:** **P1** = blocks accessibility or causes data-loss/confusion (fix first) · **P2** = notable UX friction · **P3** = polish.

> Scope note: this is a demo/scaffold. Findings target the running UI; none claim production a11y certification.

---

## 1. Executive summary

The app has a **strong information architecture**: a role-aware sidebar, a 1–6 **WorkflowStrip** with `aria-current="step"`, a **⌘K command palette** (`role="dialog"`, `aria-modal`), and forward **NextStepBanner** handoffs. Grounding/provenance UX (chips, source overlay, citation map) is a genuine differentiator.

The **recurring weaknesses are cross-cutting, not per-screen**:
1. **Icon-only buttons without `aria-label`** (~50+ instances).
2. **Status conveyed by color alone** on many badges (WCAG 1.4.1).
3. **Sub-12px text** (`text-[10px]/[11px]`) for meaningful content.
4. **Tables missing `scope="col"`** and form controls missing real `<label>`.
5. **Silent API error handling** on several read screens (Home, Audit, Standards, Governance).
6. **Workflow dead-ends**: Drafting has no "back to data room"; Governance/Audit have no return-to-flow CTA; no breadcrumb.

Because these repeat, the highest-leverage work is a **shared component pass** (Button `aria-label` prop, a `StatusBadge` with icon+text, a base font bump, a `DataTable` with header scope) rather than 13 separate fixes.

---

## 2. Screen-by-screen findings

### 2.1 Home `/` — portfolio dashboard (lead/PM)
- Loading: "Loading portfolio…" spinner. Empty: KPI cards show `—`; program list renders nothing (no "no dossiers yet" message). **Error: silent** — `/api/programs?summary=1` failure leaves a blank dashboard. **[P1]**
- A11y: status pills color-only **[P1]**; `text-[11px]` KPI labels **[P2]**; multi-badge program rows overflow on mobile **[P2]**.
- Fixes: add error state + empty state; add text/icon to status pills; `aria-label` on KPI icons.

### 2.2 Start a dossier `/programs/new` (author/lead)
- Error handling is good (inline red, cleared on change). No success confirmation before redirect **[P2]**.
- A11y: inputs/selects lack associated `<label htmlFor>`; date fields no `aria-describedby` **[P1]**; no `<fieldset>` grouping for Dates/Regions **[P2]**.
- UX: 9-option submission-type + module dropdowns lack guidance **[P3]**.

### 2.3 Dossier plan & data room `/programs/[id]` (coordinator)
- Two sequential `apiGet` calls (program, then documents) — **load in parallel** **[P2]**. Good error separation; `MissingDossier` on failure.
- A11y: new **HA correspondence** table + TOC tables lack `scope="col"` **[P1]**; `text-[10px]` cells **[P2]**; correspondence status color-only **[P1]**.
- UX: upload form discoverability (behind banner) **[P2]**.

### 2.4 Drafting `/drafting/[sectionId]` — 3-pane (medical writer/CMC)
- Best-in-app parallel load (Suspense + `Promise.all`). Conformance gate + acknowledge flow is strong.
- A11y (**highest-complexity screen**): panes lack `role="region"`/`aria-label`; **no focus management** across source→editor→citation panes; many icon buttons unlabeled; source overlay has no visible **Esc** affordance **[P1]**.
- UX: no responsive collapse on tablet (horizontal scroll) **[P2]**; conformance findings don't deep-link to the offending block **[P2]**; **no "back to data room"** link **[P1-workflow]**.

### 2.5 Review & sign `/review` (QC → signatory)
- Empty: table body renders empty with no "queue empty" message **[P2]**. Error via toast.
- A11y: table headers no `scope`; approve/reject/escalate crammed in one cell; **MFA e-sign flow not surfaced as an explicit prompt/modal** **[P1]**; comment textarea no label **[P1]**.
- UX: "Escalated" KPI not clickable to filter **[P2]**; tier hierarchy needs tooltips **[P3]**; signature-meaning options unexplained **[P2]**.

### 2.6 Validate & package `/validation/[id]` (publisher)
- **No explicit loading state** — page appears blank before data **[P1]**. `MissingDossier` on not-found.
- A11y: action buttons (Validate/Assemble/Download/Wire/Gateway) icon-heavy, unlabeled **[P1]**; blocking issues not `role="alert"` **[P2]**.
- UX: 5 actions with **unclear sequence** — number them "1 Validate → 2 Assemble → 3 Download" and demote Wire/Gateway **[P2]**; disabled Gateway export unexplained **[P2]**; download without confirm **[P3]**. (Note: CV-keyword + hyperlink-report surfaces here are good — GAP-01/02.)

### 2.7 Lifecycle `/lifecycle/[id]` (publisher)
- **"Archive as-submitted" is destructive with no confirmation** **[P1]**. Lifecycle-op dropdowns unlabeled **[P2]**; headers no scope **[P2]**; wide table scroll on tablet **[P3]**.

### 2.8 Requirements Q&A `/requirements` (reference)
- Abstain result shows a flagged box (good redundancy). Search input has no `<label>` **[P1]**; citation chips `text-[10px]` and non-interactive despite looking clickable **[P2]**.
- UX: graph-path sidebar could collapse **[P3]**.

### 2.9 Guidance changes `/guidelines` (reg intel)
- Drift badges color-only + terse **[P1]**; authority filter buttons unclear single/multi-select **[P2]**; `text-[11px]` table **[P2]**.
- UX: Crawl/Fetch/Alignment buttons overlap in purpose; combined-metric toast hard to parse **[P2]**.

### 2.10 Audit trail `/audit` (QA/inspection)
- **Silent error handling** **[P2]**; actor-type icons (Bot/User/Cpu) unlabeled **[P1]**; entity-ID input no label, no recent-list **[P2]**; no pagination — risk of large DOM **[P2]**.

### 2.11 AI model controls `/governance` (QA/model owner) — *updated in WS1*
- Now shows FDA 7-step credibility posture, EMA principles, expandable per-CoU 7-step record, credibility-pack download.
- A11y: expander rows are clickable `<tr>` — **not keyboard-focusable**; add `role`/keyboard or a real button **[P1]**; KPI icons unlabeled **[P2]**; pack link opens new tab without `title` **[P3]**; **no error state** **[P2]**.
- UX: generation events capped at 20, no "load more" **[P3]**.

### 2.12 HA standards `/standards` (reference) — *updated in WS3*
- **No loading state / silent error** — renders nothing until data arrives **[P1]**. New **AI directive** column is good.
- A11y: 7-col table `text-[10px]/[11px]`, no scroll hint, external-link icon unlabeled, tone badges color-only **[P2]**.

### 2.13 Company SOPs `/sops` (reg intel/QA)
- Good `Promise.all` load. **Mark-effective has no confirmation** (affects all drafting) **[P1]**; inline revise form cramped **[P2]**; badges color + low-contrast secondary buttons **[P2]**; empty state has no "upload your first" guide **[P2]**.

---

## 3. Cross-cutting a11y patterns

**Good:** WorkflowStrip `aria-current="step"`; CommandPalette `role="dialog"`+`aria-modal`; sidebar `aria-label="Main"`; inline error alert boxes.

**To fix (repeats everywhere):**
| # | Pattern | WCAG | Priority |
|---|---|---|---|
| X1 | Icon-only buttons without `aria-label` | 4.1.2 | **P1** |
| X2 | Status by color only (badges) | 1.4.1 | **P1** |
| X3 | Body/content text < 12px | 1.4.4 (spirit) | **P2** |
| X4 | `<th>` missing `scope="col"` | 1.3.1 | **P1** |
| X5 | Form controls without `<label>` | 1.3.1/4.1.2 | **P1** |
| X6 | Clickable `<div>`/`<tr>` not keyboard-focusable | 2.1.1 | **P1** |
| X7 | Toasts without `role="status"`/`alert` | 4.1.3 | **P2** |
| X8 | Silent API error (no error UI) | robustness | **P2** |

**Recommended shared fixes (one change, many screens):**
- Extend `Button`/icon-button to require/accept `aria-label`.
- Upgrade `StatusBadge` to always render **icon + text**, not color alone, with AA-contrast tokens.
- Bump base content font token from 10/11px to 12px; keep 11px only for de-emphasized metadata with sufficient contrast.
- Add a small `DataTable`/`Th` wrapper that sets `scope="col"`.
- Add a `role="status"` live region for toasts.

---

## 4. End-to-end workflow walkthrough

**Forward path (works):**
`/sops` → (banner) → `/programs/new` → (redirect) → `/programs/[id]` → (banner + quick action) → `/drafting/[sectionId]` → (quick action) → `/review` → (banner) → `/validation/[id]` → (sidebar) → `/lifecycle/[id]`.

**Continuity that works:** active program persists via the sidebar dossier selector + `programId` query param; WorkflowStrip reflects role; NextStepBanner points forward at each hop.

**Dead-ends / broken handoffs:**
| # | Gap | Fix | Priority |
|---|---|---|---|
| W1 | Drafting has no link **back to data room / program** | Add "Back to {code}" + breadcrumb | **P1** |
| W2 | Governance & Audit have **no return-to-flow CTA** | Add "Back to validation/review" ReferenceGuide | **P2** |
| W3 | Reference screens (Requirements/Guidelines/Standards) "return to draft" is **hardcoded to `3.2.P.8`** | Use the active program's next draftable leaf | **P2** |
| W4 | **No breadcrumb** anywhere ("Home › NX-402 › Drafting") | Add breadcrumb in TopBar | **P2** |
| W5 | Validation → re-draft an earlier section requires sidebar detour | Link validation issues back to their leaf's drafting page | **P2** |
| W6 | No "3 of 6 steps complete" progress signal | Add step counter to TopBar | **P3** |

---

## 5. Prioritized fix backlog

**P1 (do first — a11y blockers + data-safety + workflow dead-ends)**
1. `aria-label` on all icon-only buttons (shared Button change). *(X1)*
2. `StatusBadge` → icon + text, AA contrast. *(X2)*
3. `scope="col"` on all table headers; real `<label>` on all form controls. *(X4/X5)*
4. Make clickable rows/expanders keyboard-focusable (governance 7-step, lifecycle ops). *(X6)*
5. Confirmation dialogs for destructive actions: lifecycle **Archive**, SOP **Mark effective**. 
6. Error + empty states on Home, Standards, Validation, Governance, Audit.
7. Drafting: "Back to data room" + breadcrumb (W1); loading state on Validation.
8. Surface the MFA e-sign step as an explicit prompt on Review.

**P2 (UX friction)**
9. Parallelize `/programs/[id]` loads; number the Validation action sequence; clickable "Escalated" filter on Review; toast `role="status"`; collapse reference sidebars; return-to-flow CTAs (W2/W3/W5).

**P3 (polish)**
10. Font-size bump pass; pagination on Audit/Governance lists; tablet-responsive 3-pane drafting; breadcrumb/step counter (W4/W6); tooltips for tiers & signature meanings.

---

## 6. Applied in this pass (low-risk P1)

The following low-risk P1 fixes were applied immediately (see WS2 commit): `scope="col"` on the WS1/WS3/WS4 tables (governance CoU registry, standards catalog, program correspondence), `aria-label`/`title` on the credibility-pack link and standards external links, an **empty/error state** on `/standards` and `/governance`, and keyboard focus support on the governance 7-step expander.

**WS5–6 design-system pass (same day):** shared `Button` `aria-label`, `StatusBadge` icon+text, `Th`/`Field`/`ConfirmDialog`/`ToastBar`/`EmptyState`, breadcrumbs, Light/Dark/System appearance, drafting “Back to data room”, validation 1–2–3 sequence, review e-sign modal, lifecycle archive confirm, SOP mark-effective confirm, Home/Audit error+empty, retrieval allow-list + clocks + human-edit delta.

**End-user visual pass (same day, leftover P2/P3):** mobile nav drawer (sidebar no longer eats the phone screen); drafting Sources/Draft/Citations tabs under `lg`; TopBar auto-height + step counter + compact actions; next-draft href is the active program’s next leaf (not hardcoded `3.2.P.8`); QA review banner goes to Audit; toasts auto-dismiss; audit pagination + recent entity chips; governance “load more”; ZIP download confirm; signature-meaning and tier help; collapsible requirements graph; guideline filter hint.
