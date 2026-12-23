# Consolidated EGM Review Report — PowerMap V0.4 CLAUDE.md

**Target:** `C:\Users\I768906\Desktop\Claude Workspace\Projects\Powermap App\CLAUDE.md`
**Stages run:** 5 (Initial Zoom Out) → 6 (Comprehension) → 7 (Critic) → 8 (Intermediate Zoom Out) → 9 (Implementation Readiness)
**Mode:** Uninterrupted Consolidated

---

## Executive Summary

| Severity | Unique findings |
|----------|----------------|
| 🔴 Blocker | 8 |
| 🟡 Major | 35 |
| 🟢 Nit | 22 |
| **Total** | **65** |

**Theme breakdown of Blockers:**
- Silent data loss (notes field) — every stage converged on this
- Schema must change before any data accumulates (ownerId, Prisma provider)
- Two API contracts entirely unspecified (PATCH /attribute body, .attr-btn__label CSS target)
- Phase 2 is an unplanned architectural rewrite, not a deployment step
- MVP checklist is an unreliable status surface — two [x] items are functionally broken
- A non-word in a mandatory QA procedure corrupts Claude's operational instructions

---

## 🔴 Blockers

---

### B-1 — `notes` Field: Data-Loss Bug Marked as Done

**Stages:** 5, 6, 7, 8, 9 (all converged)
**Scope:** Line 323 (PersonDialog), line 453 (MVP checklist `[x]`), lines 141–163 (Prisma schema — no `notes` column), line 470 (Phase 2 backlog — pending)

The PersonDialog lists `notes campo de texto` as a live input. The MVP checklist marks it complete. The Prisma `Person` model has no `notes` field. Phase 2 lists adding the column as pending. All four sources contradict each other. Prisma strips unknown fields silently at the ORM layer — no runtime error is thrown. Any value a user types into notes is discarded on save.

**Fix:** Either add `notes String?` to `schema.prisma` and remove it from the Phase 2 backlog, or remove `notes` from the PersonDialog description and mark it as a stub UI with an inline note: `(campo renderizado sem schema — dados descartados silenciosamente — ver Fase 2)`.

---

### B-2 — `PowerMap` Has No `ownerId` — XSUAA Requires a Destructive Migration

**Stages:** 7, 8
**Scope:** Lines 130–138 (PowerMap model), lines 463–471 (Phase 2 — XSUAA listed as login step)

Every map is globally visible and writable by every user. Phase 2 treats XSUAA as a configuration change. It is not: adding a `userId`/`ownerId` field to a table that already contains rows requires a destructive migration with no safe NOT NULL default. Every row inserted before the migration makes the problem harder. The schema must change before any data accumulates, not after.

**Fix:** Add `ownerId String?` to the `PowerMap` model immediately. Define the auth-token-to-ownerId mapping. Mark the column nullable now (safe migration), with a Phase 2 task to make it required after XSUAA is configured.

---

### B-3 — "Hosear" Is Not a Portuguese Word

**Stages:** 7, 9
**Scope:** Line 37 (QA Iterativo, step 2: "**Hosear o app localmente**")

"Hosear" is a false-cognate calque from English "host." This line is a mandatory operational procedure read by Claude before every implementation. The undefined verb corrupts the instruction.

**Fix:** Replace with `Hospedar o app localmente` or `Subir e rodar o app localmente`.

---

### B-4 — Phase 2 Is an Unrecognized Architectural Rewrite

**Stage:** 8 (cross-stage synthesis)
**Scope:** Lines 463–471 (Fase 2), lines 406–429 (BTP config), lines 130–138 (PowerMap model), line 153 (photoUrl), line 94 (html2canvas CDN), lines 84, 467 (Express vs HTML5 App Repo)

When read individually across stages, Phase 2 items look like discrete enhancements. Assembled together at Stage 8 altitude, Phase 2 contains six independent breaking changes that must be sequenced:

1. Schema migration to add `ownerId` (no safe default for existing rows)
2. Schema migration to add `notes` column (live UI field discarding data today)
3. Prisma provider switch from `sqlite` to `postgresql` (invalidates all existing migrations)
4. Base64 `photoUrl` rewrite to file/URL storage
5. Bundle `html2canvas` locally to satisfy BTP CSP
6. Unresolved architectural fork: Express-serves-all vs. BTP HTML5 Application Repository (mutually exclusive — different routing descriptor, CORS config, CF manifest structure)

No dependency graph exists between these items. No prior stage assembled them.

