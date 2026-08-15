# Claude Code Prompt — UI/UX Redesign for eCTD / Regulatory Dossier Application

**Audience:** Claude Code (Opus 5 or equivalent) on a **separate machine** where an eCTD / regulatory-submission product is already under active development.  
**Primary focus:** **UI/UX redesign only** — align the frontend with the reference design system and interaction patterns below.  
**Stack target on that machine:** **Vite (latest stable)** + modern React/TypeScript frontend. Prefer upgrading to current Vite when safe; do not force a full framework migration.  
**Backend stance:** Treat existing backend, APIs, domain models, and working features as **source of truth**. Do **not** rewrite business logic, agent pipelines, validation engines, or data models unless a UI change **requires** a thin adapter (types, DTO mapping, response shaping). Prefer adapting the UI to the backend.

**Visual ground truth (required):** Use the screenshot pack in `docs/ui-reference-screenshots/` (see **§0-VISUAL** below). Layout and chrome should match these images more than abstract prose. Do **not** clone demo data/content — clone **structure, density, status language, and AI trust patterns**.

---

## 0-VISUAL. Screenshot pack (primary design reference)

**Folder:** `docs/ui-reference-screenshots/`  
**Index:** `docs/ui-reference-screenshots/README.md`  
**Manifest:** `docs/ui-reference-screenshots/MANIFEST.json`  
**Capture:** `node scripts/capture-ui-screenshots.mjs` (reference machine only)

| # | File | Screen | What Claude must match from the image |
|---|---|---|---|
| 01 | `01-portfolio-dashboard.png` | Portfolio | Dark sidebar + paper canvas; KPI bento; program cards; readiness meters + M1–M5 bars; status pills; intel + clocks rail |
| 02 | `02-content-plan.png` | Content plan / TOC | Program header; module-grouped TOC; mono section IDs; status/readiness/lifecycle columns |
| 03 | `03-drafting-workspace.png` | **Flagship drafting** | **Three panes**: source viewer \| AI draft + provenance chips + CC-03 table \| status/agent rail; Generate bar; human gate |
| 04 | `04-drafting-clinical.png` | Drafting (Module 2) | Same shell; abstention/flag surfaces for conflicts |
| 05 | `05-review-queue.png` | Review | KPI strip; dense review table; tier/assignee/actions; comments + escalation cards |
| 06 | `06-validation-publishing.png` | Validation | Status cards; action row; issue list + severity; PDF checks; package tree |
| 07 | `07-lifecycle-preview.png` | Lifecycle | Cumulative TOC; as-agency-sees chips; lifecycle op select; sequence archive |
| 08 | `08-requirements.png` | Requirements | Ask-KB card; cited answers; requirement unit list |
| 09 | `09-guidelines.png` | Change feed | Authority filters; impact chips; program links; crawl action |
| 10 | `10-audit.png` | Audit | Event stream with actor types; model/source metadata; export pack |
| 11 | `11-governance.png` | Governance | CoU table; generation events; policy cards |
| 12 | `12-command-palette.png` | ⌘K palette | Modal search over instrument chrome |

### How to use screenshots (mandatory method)

1. **Before coding a screen**, open the matching PNG and list 5 layout constraints (e.g. “sidebar 240px dark”, “three columns”, “status before title”).  
2. **Implement against those constraints**, wiring the **local** backend/APIs.  
3. **Compare**: structure should be recognizable next to the reference; data will differ.  
4. **Priority order for visual fidelity:**  
   `03 drafting` → `01 portfolio` → `05 review` → `06 validation` → shell (sidebar/topbar) → remaining screens.  
5. If a screenshot conflicts with a working local workflow, **keep the workflow** and adapt the chrome (record in decisions log).

### Transfer pack for the other machine

Copy this entire folder (binaries + README):

```
docs/ui-reference-screenshots/   # all PNGs + README.md + MANIFEST.json
docs/CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md
docs/eCTD-Agentic-AI-Platform-UX-UI-Design.md   # optional depth
```

Zip example:

```bash
cd docs && zip -r aether-ui-reference-pack.zip \
  CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md \
  ui-reference-screenshots \
  eCTD-Agentic-AI-Platform-UX-UI-Design.md
```

---

