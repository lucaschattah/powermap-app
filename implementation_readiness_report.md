# Goldfish Review Report

**Target:** `C:\Users\I768906\Desktop\Claude Workspace\Projects\Powermap App\CLAUDE.md` (lines 1–492)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm:egm-implementation-readiness` | completed |
| `egm:egm-codebase-details` | completed |
| `egm:egm-style` | completed |

---

## Summary

| Severity | Count |
| --- | --- |
| Blocker | 4 |
| Major | 19 |
| Nit | 12 |
| **Total** | **35** |

---

## Prioritized Findings (Blockers → Major → Nits)

---

### [B-01] `notes` Field Present in Dialog but Absent from Schema
* **Reviewer Lens:** `egm:egm-implementation-readiness`, `egm:egm-codebase-details`, `egm:egm-style` (all three converged)
* **Affected Scope:** Line 323 (PersonDialog), line 453 (MVP checklist), lines 141–163 (Prisma schema), line 470 (Phase 2 backlog)
* **Discrepancy Description:** Three sections give three incompatible answers about the `notes` field. PersonDialog (line 323) lists it as a live input. The MVP checklist (line 453) marks it done. The Prisma `Person` model has no `notes` column. Phase 2 backlog (line 470) lists adding it as pending.
* **Rationale & Recommendation:** Data entered into the dialog will be silently discarded because Prisma ignores unknown input keys — no error is thrown. Decide: either add `notes` to the Prisma schema and remove it from the pending list, or remove it from the PersonDialog description entirely and note it as unimplemented.

---

### [B-02] Prisma Provider Hardcoded; No Path to PostgreSQL in Production
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 120–166 (Data Model), lines 406–430 (BTP Configuration)
* **Discrepancy Description:** The datasource block hardcodes `provider = "sqlite"`. Prisma does not support switching providers at runtime via environment variables — only the connection URL can vary. The `manifest.yml` startup command (`node backend/src/index.js`) never changes the schema file, so `prisma migrate` or `prisma generate` against PostgreSQL will fail.
* **Rationale & Recommendation:** Document a concrete path for production deployment: either maintain two schema files (one per provider, selected via `--schema` flag), or use a pre-deploy schema substitution step in the CF build process. The current document gives no actionable path.

---

### [B-03] `PATCH /attribute` Request Body Format Entirely Unspecified
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Line 186 (API Routes table), lines 278–281 (OrgChart Chips)
* **Discrepancy Description:** The `PATCH /api/people/:id/attribute` endpoint is described in one sentence with no request body schema. The two most common conventions — `{ attribute: "status", value: "mentor" }` vs. `{ status: "mentor" }` — have different route handler and validation logic.
* **Rationale & Recommendation:** The OrgChart `attributeChange` event fires `{ personId, attribute, value }` (line 237), implying the first format, but this must be stated explicitly as the canonical body contract so the frontend and backend implementations can agree.

---

### [B-04] `.attr-btn__label` CSS Selector References Absent HTML Class
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 221 vs. PersonCard HTML block (lines 338–354)
* **Discrepancy Description:** Line 221 states chips display symbol-only via `.attr-btn__label { display: none }`. The PersonCard HTML structure shows only `<span class="attr-btn__symbol">` inside each button — no `.attr-btn__label` element is documented anywhere.
* **Rationale & Recommendation:** Either add an `.attr-btn__label` element to the PersonCard HTML spec so the CSS selector has a target, or remove the CSS reference and clarify that symbol-only display is achieved structurally (no label element exists). As written, an implementer will add the CSS rule and it will silently match nothing.

---

### [M-01] POST/PUT Request Body Schemas Missing for All Write Endpoints
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 172–190 (API Routes)
* **Discrepancy Description:** Six write endpoints (`POST /api/maps`, `PUT /api/maps/:id`, `POST /api/maps/:mapId/people`, `PUT /api/people/:id`, `PATCH /api/people/:id/position`) have no documented request body schema, required vs. optional field distinctions, or field name casing.
* **Rationale & Recommendation:** Add a request body table for each write endpoint that specifies field names, types, and required/optional status. Clarify which Prisma fields are excluded from API input (e.g., `id`, `createdAt`, `updatedAt`, `mapId` implicit from URL).

---

### [M-02] String Enum Validation Rules Referenced but Not Specified
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Line 166 (Data Model note), lines 194–221 (Domain Enums)
* **Discrepancy Description:** Line 166 states "validação feita nas rotas Express" for string fields that replaced Prisma enums, but the route validation logic is never described. HTTP status code for validation errors, whether invalid values are rejected or silently coerced, and whether `contactQuality2` accepts `null` as a PATCH value are all unresolved.
* **Rationale & Recommendation:** Add a validation contract to the API Routes section: accepted values per field, HTTP 400 on invalid input, and explicit confirmation that `PATCH contactQuality2=null` hides the chip.

---

### [M-03] `_centerTree()` Auto-Fit Formula Not Documented
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 301–307 (Map.controller.js — Canvas + Zoom)
* **Discrepancy Description:** The method is described as scaling the tree to fit the canvas (cap 1.0, min 0.2), but no formula is given. What dimensions constitute "the tree" (layout bounding box?) and "the canvas" (client area?) are unspecified.
* **Rationale & Recommendation:** Document the formula, e.g., `scale = clamp(min(canvasW / treeW, canvasH / treeH), 0.2, 1.0)` and specify which measurements feed into it. Without this, pan/zoom behavior will diverge across implementations.

---

### [M-04] Pan Behavior (panX/panY) Has No Implementation Description
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 301–308 (Map.controller.js — Canvas + Zoom)
* **Discrepancy Description:** `_applyTransform()` uses `panX` and `panY` in the CSS transform but the document contains no description of how these values are updated — no mouse event handlers, no wheel handling, no DOM capture element.
* **Rationale & Recommendation:** Add a panning subsection describing the event model: which element captures `mousedown`/`mousemove`, how `panX`/`panY` accumulate deltas, and whether panning is combined with or separate from zoom.

---

### [M-05] `sortOrder` Field Has No Management Mechanism or Documented Usage
* **Reviewer Lens:** `egm:egm-implementation-readiness`, `egm:egm-codebase-details` (both flagged independently)
* **Affected Scope:** Line 160 (Prisma schema), lines 172–188 (API routes), lines 246–253 (layout algorithm), line 177 ("pessoas ordenadas")
* **Discrepancy Description:** `sortOrder Int @default(0)` exists in the schema, but no API endpoint sets it, no layout algorithm references it, and no UI action controls it. GET `/api/maps/:id` returns "pessoas ordenadas" without naming the ordering field.
* **Rationale & Recommendation:** Either document how `sortOrder` is set (on create? via a missing PATCH?) and which layer reads it, or remove the field from the schema and replace the "pessoas ordenadas" note with the actual ordering field (e.g., `createdAt`).

---

### [M-06] Initials Avatar 10-Color SAP Palette Not Defined
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 354–357 (PersonCard Visual)
* **Discrepancy Description:** "background colorido por hash do nome (paleta de 10 cores SAP)" — the 10 specific SAP colors are not listed. The STATUS_COLORS in models.js (lines 396–398) is a 5-color set for a different purpose and cannot be used here.
* **Rationale & Recommendation:** Add the 10 hex values used for initials avatars to the PersonCard Visual section or to models.js constants.

---

### [M-07] `html2canvas` CDN URL and Version Not Specified
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 329–332 (Export PNG), line 94 (index.html description)
* **Discrepancy Description:** The Export PNG feature requires `html2canvas` via CDN in `index.html` but no URL, version, or integrity hash is provided. Given the BTP CSP concern flagged at line 469, version selection is a security-relevant decision.
* **Rationale & Recommendation:** Pin the CDN URL and version (e.g., `https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js` with SRI hash) in the document.

---

### [M-08] node_modules Junction: Command Absent and Terminology Conflates Two Link Types
* **Reviewer Lens:** `egm:egm-implementation-readiness`, `egm:egm-style` (both flagged independently)
* **Affected Scope:** Line 33 (Workflow — node_modules)
* **Discrepancy Description:** "Junction simbólica" conflates Windows junctions (`mklink /J`) and symbolic directory links (`mklink /D`), which have different privilege requirements and cross-volume behaviors. No command is given to create the link, making setup unreproducible. On non-Windows systems, junctions do not exist.
* **Rationale & Recommendation:** State the exact link type (NTFS junction) and the command used (`mklink /J V0.4\node_modules V0.3\node_modules`). Add a note that developers on Linux/macOS should use `ln -s ../V0.3/node_modules V0.4/node_modules` instead.

---

### [M-09] `pm-entering` Stamped on All Cards in Template; Should Be Conditional
* **Reviewer Lens:** `egm:egm-codebase-details`
* **Affected Scope:** Line 339 (PersonCard HTML template) vs. line 274 (FLIP Animation section)
* **Discrepancy Description:** The HTML template shows `class="person-card pm-entering"` permanently on every card. The FLIP Animation section explicitly restricts `pm-entering` to newly inserted cards only. If taken literally, all cards will fade in after every add/remove cycle instead of performing the FLIP translate animation.
* **Rationale & Recommendation:** Clarify in the HTML template that `pm-entering` is applied conditionally only to cards whose ID was not present in the pre-render snapshot. Use a comment in the template or rewrite the class attribute as `class="person-card {conditionally pm-entering}"`.

---

### [M-10] `people.js` File Comment Omits the PATCH /attribute Endpoint
* **Reviewer Lens:** `egm:egm-codebase-details`
* **Affected Scope:** Line 91 (file structure comment) vs. line 186 (API routes table)
* **Discrepancy Description:** The comment for `routes/people.js` reads "CRUD /api/people + PATCH position." The `PATCH /api/people/:id/attribute` route — invoked by every chip click in the UI — is not mentioned despite being more frequently called than the position PATCH.
* **Rationale & Recommendation:** Update the file comment to "CRUD /api/people + PATCH attribute + PATCH position."

---

### [M-11] `models.nextEnumValue` Referenced but Never Documented
* **Reviewer Lens:** `egm:egm-codebase-details`
* **Affected Scope:** Line 280 (Chips section) vs. lines 381–402 (models.js constants section)
* **Discrepancy Description:** Line 280 names `models.nextEnumValue(attribute, current)` as the function driving all chip cycling behavior. The models.js section documents only constants — no definition or behavioral contract for this function exists anywhere in the document. Wrap-around behavior and handling of `null` for `contactQuality2` are unknown.
* **Rationale & Recommendation:** Add a `nextEnumValue(attribute, current)` entry to the models.js section documenting: signature, return type, wrap-around behavior (last value → first), and how `null` for `contactQuality2` is handled (treated as `no_contact` initial state, or skips to first value).

---

### [M-12] Sidebar Save Mechanism Completely Undocumented
* **Reviewer Lens:** `egm:egm-codebase-details`
* **Affected Scope:** Lines 313–317 (Sidebar section) vs. lines 183–188 (API routes)
* **Discrepancy Description:** The sidebar is described as the primary edit path for existing contacts in V0.4, but the document does not state whether it saves via `PUT /api/people/:id`, individual attribute PATCHes, or another mechanism. No debounce, save button, or auto-save trigger is documented.
* **Rationale & Recommendation:** Add a subsection to Map.controller.js describing the sidebar save contract: which API endpoint(s) are called, when saves are triggered, and how errors are surfaced.

---

### [M-13] "Hosear" Is Not Standard Portuguese
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 37 (QA Iterativo, step 2)
* **Discrepancy Description:** "Hosear o app localmente" uses a non-standard verb coined by blending English "host" with a Portuguese verb suffix. As a procedural step in a document that drives Claude's implementation behavior, ambiguous verb choices risk misinterpretation.
* **Rationale & Recommendation:** Replace with standard Portuguese: "hospedar" or "subir o app localmente."

---

### [M-14] "xyflow Algorithm" Misidentifies a Library as an Algorithm
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 255 (section heading), line 67 (version history)
* **Discrepancy Description:** xyflow is a React-based UI library, not an algorithm. The Bézier offset function is a custom implementation inspired by xyflow's approach. Using "xyflow algorithm" as a heading implies xyflow is a named algorithm standard or a dependency. An unfamiliar developer may attempt to install the library.
* **Rationale & Recommendation:** Rename the heading to "Custom Bézier Offset (xyflow-inspired)" and update the version history entry to match.

---

### [M-15] PATCH /position Qualifier Creates Unexplained Dead-Code Impression
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 187 (API Routes — People table)
* **Discrepancy Description:** The route description "(armazenado, ignorado pelo frontend MVP)" states data is stored server-side but the frontend ignores it. No Phase 2 entry lists position persistence as pending work, so the route's future purpose is unclear. An implementer cannot determine whether to write tests for it or treat it as unused scaffolding.
* **Rationale & Recommendation:** Either add a Phase 2 entry explaining when position persistence will be consumed (e.g., "restore saved x/y positions on map load"), or add an inline note clarifying the route is retained for future layout persistence.

---

### [M-16] Domain Enum Tables Have Inconsistent Column Schemas
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Lines 197–219 (STATUS, PERFIL, CONTATO tables)
* **Discrepancy Description:** STATUS has columns Enum / Icone / Cor; PERFIL and CONTATO have Enum / Icone / Label PT. STATUS is missing "Label PT"; PERFIL and CONTATO are missing "Cor." Readers implementing the legend or chips must cross-reference the models.js constants block to find the missing data.
* **Rationale & Recommendation:** Standardize all three tables to Enum / Icone / Cor / Label PT. STATUS_COLORS already exists in models.js; PERFIL and CONTATO have no defined colors (document "N/A" or the neutral gray if applicable).

---

### [M-17] "Export PNG" Appears as Both Done and Pending
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 459 (MVP checklist) vs. line 469 (Phase 2 backlog)
* **Discrepancy Description:** Export PNG is checked as done in the MVP V0.4 list and also appears as an unchecked item in Phase 2 with the same label and no distinguishing qualifier. A reader cannot determine the feature's status from a linear scan.
* **Rationale & Recommendation:** Rename the Phase 2 entry to "Export PNG — Production CSP Validation (html2canvas CDN)" to make it clear this is an environment-specific sub-concern, not a reimplementation.

---

### [M-18] `name + role + company` Search Operator Is Ambiguous
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 327 (Busca section)
* **Discrepancy Description:** "filtra `_allPeople` por `name + role + company`" leaves the `+` operator ambiguous: concatenated single-string search vs. independent OR-logic per field. These produce different match results for partial queries.
* **Rationale & Recommendation:** Specify the exact strategy, e.g., "each field is searched independently with OR logic" or "fields are concatenated into a single string before `.includes(query)` is applied."

---

### [M-19] API Response Format Duplicated Verbatim Across Two Sections
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 190 (API Routes section) and line 439 (Conventions section)
* **Discrepancy Description:** `{ data: T }` success / `{ error: string }` error contract appears identically in both sections with no cross-reference. If the contract changes, one instance may be updated while the other is left stale.
* **Rationale & Recommendation:** Remove one instance and add a cross-reference ("See API Routes section for response envelope format") to the other.

---

### [N-01] PersonCard Action Buttons Not Explicitly Mapped to OrgChart Events
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 340–355 (PersonCard HTML) vs. lines 233–239 (OrgChart metadata)
* **Discrepancy Description:** The actions comment shows "↑ + × botões hover" without stating which button fires which event. The ↑ icon also matches the STATUS icon for `mentor`, creating potential confusion.
* **Rationale & Recommendation:** Add an inline mapping: ↑ → `addParent(childId)`, + → `addChild(parentId)`, × → `removeNode(personId)`.

---

### [N-02] `_buildForest` Return Value Shape Not Fully Specified
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 246–248 (OrgChart.js Layout)
* **Discrepancy Description:** The return type `{ roots[], byId{} }` names the structure but does not describe the shape of each element (whether `roots[]` contains original Person objects augmented with `_depth` and `children[]`, or some other form).
* **Rationale & Recommendation:** Add a brief description of the node object shape, e.g., "each node is the original Person object augmented with `_depth: number` and `children: Person[]`."

---

### [N-03] BaseController Helper Method Signatures Not Documented
* **Reviewer Lens:** `egm:egm-implementation-readiness`
* **Affected Scope:** Lines 433–441 (Conventions)
* **Discrepancy Description:** `getRouter`, `getModel`, nav helpers, `i18n()`, and `toast()` are listed as available on BaseController but none have documented signatures. "nav helpers" is a vague grouping. A developer implementing a new controller must read BaseController.js source to discover these.
* **Rationale & Recommendation:** Add a brief signatures reference: `i18n(key: string): string`, `toast(message: string, type?: "S"|"E"|"W"): void`, `navTo(route: string, params?: object): void`.

---

### [N-04] Hex Color Case Inconsistent Between Domain Table and models.js
* **Reviewer Lens:** `egm:egm-codebase-details`
* **Affected Scope:** Lines 199–203 (STATUS domain table) vs. lines 397–399 (models.js STATUS_COLORS)
* **Discrepancy Description:** The domain table uses uppercase hex (`#107E3E`, `#0A6ED1`, etc.); models.js uses lowercase (`#107e3e`, `#0a6ed1`, etc.). CSS is case-insensitive so there is no functional issue, but the inconsistency increases cognitive load when comparing the two sections.
* **Rationale & Recommendation:** Standardize to one casing convention throughout (lowercase is conventional in CSS/JS contexts).