**Fix:** Rewrite the Phase 2 section as an explicit scope document with a dependency graph: ownerId and notes migrations must precede any data accumulation; architectural fork decision must precede any BTP work; html2canvas bundling must precede BTP deploy.

---

### B-5 — MVP Checklist Is an Unreliable Status Surface

**Stage:** 8 (cross-stage synthesis)
**Scope:** Line 452 (PersonDialog with notes — `[x]`), line 459 (Export PNG — `[x]`), lines 141–163 (Prisma schema — no notes), line 469 (Phase 2 — "verificar CSP do BTP")

Two `[x]`-marked items in the MVP checklist are functionally broken:

1. PersonDialog with notes is marked done. The schema confirms data is silently discarded. (B-1 above.)
2. Export PNG is marked done. BTP HTML5 App Repo enforces CSP that blocks external `script-src` by default. html2canvas loads from an unpinned CDN with no SRI hash. The feature will silently fail in production.

Because CLAUDE.md instructs Claude to read this file before every implementation, an AI agent will treat both items as implemented and correct, and will not investigate further.

**Fix:** Introduce a `[~]` state for "rendered in UI but broken." Add parenthetical notes: `(campo sem schema — dados descartados, ver B-1)` and `(funciona em dev local; CSP bloqueará em BTP — ver B-4)`.

---

### B-6 — Prisma Provider Hardcoded sqlite; No Path to PostgreSQL in Production

**Stage:** 9
**Scope:** Line 125 (`provider = "sqlite"`), lines 406–429 (BTP configuration section)

Prisma does not support switching providers at runtime via environment variable — only the connection URL varies. The `manifest.yml` deploy command (`node backend/src/index.js`) never changes the schema file. `prisma migrate deploy` against PostgreSQL will fail because migrations were generated for SQLite. The BTP configuration section documents VCAP_SERVICES credentials and a CF manifest but provides no migration path.

**Fix:** Document one concrete path: fresh PostgreSQL schema via `prisma db push --schema=schema.postgresql.prisma` (maintain a second schema file) or schema substitution in the CF build process. Acknowledge that SQLite dev data is not portable.

---

### B-7 — `PATCH /api/people/:id/attribute` Request Body Format Unspecified

**Stages:** 6, 9
**Scope:** Line 186 (API Routes table — one-sentence description), lines 278–281 (OrgChart Chips — `attributeChange` event fires `{ personId, attribute, value }`)

The two most common conventions (`{ attribute: "status", value: "mentor" }` vs `{ status: "mentor" }`) have different route handler and validation logic. The OrgChart `attributeChange` event implies the first format but this is never stated as the canonical API contract.

**Fix:** Add request body spec to the PATCH /attribute row: `{ attribute: "status"|"profileType"|"contactQuality"|"contactQuality2", value: string }`. Document HTTP 400 on invalid attribute name or value outside the allowed enum set.

---

### B-8 — `.attr-btn__label` CSS Selector Targets an Element That Does Not Exist

**Stage:** 9
**Scope:** Line 221 (`.attr-btn__label { display: none }` — symbol-only chips), lines 338–354 (PersonCard HTML — only `<span class="attr-btn__symbol">` present)

Line 221 says chips achieve symbol-only display via CSS hiding `.attr-btn__label`. The PersonCard HTML shows only `<span class="attr-btn__symbol">` inside each button — no `.attr-btn__label` element is documented. An AI agent implementing the chip will add the CSS rule, which silently matches nothing, and the label behavior will be undefined.

**Fix:** Either add an `.attr-btn__label` element to the PersonCard HTML spec so the selector has a target, or remove the CSS reference and clarify that symbol-only display is achieved structurally (no label element is rendered at all).

---

## 🟡 Majors

Organized by theme. Findings confirmed by multiple stages are noted.

---

### Data Model & Schema

**M-01 — Dead x/y Columns and PATCH /position — Zombie Dead Code** *(S5, S7, S9)*
Lines 158–159 (`x Float / y Float` — "ignorada pelo frontend MVP"), line 187 (PATCH /position). `_posOverride` (the feature that would consume these) was explicitly removed in V0.4. The endpoint and columns appear in official tables without any deprecation marker, sending a false signal of functionality.
> Either deprecate formally (remove from API table, add to Removed section), or add inline notes marking them "reserved for future layout persistence."