## 0. Your operating principles (non-negotiable)

You must be **cautious, incremental, and value-driven**. This is a redesign of an existing product with real functionality — not a greenfield demo.

### 0.1 Before any change

1. **Inventory first.** Map:
   - Current routes / screens  
   - Current design system (tokens, components, libraries)  
   - Backend/API surface the UI already consumes  
   - Features that work today (list them)  
2. **Do not delete or disable working features** for aesthetics.  
3. For **every non-trivial change**, write a short **value-vs-risk** note:
   - **Value:** user trust, speed, clarity, accessibility, consistency with domain vocabulary  
   - **Risk:** regression, lost power-user workflow, broken API contract, training cost  
   - **Decision:** adopt / adapt / defer / keep-as-is  
4. Prefer **strangler / layered** redesign: shared shell + tokens + high-traffic screens first; low-traffic screens later.  
5. If the current design already solves a domain need better than the reference, **keep it** and document why.  
6. Never invent fake regulatory claims or “AI magic” that the backend does not support. UI must reflect real capabilities (including loading, empty, error, abstention, blocked validation).  
7. **No drive-by refactors** of unrelated backend code, tests, or infra.  
8. Ask for confirmation only when a change would:
   - Remove a user-visible workflow  
   - Change API contracts  
   - Require a major dependency rewrite beyond Vite/React/UI libs  
   - Conflict with an existing accessibility or branding requirement  

### 0.2 Definition of done for this engagement

- Shared layout shell (nav, top bar, command palette or equivalent) matches reference IA patterns  
- Design tokens + typography + status language consistent across primary screens  
- Primary journeys usable: portfolio → content plan → draft → review → validate/publish → audit/governance  
- AI surfaces show **provenance, confidence, abstention, human gate** where backend supports them  
- Build passes; no intentional feature regressions  
- Short design decision log written (`docs/UI_UX_REDESIGN_DECISIONS.md`)

---

## 1. Product context (what this UI is for)

This is a **GxP-oriented eCTD / regulatory dossier** product (agentic drafting + requirements + multi-tier review + validation/publishing). Users are experts (medical writers, CMC authors, publishers, RA leads, QA, regulatory intelligence) — not consumer SaaS users.

### Personas (design for their moments that matter)

| Persona | Primary job | UI moment that matters |
|---|---|---|
| **Priya** — Medical writer | Modules 2/5 narrative | Trust every claim is still backed by current sources |
| **Daniel** — CMC author | Module 3 quality | Every number comes from data, not model guessing |
| **Mei** — Publishing | Validation & package | Catch technical rejection causes before gateway |
| **Sarah** — RA lead | Portfolio readiness | See blockers without status meetings |
| **Arjun** — QA/compliance | Audit & e-sign | Reconstruct AI vs human vs approval chain fast |
| **Elena** — Reg intel | Guidance change feed | Impact on live programs in minutes |

### Domain vocabulary (use these words — not generic SaaS)

leaf, sequence, lifecycle (new/replace/append/delete), CTD section (e.g. `3.2.P.8`), readiness (checklist-derived, **not** predictive), provenance, abstention, critic/verification, e-sign, CoU (Context of Use), backbone (`index.xml` / RPS), STF, CV keyword, inspection pack, Module 1–5.

---

## 2. Reference design system (“Aether eCTD” / precision instrument)

Implement this as the **target visual and interaction language**. Map to the existing app’s component library rather than inventing a parallel system unless necessary.

### 2.1 Design principles (non-negotiables)

1. **Provenance is never optional chrome.** AI text has visible path back to source (chips, side-by-side source viewer).  
2. **Status before content.** Drafting / flagged / in review / approved / final / published visible before reading body text.  
3. **Never silently resolve ambiguity.** Abstentions, conflicts, low confidence are **flags**, not fluent prose.  
4. **Progressive disclosure, not dumbing-down.** Expert density is OK; organize it.  
5. **One verb, one meaning.** Draft · Flag · Verify · Approve · E-sign · Validate · Assemble · Publish.  
6. **Design for the audit.** Screens should make reconstruction of evidence natural.  
7. **Domain vocabulary first.**  

### 2.2 Aesthetic direction