---

### [N-05] `0.25 * 25` Compound Constant Lacks Explanation
* **Reviewer Lens:** `egm:egm-codebase-details`, `egm:egm-style` (both flagged independently)
* **Affected Scope:** Line 259 (bezierOffset function) and line 261
* **Discrepancy Description:** `return 0.25 * 25 * Math.sqrt(-distance)` leaves the two factors unexplained. Other layout constants are named (`NODE_WIDTH`, `H_GAP`, etc.); this magic product is not. Future tuning of curve curvature requires reverse-engineering the intent.
* **Rationale & Recommendation:** Either simplify to the computed value (6.25) with a comment, or extract named constants: `const BEZIER_FACTOR = 6.25; // xyflow-derived curve tuning`.

---

### [N-06] "13 linhas total" Is an Unexplained Raw Count
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 311 (Legenda Fixa section)
* **Discrepancy Description:** "13 linhas total" appears without derivation. The arithmetic (5 + 4 + 4 = 13) is not shown.
* **Rationale & Recommendation:** Replace with "13 items (5 STATUS + 4 PERFIL + 4 CONTATO)" or remove the count if it provides no actionable constraint.

---

### [N-07] `cap zoom=1, mín=0.2` Is Ambiguous About Scope of Both Bounds
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 307 (`_centerTree()` description)
* **Discrepancy Description:** "cap zoom=1, mín=0.2" does not distinguish whether these bounds apply only to the auto-fit result or also to user-driven zoom interactions.
* **Rationale & Recommendation:** Restate as: "auto-fit result is clamped to [0.2, 1.0]; user zoom controls may use a wider range if applicable."