**M-02 — sortOrder Field: Undocumented, No Consumer, No Management Mechanism** *(S5, S7, S9)*
Line 160 (`sortOrder Int @default(0)`). No API endpoint sets it, no layout algorithm reads it. Line 177 says GET /maps/:id returns "pessoas ordenadas" without naming the ordering field.
> Document whether sortOrder drives sibling ordering in `_buildForest`. If not, remove it. If yes, document the PATCH endpoint that sets it.

**M-03 — Dead Schema Column Accumulation Is an Undeclared Governance Pattern** *(S8)*
x, y, sortOrder, notes (inverse: UI field with no column), all lack deprecation timelines or Phase 2 owners. Stage 8 elevated this from isolated findings to a systemic pattern: each version adds columns that become orphaned with no removal policy.
> Add a schema governance rule to Convenções: columns with no frontend consumer must be either tagged as reserved with a named Phase 2 owner or removed. Columns tagged "ignored" for more than one version are candidates for removal.

**M-04 — String Enum Validation: Rules Referenced But Not Specified** *(S5, S9)*
Line 166 says "validação feita nas rotas Express" but the validation contract is never described. What HTTP status is returned on invalid input? Does `PATCH contactQuality2=null` hide the chip or throw an error? Are values case-sensitive?
> Add a validation contract: valid values per field, HTTP 400 on invalid, explicit confirmation that `contactQuality2=null` is accepted (hides chip).

**M-05 — contactQuality2 Has No Defined Business Semantic** *(S5, S7)*
Lines 157, 278–279. The field is a nullable chip with the same enum values as `contactQuality`, no label, no rationale, no documentation of when a user would set one vs. the other. `contactQuality2` is a suffix-increment anti-pattern.
> Add a one-line semantic: e.g., "contactQuality = current state; contactQuality2 = target/desired state." Or remove the field if no valid distinction exists.

---

### API & Backend

**M-06 — POST/PUT Request Body Schemas Missing for All Write Endpoints** *(S9)*
Six write endpoints (`POST /api/maps`, `PUT /api/maps/:id`, `POST /api/maps/:mapId/people`, `PUT /api/people/:id`, `PATCH /api/people/:id/position`) have no documented body schema, no required/optional field distinctions, no field name casing.
> Add a request body table to each write endpoint row.

**M-07 — SQLite/PostgreSQL Cross-Engine Behavioral Divergence Not Mitigated** *(S5)*
Line 54 (stack table), line 166 (String fields validated in routes). SQLite and PostgreSQL differ in typing, collation, NULL handling, and index behavior. Validation confirmed in dev is not guaranteed in prod.
> Run a PostgreSQL container in QA, or add zod validation in Express route handlers mirroring the frontend enum arrays.

**M-08 — No Authentication on API — Commercially Sensitive Data Exposed** *(S5)*
All `/api/maps` and `/api/people` routes are unauthenticated. The app stores named contacts, relationship classifications, and LinkedIn URLs. BTP deploy is a planned Phase 2 step.
> Add a minimal static Bearer token middleware (`API_KEY` env variable) as a guard rail before any deploy, explicitly documented as a temporary shim pending XSUAA.

**M-09 — Sidebar Save Mechanism Completely Undocumented** *(S9)*
Lines 313–317. The sidebar is the primary edit path for existing contacts, but no save trigger is documented (save button? auto-save? debounce?), no API endpoint is named, and no error surfacing pattern is described.
> Add a subsection to Map.controller.js: which endpoint is called (likely PUT /people/:id), when saves fire, and how errors are surfaced.

**M-10 — API Response Format Duplicated Verbatim in Two Sections** *(S7, S9)*
`{ data: T }` / `{ error: string }` appears identically at line 190 (API Routes) and line 439 (Convenções).
> Remove one instance and add a cross-reference to the other.

---

### Frontend Architecture

**M-11 — Frontend State Model Lifecycle Undocumented** *(S8)*
Lines 436–438 (JSONModel names), lines 301–332 (Map.controller.js). When a chip is clicked, attributeChange fires and PATCH is called. Is mapModel refreshed from the API? Updated in-place? Left stale? Same question for sidebar saves, node additions, and deletions. An AI agent implementing new features has no authoritative basis for state update decisions.
> Add a Model Lifecycle subsection: which operations refresh from API vs update in-place, how sidebar stays in sync with chip state, optimistic vs pessimistic update strategy.