**“Precision instrument” for regulated work — modern 2026 SaaS craft, not glassmorphism playground.**

- Calm paper canvas, dark ink chrome for navigation  
- Soft instrument grid on main content areas  
- Status color system: verified teal · pending amber · flagged clay · accent blue  
- Clear hierarchy: display titles, UI body Inter-like, mono for CTD IDs / codes / checksums  
- Sparse motion: pulse only for live agents; respect `prefers-reduced-motion`  
- Density suitable for 13–27" professional monitors; tables must remain scannable  

### 2.3 Color tokens (CSS variables — port exactly or map 1:1)

```css
:root {
  --ink: #0c1526;
  --ink-elevated: #12213b;
  --paper: #eef1f6;
  --paper-deep: #e4e9f0;
  --surface: #ffffff;
  --surface-2: #f7f8fb;
  --verified: #1f8a7a;
  --verified-soft: #d8f0eb;
  --pending: #c9862a;
  --pending-soft: #fef3e2;
  --flagged: #c04538;
  --flagged-soft: #fdecea;
  --slate: #5b6b84;
  --slate-soft: #8b97ab;
  --line: #d8dee8;
  --line-strong: #c2cbd8;
  --accent: #3d6bf3;
  --accent-soft: #e8eeff;
  --violet: #6b5ce7;
  --radius: 12px;
  --radius-sm: 8px;
  --radius-xs: 6px;
}
```

### 2.4 Typography

- **Display / titles:** Space Grotesk (or closest already licensed alternative) — tight tracking  
- **UI body:** Inter  
- **Mono (CTD, codes, XML, checksums):** IBM Plex Mono  
- If fonts cannot be added for license reasons, document mapping to existing stack  

### 2.5 Signature components (must exist or be adapted)

| Component | Behavior |
|---|---|
| **AppShell** | Dark left sidebar (~240px) + sticky top bar + scrollable paper canvas |
| **Sidebar** | Grouped nav: Portfolio · Guidelines · Programs · Governance; optional **Act as role** switcher |
| **TopBar** | Title + subtitle; optional live “N agents active”; ⌘K search; Ask knowledge; notifications |
| **Command palette** | ⌘K / Ctrl+K; keyboard up/down/enter; jump to screens and key actions |
| **StatusBadge** | Section status chips with consistent colors/verbs |
| **ConfidenceBadge** | high / medium / low / **abstain** |
| **ProvenanceChip** | Source id + optional page/paragraph/dataset; click focuses source viewer |
| **ReadinessMeter** | Checklist-derived % + optional M1–M5 module bars; label that it is **not predictive** |
| **SeverityBadge** | validation error / warning / info |
| **Card** | White surface, light border, soft shadow; optional header title/subtitle |
| **Button** | primary (ink) · secondary · ghost · danger · verified (teal) |

### 2.6 Layout patterns by screen type

#### Portfolio dashboard
- KPI strip (bento 4-up): active programs, blocked/at risk, gaps, overdue commitments  
- Program cards: code, status pill, eCTD version, sequence, blockers, readiness meter, module bars  
- Right rail: regulatory intelligence + commitment clocks  
- All readiness copy: **“checklist-derived — not predictive”**

#### Content plan / TOC
- Program header + blockers + readiness  
- TOC by Module 1–5: section mono id, title, status, readiness, owner, lifecycle, due  
- Deep links into drafting with `programId` preserved  

#### Drafting workspace (flagship three-pane)
```
| Source viewer (allow-listed docs) | Draft canvas + agent actions | Status & agent rail |
```
- Left: source tabs by id, excerpt, highlight on provenance click  
- Center: blocks (heading / narrative / table / flag); AI narratives left-border teal; **Edit** + **Save**; Generate / Critic / Submit review  
- Tables labeled **Programmatic · CC-03** (not free-text AI)  
- Flags: abstention panels (amber/clay), never hide  
- Bottom: conversational instruction box to specialist agent  
- Right: section state, claims list, agent activity stream, **human gate** card  

#### Review queue
- KPI counts (pending, in progress, escalated, AI-origin)  
- Table of reviews: program, section, tier, assignee, status, confidence, due, actions  
- Approve advances multi-tier chain; **signatory uses e-sign with meaning + MFA confirmation**  
- Comments panel + escalation queue  