---

### [N-08] "18px" Reads as Span Text Content Rather Than Font Size
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 279 (Chips section)
* **Discrepancy Description:** "`<span class=\"attr-btn__symbol\">18px</span>`" makes "18px" appear to be the element's text content. The intended meaning is that the span's font-size is 18px.
* **Rationale & Recommendation:** Rewrite as: "`<span class=\"attr-btn__symbol\">` (font-size: 18px)".

---

### [N-09] "contactQuality2 picker" Uses Undefined Control Term
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 322 (PersonDialog section)
* **Discrepancy Description:** "picker" is not a named SAPUI5 control. The implied distinction from the SegmentedButton used for other attributes is never explained.
* **Rationale & Recommendation:** Replace "picker" with the actual SAPUI5 control name (e.g., `sap.m.Select`, `sap.m.RadioButtonGroup`, or confirm it is also a `sap.m.SegmentedButton`).

---

### [N-10] Version History "Bézier xyflow" Inconsistent with Section Heading
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 67 (Histórico de Versões, V0.4 row) vs. line 255 (section heading)
* **Discrepancy Description:** History uses "Bézier xyflow"; the section heading uses "Bézier SVG (xyflow algorithm)." Dropping "SVG" and reordering makes them look like different things.
* **Rationale & Recommendation:** Align the history entry to use the same terminology as the section heading (after the heading itself is corrected per M-14).

---

### [N-11] manifest.yml Code Block Shown Without "Template" Label
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Lines 419–429 (manifest.yml code block) vs. line 465 (Phase 2 backlog)
* **Discrepancy Description:** Line 465 calls the manifest.yml a "template," but the code block itself carries no header comment or warning. An implementer reading the BTP section in isolation may treat it as production-ready and deploy without adding required service bindings.
* **Rationale & Recommendation:** Add `# TEMPLATE — add powermap-postgres service binding before deploying` as the first comment line inside the code block.

---

### [N-12] NODE_HEIGHT Constant Absent from the Layout Constants Block
* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 270 (Two-Pass Rendering prose) vs. line 252 (layout constants block)
* **Discrepancy Description:** NODE_HEIGHT=170 is first mentioned in the Two-Pass Rendering prose but is absent from the layout constants block at line 252 where all other constants are listed.
* **Rationale & Recommendation:** Add `NODE_HEIGHT=170` to the constants block with the annotation "used only for canvas sizing; edges use measured `offsetHeight`."