**M-12 — Frontend Error Handling Strategy Undocumented** *(S8)*
Lines 436–441. The document specifies `{ error: string }` on failure and a `toast()` helper, but never documents when to toast vs revert vs escalate, whether optimistic UI updates roll back on failure, or whether there is a global fetch error handler.
> Add an Error Handling subsection to Convenções: 3–4 sentences covering the standard cases.

**M-13 — API_BASE Port Detection Is Fragile and Environment-Specific** *(S5, S7)*
Line 401: `window.location.port === "8080"`. Fails if the dev port changes, a staging environment uses port 8080, or a reverse proxy is added.
> Replace with UI5 Tooling build-time variable or a `/config.json` endpoint served by Express.

**M-14 — Search Produces Undefined Behavior for Partial Hierarchy Matches** *(S5, S7, S8)*
Lines 326–327. Passing filtered people to `setPeople()` causes `_buildForest` to rebuild from the subset: orphaned children become new roots; matched parents are rendered as leaves with no children. Stage 8 confirmed the FLIP animation compounds this: FLIP has no prior-position data for newly orphaned roots, producing incorrect card coordinate animations.
> Either match-and-highlight (full tree, matched cards visually highlighted) or match-and-ancestors (include all ancestors of matched nodes). The current behavior is neither. The FLIP code path must not run on filter operations.

**M-15 — Deployment Architecture Fork Unresolved** *(S7, S8)*
Line 84 (Express serves dist/ + API), line 467 (Phase 2: HTML5 App Repo). These are mutually exclusive architectures: Express-serves-all vs. HTML5 App Repo + separate API microservice. No decision is documented; no design criteria are stated.
> Add a decision record: commit to one architecture. Remove the other. If HTML5 App Repo, document the xs-app.json router, CORS config, split manifest, and routing strategy needed.

**M-16 — Base64 Photo Storage Creates Unbounded API Payloads** *(S5, S7)*
Line 153 (`photoUrl` accepts base64). 30 contacts with uploaded photos → ~8 MB per `GET /api/maps/:id` response. Phase 2 defers fixing this as a cosmetic migration concern.
> Add a client-side size guard (reject uploads over 100 KB base64) for V0.4. Store uploads as static files under `backend/uploads/` referenced by URL — matches the future BTP Object Store pattern and avoids a data model rewrite.

**M-17 — html2canvas CDN: No Version Pin, No SRI, BTP CSP Conflict** *(S5, S7, S9)*
Line 94 (CDN load in index.html), line 459 (MVP checklist `[x]`), line 469 (Phase 2 "verificar CSP"). Export PNG will silently fail in production BTP due to CSP. No URL, no version, no integrity hash.
> Bundle `html2canvas` as an npm dependency included in the UI5 build output. This resolves both CSP and supply-chain risks.

---

### Document Structure

**M-18 — No Table of Contents for a 492-Line Reference Document** *(S7)*
Line 1–8. 16 H2 sections and ~30 H3 subsections with no navigation index. The document instructs Claude to read it completely before every implementation.
> Add `## Índice` after the preamble with anchor links to all H2 sections.

**M-19 — `## ui5.yaml` Is an Orphaned H2 After the Roadmap** *(S7)*
Line 475. A raw config snippet with no description, appearing as the final section after Phase 2, using a filename as an H2 heading.
> Demote to `### ui5.yaml` under `## SAPUI5 — Detalhes de Implementação`, adjacent to manifest.json.

**M-20 — `## PersonCard — Visual` Misplaced Between Unrelated Sections** *(S7)*
Line 335. PersonCard HTML is generated by OrgChart.js but appears between Map.controller.js and SAPUI5 Details — misrepresenting ownership.
> Relocate as `### PersonCard — Visual` directly under `## OrgChart.js`, after `### Chips (Attribute Bar)`.

**M-21 — `## Convenções` Displaced to Near-End** *(S7)*
Line 433. The conventions section establishes namespace, model naming, controller inheritance, and API call discipline — yet appears after twelve implementation sections that depend on these conventions.
> Move to immediately after `## Stack`.

**M-22 — Domain Enum Tables Split Across Two Non-Adjacent Sections** *(S7)*
`## Domínio` (line 194) and `## SAPUI5 > models.js` (line 381) document complementary halves of the same concept with no link between them.
> Merge or add explicit cross-references to both sections.

**M-23 — `Home.controller.js` Has No Documentation Section** *(S7)*
Line 102 (one-line file tree comment). Map.controller.js gets a full H2 with six H3 subsections. Home.controller.js manages the map grid, create-map flow, and delete confirmation with no equivalent coverage.
> Add `## Home.controller.js — Funcionalidades (V0.4)`.