#### Validation & publishing
- Status cards: validation blocked/clear, backbone version, sequence, gateway  
- Actions: Run validation · Assign CV keywords · Assemble · Export package · Prepare ESG (disabled if blocked)  
- Issue list with severity + **Remediate** + leaf deep-link  
- PDF checks list; hyperlink graph with Repair  
- Package tree preview + backbone XML preview  

#### Lifecycle / cumulative preview
- Sequence KPIs  
- TOC with lifecycle op editor and **as agency sees** state  
- Sequence archive list  

#### Requirements / knowledge
- NL “Ask knowledge base” with **citations required**  
- Requirement units list (obligation, CTD section, source)  

#### Guidelines change feed
- Authority filters, impact chips, affected sections/programs, crawl + notify  

#### Audit / evidence
- Append-only event stream (human/agent/system)  
- Export inspection pack by entity  

#### Model governance
- CoU registry table (model, version, risk, CoU text, regression suite, status)  
- Structured generation events list  
- Policy cards (always human-authored vs agent-drafted+approve)  

---

## 3. Modern AI-product UX principles (apply on top of domain UI)

These are **current best practice for AI-powered professional tools** — use them only where the backend supports the behavior:

1. **Show the chain of work** — orchestrator → retrieval → specialist → critic → human (activity rail / timeline).  
2. **Grounding over fluency** — provenance chips; empty/abstain states preferred over invented content.  
3. **Human-in-the-loop is first-class** — never bury “Submit for review” / e-sign; finalization gates visible.  
4. **Streaming & progress** — if backend streams, show progressive UI; if not, honest busy states (no fake token streams).  
5. **Confidence as UI**, not only text — badges, border treatments, flag blocks.  
6. **Editable AI output** — “AI-assisted · editable”; save human delta; don’t lock prose.  
7. **Command palette + keyboard** for expert power users.  
8. **Role-aware chrome** optional (act-as reviewer/publisher) without hard-coding permissions the backend doesn’t enforce.  
9. **Accessibility baseline:** focus rings, dialog semantics for palette, labels on icon buttons, don’t rely on hover-only critical info, color + text for status.  
10. **Performance:** virtualize huge tables only if needed; avoid layout thrash; keep shell stable across routes.

---

## 4. Vite / frontend engineering constraints (that machine)

### 4.1 Stack preference

- **Vite latest stable** for the SPA tooling  
- React + TypeScript (keep existing major React version unless upgrade is clearly safe)  
- Prefer existing CSS approach if mature (CSS modules / Tailwind / styled). If adopting Tailwind v4-style tokens, migrate tokens deliberately — don’t mix three systems.  
- Icons: Lucide or existing icon set (don’t introduce a second icon library without reason)  
- Router: keep existing (React Router / etc.)  

### 4.2 What not to do

- Do **not** migrate the whole monorepo to Next.js just because the reference app is Next.js  
- Do **not** replace working auth, RIM connectors, or eCTD engines  
- Do **not** invent mock data that overrides real API responses in production builds  
- Do **not** restyle third-party vendor portals embedded as iframes unless required  

### 4.3 Adaptation rules (reference → target)

| Reference (this design) | On the Vite app |
|---|---|
| Next.js App Router pages | Vite routes / React Router pages |
| `/api/*` Next route handlers | Existing backend base URL + client SDK |
| In-memory demo store | Real services — map UI states to real DTOs |
| Deterministic template agents | Whatever agent stack exists — surface its real statuses |
| Demo MFA checkbox | Real MFA if present; else progressive enhancement with clear “demo/policy” labeling only if product allows |

---

## 5. Execution plan Claude Code must follow

### Phase A — Discovery (read-only)

Produce `docs/UI_UX_DISCOVERY.md` with:

1. Screen inventory (route → purpose → components → APIs)  
2. Feature inventory (what works end-to-end today)  
3. Gap map vs reference screens (present / partial / missing / superior-as-is)  
4. Value-vs-risk table for top 10 proposed visual/interaction changes  
5. Explicit **KEEP** list (features/workflows that must not regress)

**Stop and get human approval** only if discovery finds major IA conflicts (e.g. product is publishing-only and has no drafting). Otherwise proceed.