**M-24 — Document Dual Audience Undeclared** *(S8)*
Lines 1–8. The document serves both a human developer and an AI code agent without declaring which is primary. Every contradiction found across all stages (notes, BTP config, Removed Features section) is a symptom of this: the document tries to be both a changelog and a machine-readable specification simultaneously.
> Add one sentence to the preamble: "Este arquivo é a especificação canônica do estado atual (V0.4). Seções marcadas como Fase 2 ou futura descrevem intenções, não implementações atuais. Claude não deve implementar funcionalidades Fase 2 sem instrução explícita."

---

### OrgChart & Rendering

**M-25 — `models.nextEnumValue` Referenced in Two Sections, Specified in Neither** *(S6, S8, S9)*
Line 280 (OrgChart Chips: "cycles via models.nextEnumValue"), lines 381–402 (models.js — function absent). This is the most-called integration point between OrgChart.js and models.js.
> Add `nextEnumValue(attribute, currentValue)` to the models.js section: attribute ∈ {status, profileType, contactQuality, contactQuality2}, returns the next value in the corresponding OPTIONS array (wrapping from last to first). Document how null for contactQuality2 is handled (treated as no_contact initial state).

**M-26 — OrgChart.js Monolith: Seven Responsibilities, No Extraction Boundary** *(S5)*
Lines 225–298. Tree data modeling, layout algorithm, SVG Bézier rendering, DOM measurement, FLIP animation, chip interaction, and empty state display are all in one class with no documented hook or override points.
> Document extraction boundaries: `OrgChartLayout.js`, `OrgChartEdges.js`, `OrgChartAnimator.js` as separate utility modules composed by the control.

**M-27 — Dual UX Pattern for Add vs. Edit With No Rationale** *(S5)*
Lines 314–316 (Sidebar for editing) vs. 317–325 (PersonDialog for adding). Same fields, two form implementations. No rationale given. The two paths risk diverging silently.
> Document the rationale, or recommend consolidation to a single form component.

**M-28 — `pm-entering` Stamped on All Cards Instead of Only New Ones** *(S9)*
Line 339 (`class="person-card pm-entering"` in template). The FLIP section restricts `pm-entering` to newly inserted cards. If taken literally, all cards fade in after every add/remove cycle.
> Clarify in the template: `pm-entering` is applied conditionally only to cards whose ID was not present in the pre-render snapshot.

**M-29 — Pan Behavior (panX/panY) Has No Implementation Description** *(S9)*
Lines 301–308. `_applyTransform()` uses panX/panY but no mouse event handlers, scroll capture, or delta accumulation is described.
> Add a panning subsection: which element captures mousedown/mousemove, how panX/panY accumulate deltas, whether panning and zoom are combined.

---

### Implementation Detail Gaps

**M-30 — _centerTree Auto-Fit Formula Not Documented** *(S9)*
Lines 301–307. The method is described ("scales tree to fit canvas, cap 1.0, min 0.2") but no formula is given. "The tree" and "the canvas" dimensions are not defined.
> Document the formula: `scale = clamp(min((canvasW - 2*pad) / contentW, (canvasH - 2*pad) / contentH), 0.2, 1.0)`. Specify which measurements feed into it.

**M-31 — Avatar 10-Color SAP Palette Not Defined** *(S7, S9)*
Line 356. "paleta de 10 cores SAP" — no hex values are listed. STATUS_COLORS (5 entries) is a different set.
> List the 10 hex values inline at line 356 or reference the specific JavaScript variable.

**M-32 — Fragile node_modules Junction: No Command, Wrong Terminology** *(S5, S7, S9)*
Line 33. "Junction simbólica" conflates Windows directory junctions (mklink /J) and symbolic links (mklink /D). No creation command. Cross-platform behavior undocumented. V0.4 silently breaks if V0.3 is moved or deleted.
> Specify the exact type and command: `mklink /J V0.4\node_modules V0.3\node_modules`. Add a note for Linux/macOS: `ln -s ../V0.3/node_modules V0.4/node_modules`.

**M-33 — Bezier Formula and Layout Constants at Code Level in Architecture Reference** *(S5)*
Lines 252, 258–262 (verbatim bezierOffset function with raw numeric branch), line 274 (CSS timing function). Two maintenance surfaces; buries the architectural points in implementation noise.
> Replace verbatim code blocks with interface and behavior descriptions. Move tuning constants and formulas to code comments adjacent to the implementation in OrgChart.js.

**M-34 — "xyflow Algorithm" Misidentifies a UI Library as an Algorithm** *(S7, S9)*
Lines 255, 67. xyflow is a React-based UI library (react-flow). An AI agent may attempt to install it.
> Rename heading to "Custom Bézier Offset (xyflow-inspired)." Add inline comment in the code block: `// algorithm adapted from xyflow's edge-path implementation`.

**M-35 — No Fresh-Environment Setup Path** *(S6, S8)*
Lines 27–39. The Workflow section assumes V0.3 exists (for the junction), the Prisma migration has been run, the SQLite DB exists, and npm packages are installed. A developer with only V0.4 cannot run the app.
> Add a "Setup (primeira vez)" subsection: clone/extract V0.4, create junction or run npm install directly, copy `.env.example` to `.env`, run `npx prisma migrate dev`.

---

## 🟢 Nits

---

**N-01 — Removed Features Section Creates Re-Implementation Risk** *(S5)*
Lines 290–297. A current-version architecture reference should not list what was removed from a prior version — these read as re-implementation candidates to an AI agent.
> Remove this section; move historical context to the version history table or CHANGELOG.md.

**N-02 — Versioned Folder Strategy Rejects Git-Native History** *(S5)*
Lines 23–25. Folder-copy versioning produces unbounded disk growth and the junction fragility in M-32.
> Replace with git tags (`v0.3`, `v0.4`) or document the explicit rationale for folder versioning.

**N-03 — Search Filter: Destructive Re-Render vs. In-Context Highlight** *(S5, escalated to Major at S7/S8 — see M-14)*
Covered above.

**N-04 — No Justification for Custom Layout vs. d3-hierarchy** *(S5)*
Lines 242–253. No rationale given for custom Reingold-Tilford over `d3-hierarchy`.
> Document why a library was not used (e.g., bundle size, UI5 constraints, specific behavior needed).

**N-05 — Two-Pass Rendering: No Debounce or Concurrent rAF Guard** *(S5)*
Lines 269–270. Rapid successive attribute changes could queue multiple rAF callbacks, producing stale measurements.
> Document a `_renderPending` boolean guard.

**N-06 — VCAP_SERVICES Parsing: Opaque Crash on Malformed JSON** *(S5)*
Lines 409–416. `JSON.parse(process.env.VCAP_SERVICES || '{}')` without try/catch crashes on malformed BTP config with no helpful message.
> Wrap in try/catch with a descriptive re-throw naming VCAP_SERVICES.

**N-07 — Inconsistent `(V0.4)` Version Tagging in H2 Headings** *(S7)*
Five H2s carry `(V0.4)` suffix; others do not. The document header already declares the version.
> Either tag all implementation H2s uniformly or remove `(V0.4)` suffixes entirely.

**N-08 — QA Information Fragmented Across Three Sections** *(S7)*
QA rules in Workflow (line 35), QA file paths in Estrutura de Arquivos (line 115), QA script descriptions in Convenções (line 440). No cross-references.
> Consolidate into a `## QA` section or add cross-reference lines.

**N-09 — `y` Field Missing the Comment That `x` Carries** *(S7)*
Lines 158–159. `x` has "// posição salva via PATCH /position (ignorada pelo frontend MVP)"; `y` on the immediately following line has no comment.
> Add the same comment to `y`, or move it to cover both fields together.

**N-10 — "73 Stress-Test Assertions" Uncalibrated Claim** *(S7)*
Line 66. V0.3 entry claims 73 assertions; no V0.3 QA file is referenced.
> Add the V0.3 QA file path, or replace with a qualitative description.

**N-11 — Domain Enum Tables Inconsistent Column Schemas** *(S9)*
Lines 197–219. STATUS has Enum/Icone/Cor; PERFIL and CONTATO have Enum/Icone/Label PT. Neither is complete.
> Standardize all three tables to Enum / Icone / Cor / Label PT.

**N-12 — Symbol-Only Chips Use `title` Not `aria-label`** *(S7)*
Lines 221, 347–352. `title` is not reliably announced by screen readers on touch devices. WCAG 2.1 SC 4.1.2 requires programmatically determinable names for icon-only buttons.
> Add `aria-label="{label}"` to each chip button.

**N-13 — Two-Pass Rendering: One-Frame Edge Jump Not Mitigated** *(S7)*
Lines 270–271. First pass draws edges with estimated NODE_HEIGHT=170; second pass corrects them. On slow GPU compositing, edges visibly jump.
> Render edges only in the second pass (invisible single-frame gap eliminates the artifact).