### Phase B — Foundation (low risk, high leverage)

1. Introduce design tokens (CSS variables) mapped to existing theme  
2. AppShell: sidebar + top bar + canvas  
3. Core primitives: Button, Card, StatusBadge, ConfidenceBadge, ProvenanceChip, ReadinessMeter  
4. Command palette if not present (⌘K)  
5. Global typography + status color usage guide  

### Phase C — High-traffic screens (one PR-sized chunk at a time)

Order by user value:

1. Portfolio / home  
2. Drafting workspace (if product has AI drafting)  
3. Review / approval  
4. Validation / publishing  
5. Requirements / guidelines  
6. Audit / governance  
7. Lifecycle / archive if present  

For each screen:

- Wire existing APIs only  
- Preserve all actions that currently work  
- Add empty/loading/error states  
- Document any deferred reference feature  

### Phase D — AI trust surfaces

Where backend provides data:

- Provenance chips + source side panel  
- Confidence + abstention flags  
- Agent activity rail  
- Human gate messaging  
- Generation/audit evidence views  

If backend lacks fields, **do not fake them** — show “not available from server” or omit.

### Phase E — Hardening

- Keyboard paths, focus, a11y pass on shell + drafting + review  
- Visual regression smoke (screenshots or storybook if present)  
- Build + lint + existing unit/e2e tests  
- Write `docs/UI_UX_REDESIGN_DECISIONS.md` (adopt / adapt / defer / keep)

---

## 6. Caution checklist (run before each PR-sized commit)

- [ ] Does this remove a button or workflow that existed yesterday? If yes, stop.  
- [ ] Does this change request/response shapes? If yes, adapter only or stop.  
- [ ] Are status verbs still consistent with backend enums?  
- [ ] Are CTD IDs still mono and copyable?  
- [ ] Do validation errors still deep-link to the right leaf/section?  
- [ ] Is AI content still editable where it was before?  
- [ ] Is finalization still gated if backend enforces a gate?  
- [ ] Have I avoided decorative motion that distracts from GxP tasks?  
- [ ] Have I left a short note in the decisions log for non-obvious choices?  

---

## 7. Example value-vs-risk reasoning (use this style)

**Change:** Replace free-floating page headers with AppShell + dark sidebar.  
**Value:** Cross-app orientation for multi-persona users; matches expert tool expectations; frees vertical space for dense tables.  
**Risk:** Users trained on old nav; deep-links must still work.  
**Decision:** Adopt; keep all routes; add redirects if paths change.

**Change:** Add fake streaming tokens for drafting.  
**Value:** Feels “AI modern.”  
**Risk:** Misleading if backend is batch; harms GxP trust.  
**Decision:** Defer / reject unless backend streams.

**Change:** Hide abstention flags behind a tooltip to clean UI.  
**Value:** Cleaner look.  
**Risk:** Violates “never silently resolve ambiguity”; inspection failure mode.  
**Decision:** Reject. Keep flags first-class.

---

## 8. Information architecture target (adapt names to existing product)

```
Portfolio Dashboard
Guidelines & Requirements
  ├── Change Feed
  ├── Requirement Explorer / KB ask
  └── (Source library if exists)
Programs
  ├── Content Plan / TOC
  ├── Drafting Workspace
  ├── Review Queue
  ├── Validation & Publishing
  ├── Lifecycle / Cumulative Preview
  └── Archive / Commitments (if exists)
Governance
  ├── Audit / Inspection pack
  └── Model / CoU Governance
```

If the Vite product uses different IA (e.g. “Submissions” vs “Programs”), **map concepts** rather than renaming the customer’s domain model in the database. UI labels may be improved, but API resources should stay stable.

---

## 9. Deliverables Claude Code must produce

1. Updated frontend matching phases B–E  
2. `docs/UI_UX_DISCOVERY.md`  
3. `docs/UI_UX_REDESIGN_DECISIONS.md`  
4. Brief README section: fonts, tokens, how to run UI  
5. List of **intentionally deferred** reference features (with reasons)

---

## 10. Explicit non-goals

- Building a new eCTD XML engine  
- Replacing identity provider / real Part 11 controls with mocks  
- Marketing landing pages  
- Dark-mode-for-everything unless the existing product already commits to it (optional drafting marathon theme is secondary)  
- Pixel-perfect clone of any third-party RIM vendor  