**N-14 — BTP Phase 2 Item Missing Cross-Reference to `## BTP — Configuração`** *(S7)*
Line 465 mentions manifest.yml without linking to line 406 where it is defined.
> Add `(ver ## BTP — Configuração)` inline on line 465.

**N-15 — PersonCard Action Buttons Not Mapped to OrgChart Events** *(S9)*
Lines 340–342. "↑ + × botões hover" with no mapping to which event each fires. ↑ also matches the STATUS icon for `mentor`.
> Add inline mapping: ↑ → `addParent(childId)`, + → `addChild(parentId)`, × → `removeNode(personId)`.

**N-16 — `_buildForest` Return Value Shape Incomplete** *(S9)*
Lines 246–248. `{ roots[], byId{} }` names the structure but not the shape of each element.
> Describe the node object: original Person object augmented with `_depth: number` and `children: Person[]`.

**N-17 — BaseController Helpers: Method Names Only, No Signatures** *(S6, S9)*
Lines 433–441. `i18n()`, `toast()`, "nav helpers" listed with no signatures.
> Add brief signatures: `i18n(key): string`, `toast(message, type?): void`, `navTo(route, params?): void`.

**N-18 — `0.25 * 25` Magic Constant in Bézier Formula** *(S9)*
Line 259. `0.25 * 25 = 6.25` — two unexplained factors in the curve-tuning expression.
> Simplify to `6.25` with a comment, or extract `const BEZIER_FACTOR = 6.25; // xyflow-derived curve tuning`.

**N-19 — "13 linhas total" in Legend Is an Unexplained Count** *(S9)*
Line 311. The count 13 is not derived. Replace with "13 items (5 STATUS + 4 PERFIL + 4 CONTATO)".

**N-20 — SVG Path Pseudocode Parentheses Could Be Misread as Valid SVG** *(S7)*
Line 263. `// Aresta: M x1,y1 C x1,(y1+off) x2,(y2-off) x2,y2` — SVG path data does not support arithmetic in parentheses.
> Prefix clearly: `// Pseudocode:` or rewrite as prose.

**N-21 — manifest.yml Code Block Has No "Template" Warning** *(S9)*
Lines 419–429. Line 465 calls it a template, but the code block itself has no header comment. An implementer may deploy it without adding required service bindings.
> Add `# TEMPLATE — add powermap-postgres service binding before deploying` as the first comment line.

**N-22 — Hex Color Case Inconsistent Between Domain Table and models.js** *(S9)*
Lines 199–203 use uppercase (`#107E3E`); lines 397–399 use lowercase (`#107e3e`). CSS is case-insensitive but the inconsistency increases cognitive load.
> Standardize to lowercase (conventional in CSS/JS contexts).

---

## Traceability Matrix

| ID | Finding | Stages | Priority |
|----|---------|--------|----------|
| B-1 | notes field: silent data loss | 5,6,7,8,9 | Fix now |
| B-2 | ownerId missing: breaking migration risk | 7,8 | Fix before data accumulates |
| B-3 | "Hosear" invalid Portuguese in QA procedure | 7,9 | Fix immediately |
| B-4 | Phase 2 is an architectural rewrite | 8 | Rewrite Phase 2 section |
| B-5 | MVP checklist unreliable | 8 | Add `[~]` state |
| B-6 | Prisma provider hardcoded / no PG path | 9 | Document migration path |
| B-7 | PATCH /attribute body unspecified | 6,9 | Add body schema |
| B-8 | .attr-btn__label CSS targets absent element | 9 | Fix element or remove selector |
| M-01 | Dead x/y columns + PATCH /position | 5,7,9 | Deprecate formally |
| M-02 | sortOrder: no consumer, no management | 5,7,9 | Document or remove |
| M-03 | Dead schema column accumulation pattern | 8 | Add governance rule |
| M-04 | String enum validation unspecified | 5,9 | Add validation contract |
| M-05 | contactQuality2 no semantic | 5,7 | Define or remove |
| M-06 | Write endpoint body schemas missing | 9 | Add request body tables |
| M-07 | SQLite/PG behavioral divergence | 5 | Add parity test or zod |
| M-08 | No API authentication | 5 | Add Bearer token shim |
| M-09 | Sidebar save mechanism undocumented | 9 | Document save contract |
| M-10 | API response format duplicated | 7,9 | Remove duplicate |
| M-11 | State model lifecycle undocumented | 8 | Add lifecycle subsection |
| M-12 | Error handling strategy undocumented | 8 | Add error handling rules |
| M-13 | API_BASE port heuristic fragile | 5,7 | Replace with build-time var |
| M-14 | Search: destructive re-render + FLIP compound | 5,7,8 | Filter-in-place, bypass FLIP |
| M-15 | Deployment fork unresolved | 7,8 | Decision record required |
| M-16 | Base64 photo storage | 5,7 | Add size guard now; fix architecture |
| M-17 | html2canvas CDN CSP conflict | 5,7,9 | Bundle locally |
| M-18 | No table of contents | 7 | Add Índice |
| M-19 | ui5.yaml orphaned H2 | 7 | Demote to H3 under SAPUI5 |
| M-20 | PersonCard misplaced | 7 | Move under OrgChart.js |
| M-21 | Convenções displaced to near-end | 7 | Move after Stack |
| M-22 | Domain enum tables split | 7 | Merge or cross-reference |
| M-23 | Home.controller.js undocumented | 7 | Add section |
| M-24 | Dual audience undeclared | 8 | Add preamble clarification |
| M-25 | nextEnumValue undocumented | 6,8,9 | Add function spec to models.js |
| M-26 | OrgChart.js monolith | 5 | Document decomposition boundaries |
| M-27 | Dual UX add/edit no rationale | 5 | Document or consolidate |
| M-28 | pm-entering stamped on all cards | 9 | Clarify conditional application |
| M-29 | Pan behavior undocumented | 9 | Add panning subsection |
| M-30 | _centerTree formula undocumented | 9 | Add formula |
| M-31 | Avatar palette undefined | 7,9 | List 10 hex values |
| M-32 | node_modules junction: no command, wrong term | 5,7,9 | Add exact command |
| M-33 | Bezier formula at code level in arch doc | 5 | Move to code comments |
| M-34 | "xyflow algorithm" misidentifies library | 7,9 | Rename heading |
| M-35 | No fresh-environment setup path | 6,8 | Add Setup subsection |
| N-01 | Removed features section | 5 | Remove from spec |
| N-02 | Folder versioning vs git tags | 5 | Document rationale or adopt tags |
| N-04 | No justification for custom layout | 5 | One-line rationale |
| N-05 | Two-pass: no rAF guard | 5 | Document _renderPending guard |
| N-06 | VCAP_SERVICES opaque crash | 5 | Add try/catch |
| N-07 | Inconsistent (V0.4) tags | 7 | Standardize or remove |
| N-08 | QA info fragmented | 7 | Consolidate or cross-reference |
| N-09 | `y` missing comment | 7 | Add comment |
| N-10 | 73 assertions claim | 7 | Add source or remove count |
| N-11 | Enum tables inconsistent columns | 9 | Standardize to 4-column table |
| N-12 | aria-label missing from chips | 7 | Add aria-label |
| N-13 | Two-pass edge jump | 7 | Render edges in second pass only |
| N-14 | Phase 2 missing BTP cross-ref | 7 | Add pointer |
| N-15 | Action buttons not mapped to events | 9 | Add inline mapping |
| N-16 | _buildForest return shape incomplete | 9 | Describe node shape |
| N-17 | BaseController no signatures | 6,9 | Add brief signatures |
| N-18 | 0.25 * 25 magic constant | 9 | Extract named constant |
| N-19 | "13 linhas total" unexplained | 9 | Add derivation |
| N-20 | SVG pseudocode parentheses | 7 | Label as pseudocode |
| N-21 | manifest.yml no template warning | 9 | Add comment |
| N-22 | Hex color case inconsistent | 9 | Standardize to lowercase |

---

## Recommended Immediate Actions (Before Next V0.4 Feature Work)

1. **B-1:** Resolve the notes field — add the Prisma column or remove the UI field.
2. **B-2:** Add `ownerId String?` to PowerMap before any team member uses the app.
3. **B-3:** Fix "Hosear" on line 37.
4. **B-7:** Document PATCH /attribute request body format.
5. **B-8:** Fix `.attr-btn__label` CSS selector — add the element or remove the rule.
6. **M-25:** Document `models.nextEnumValue` in models.js section.
7. **B-5:** Introduce `[~]` checklist state for notes and Export PNG.
8. **M-24:** Add the AI-agent preamble sentence to the document header.