---

## 11. Prompt starter (paste into Claude Code)

Copy everything below the line into Claude Code as the task prompt, after opening the Vite app repo:

---

You are redesigning the **UI/UX** of an existing **eCTD / regulatory dossier** application on this machine.

### Context
- This codebase already has substantial **backend and feature** work. Preserve functionality.  
- Reference materials in-repo (or provided by human):  
  - `docs/CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md` (full process + tokens)  
  - `docs/ui-reference-screenshots/` (**12 PNGs — primary visual ground truth**)  
  - `docs/ui-reference-screenshots/README.md` (per-screen “look for” notes)  
- Stack here is **Vite + React + TypeScript** (use **latest stable Vite** if an upgrade is low-risk; do not migrate to Next.js).  
- Your focus is **UI/UX, design system, layout, and AI trust surfaces** — not rewriting domain services.

### Mandatory process
1. **Open the screenshots first.** Skim all PNGs in `docs/ui-reference-screenshots/`; prioritize `03-drafting-workspace.png` and `01-portfolio-dashboard.png`.  
2. **Discovery** (read-only): inventory screens, features, APIs, design system. Write `docs/UI_UX_DISCOVERY.md` with a gap map vs each screenshot.  
3. For each proposed change, apply **value vs risk** reasoning; **keep superior existing UX** when warranted.  
4. Implement **incrementally**: tokens + AppShell + primitives → high-traffic screens (match screenshot structure) → AI trust surfaces → a11y/hardening.  
5. **Do not** remove working workflows, invent backend capabilities, or break API contracts.  
6. Prefer adapters over backend rewrites.  
7. After work: `docs/UI_UX_REDESIGN_DECISIONS.md` with adopt/adapt/defer/keep.  

### Design north star
“Precision instrument” for GxP experts: provenance chips, status-before-content, checklist readiness (not predictive), abstention flags, multi-tier review/e-sign clarity, validation issue remediation UX, dark nav + paper canvas, Space Grotesk / Inter / IBM Plex Mono (or mapped equivalents), accent `#3d6bf3`, verified `#1f8a7a`, pending `#c9862a`, flagged `#c04538`.  
**When prose and screenshots disagree, prefer the screenshots for layout.**

### Success criteria
- Primary user journeys still work with the existing backend  
- A reviewer can place reference PNGs side-by-side with the new UI and recognize the same shell, density, and status language  
- Expert density preserved; trust surfaces improved  
- Build green; caution checklist satisfied  

Start with discovery + screenshot review. Do not bulk-rewrite the entire app in one step.

---

## 12. Attach reference artifacts from this machine (required pack)

**Minimum pack (copy these):**

| Path | Why |
|---|---|
| `docs/CLAUDE-CODE-UI-UX-REDESIGN-PROMPT.md` | Full process, caution rules, tokens |
| `docs/ui-reference-screenshots/*.png` | **Visual ground truth (required)** |
| `docs/ui-reference-screenshots/README.md` | Per-screen annotations |
| `docs/ui-reference-screenshots/MANIFEST.json` | Machine-readable index |

**Optional depth:**

| Path | Why |
|---|---|
| `docs/eCTD-Agentic-AI-Platform-UX-UI-Design.md` | Personas & journeys |
| `src/app/globals.css` | Exact CSS variables |
| `src/components/ui/*` | Component implementation reference |
| `src/components/layout/*` | Shell / palette / sidebar |

Without the PNGs, Claude will under-fit the layout. Always include the screenshot folder.

---

## 13. Completion note for the human operator

On the **Vite machine**, after Claude Code finishes:

1. Run the app and walk: portfolio → draft → review → validate → audit  
2. Confirm no regression on backend-powered features  
3. Review `UI_UX_REDESIGN_DECISIONS.md` for deferred items  
4. Only then consider Phase 2 visual polish (empty illustrations, denser table virtualization, etc.)

**Remember:** The reference app is a high-fidelity product UI scaffold for regulated workflows. The Vite app may already be **functionally deeper**. Claude Code must **reskin and reorganize**, not discard hard-won backend capability.
