# Goldfish Review Report

**Target:** `C:\Users\I768906\Desktop\Claude Workspace\Projects\Powermap App\CLAUDE.md` (`full file, lines 1–492`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

---

## Prioritized Findings (Blockers → Major → Nits)

### Notes Field in PersonDialog Has No Backing Schema Column — Silent Data Loss - Severity: Blocker

* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** Line 323 (PersonDialog includes `notes` text field); lines 122–164 (Prisma schema — no `notes` column); line 471 (Fase 2: "campo `notes` no schema — ainda não adicionado ao Prisma")
* **Discrepancy Description:** The PersonDialog fragment is documented as including a `notes` text field. The Prisma schema contains no `notes` column. Prisma strips fields absent from the schema at the ORM layer — any value submitted through the notes input is silently discarded without a runtime error or user warning. The Fase 2 backlog acknowledges the missing column but does not flag that data is being actively lost today.
* **Rationale & Recommendation:** Either add `notes String?` to `schema.prisma` and run the migration (a two-line change), or disable and hide the notes input in PersonDialog until the column exists. The document's own QA mandate ("só reportar como concluído depois de ver funcionando") is violated by the current state.

---

### Dead `x`/`y` Columns and `PATCH /position` Route — Documented Dead Code - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** Lines 158–159 (Prisma schema `x Float / y Float` with comment "ignorada pelo frontend MVP"); line 187 (`PATCH /people/:id/position`, same comment); line 297 (`_posOverride` listed as removed in V0.4)
* **Discrepancy Description:** Two Float columns exist in every `Person` row and a dedicated API route persists values that are never read back. The feature that would consume saved positions (`_posOverride`) was explicitly removed in V0.4. The route and schema send a false signal that position persistence is active, and they add maintenance surface with no current payoff.
* **Rationale & Recommendation:** Remove `x`, `y`, and `PATCH /position` from the current spec and schema. Restore them when drag-and-drop is re-scoped with a documented frontend consumer.

---

### No Authentication on API — Sensitive Sales Intelligence Fully Exposed - Severity: Major

* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 170–189 (all API routes — no auth middleware referenced); line 464 (XSUAA listed as Fase 2)
* **Discrepancy Description:** All routes (`/api/maps`, `/api/people`, all CRUD) are unauthenticated. The app stores commercially sensitive data: named contacts, relationship classifications (mentor/enemy/opponent), communication profiles, and LinkedIn URLs. With BTP deploy described as a planned upcoming step, the unauthenticated backend could be pushed to production without any access control.
* **Rationale & Recommendation:** Add a minimal static Bearer token middleware (`API_KEY` env variable checked on every request) as a guard rail before BTP deploy, explicitly distinct from full XSUAA. Document it as a temporary shim that must be replaced before multi-user deployment.

---

### Cross-Engine Dev/Prod Behavioral Divergence — SQLite vs. PostgreSQL - Severity: Major

* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Line 54 (stack table: "SQLite (dev local) / PostgreSQL (produção BTP via VCAP_SERVICES)"); line 166 ("enums Prisma substituídos por String com validação feita nas rotas Express")
* **Discrepancy Description:** SQLite and PostgreSQL differ in typing, collation, NULL handling, and index behavior. Validation lives only in Express route handlers, not at the DB layer. Behavior confirmed to work in SQLite dev is not guaranteed to hold in PostgreSQL prod. No automated parity test or mitigation strategy is documented.
* **Rationale & Recommendation:** Run a PostgreSQL container locally in QA, or add a `zod` validation layer on the backend routes mirroring the frontend's `STATUS_OPTIONS`/`PROFILE_OPTIONS`/`CONTACT_OPTIONS` arrays to provide engine-independent constraint enforcement.

---

### Enum Integrity Enforced Only at Route Layer, Not Schema Layer - Severity: Major

* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Line 166 (String types replacing Prisma enums); lines 195–221 (STATUS/PERFIL/CONTATO constants defined only in frontend `models.js`)
* **Discrepancy Description:** `status`, `profileType`, `contactQuality`, and `contactQuality2` are plain `String` in Prisma. Valid values are defined only in frontend `models.js`. Any direct API call (curl, integration test, malformed client) persists arbitrary strings with no server-side validation of allowed values.
* **Rationale & Recommendation:** Extract valid enum sets into a shared backend `domain-constants.js` and validate against them in Express route handlers using `zod`. Frontend `models.js` must stay in sync with the shared backend constants.

---

### BTP Configuration Section Embeds Speculative Unimplemented Infrastructure - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 406–429 ("BTP — Configuração (futura)") — full VCAP_SERVICES parser function and `manifest.yml`
* **Discrepancy Description:** This section documents infrastructure explicitly marked "não feito ainda em V0.4." A full credential parser and CF manifest embedded in the current-version architecture reference risks Claude treating unimplemented infrastructure as authoritative current behavior, and inflates the scope of the document beyond its stated purpose.
* **Rationale & Recommendation:** Move BTP configuration to a separate `DEPLOY.md` or Fase 2 planning document. Retain only a one-line cross-reference in the current CLAUDE.md.

---

### Base64 Photo Storage in Primary Database Column - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** Line 153 (schema comment "URL ou base64 (upload local via FileReader)"); line 468 (Fase 2: "em produção deve usar BTP Object Store")
* **Discrepancy Description:** User-uploaded photos are stored inline in `photoUrl` as base64, inflating each `Person` row by 50–200 KB. Every `GET /api/maps/:id` response returns the full people array including all base64 payloads regardless of whether photos are displayed. The document normalizes this as a dev convenience without flagging the API payload cost or marking it as technical debt.
* **Rationale & Recommendation:** Store uploaded photos as static files under `backend/uploads/` referenced by relative URL. This mirrors the future BTP Object Store pattern, making local and production code paths structurally identical, and avoids a data model rewrite later.

---

### html2canvas CDN Dependency — No Version Pin and BTP CSP Conflict - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** Line 94/95 (`index.html` loads html2canvas via CDN); lines 330–331 (Export PNG section); line 469 (Fase 2 notes "verificar CSP do BTP")
* **Discrepancy Description:** `html2canvas` is loaded from an unpinned external CDN. BTP HTML5 Application Repository enforces strict Content Security Policy headers that block external CDN scripts by default. The Export PNG feature will silently break in production. The document defers the issue with "verificar" without making a design decision.
* **Rationale & Recommendation:** Bundle `html2canvas` as an npm dependency in `webapp/` and include it in the UI5 build output. This eliminates the external request, resolves the CSP conflict, and removes the supply-chain risk from an unpinned CDN reference.

---

### OrgChart.js Monolith — Seven Responsibilities in a Single Class - Severity: Major

* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 225–298 (entire OrgChart.js custom control specification)
* **Discrepancy Description:** `OrgChart.js` is specified with seven distinct responsibilities: tree data modeling (`_buildForest`), layout algorithm (`_calculateLayout`), SVG bezier rendering, DOM measurement (two-pass rAF), FLIP animation, chip interaction (click-cycle), and empty state display. No hook, override point, or sub-component boundary is documented. Swapping the layout algorithm, modifying edge style, or testing FLIP in isolation all require modifying the monolith.
* **Rationale & Recommendation:** Document extraction of layout, edge drawing, and animation as separate utility modules (`OrgChartLayout.js`, `OrgChartEdges.js`, `OrgChartAnimator.js`) composed by the control. Each module becomes independently testable and replaceable.

---

### Dual UX Pattern for Add vs. Edit With No Documented Rationale - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 314–316 (Sidebar for editing via `nodeClick`); lines 317–325 (PersonDialog for adding via `onAddChild`/`onAddParent`)
* **Discrepancy Description:** PersonDialog (modal) is used for creating persons; a Sidebar panel is used for editing existing persons. Both collect the same fields. No rationale is given for why two form implementations exist instead of a unified component. The two paths risk diverging silently (e.g., dialog uses `SegmentedButton`; sidebar uses inline editing with different validation behavior).
* **Rationale & Recommendation:** Document the reason for the split explicitly, or recommend consolidation to a single form component. Without a rationale, both code paths will be perpetuated indefinitely.

---

### Fragile node_modules Junction Creates Silent Cross-Version Dependency - Severity: Major

* **Reviewer Lens:** `egm-inventive-catalyst` (Major); `egm-zoom-out` (Nit — elevated)
* **Affected Scope:** Line 33 ("Junction simbólica de V0.4/ apontando para V0.3/node_modules")
* **Discrepancy Description:** V0.4's runtime depends on V0.3's directory remaining on disk. A directory cleanup, rename, or checkout on a machine that does not have V0.3 silently breaks V0.4 with module-not-found errors at runtime. The failure mode is not documented, and the workaround is presented as routine practice.
* **Rationale & Recommendation:** Use `npm ci` for a dedicated install in V0.4 (accepting disk cost), or adopt npm/pnpm workspaces with hoisting to share `node_modules` at the project root without a per-version symlink.

---

### Environment API Base Detection Via Hardcoded Port Heuristic - Severity: Major

* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 400–401 (`var API_BASE = window.location.port === "8080" ? "http://localhost:3001/api" : "/api"`)
* **Discrepancy Description:** The frontend detects its runtime environment by checking whether the browser port is `8080`. This fails if the dev port changes to avoid a conflict, a staging environment uses port 8080, or a reverse proxy is placed in front. The hardcoded `localhost:3001` prevents the app from running on any machine other than the original developer's exact local configuration.
* **Rationale & Recommendation:** Replace with a build-time environment variable via UI5 Tooling, or serve a `/config.json` endpoint from the Express backend that the frontend fetches once at boot to obtain `API_BASE`.

---

### `contactQuality2` Has No Documented Business Rationale or Semantic Distinction - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** Lines 157, 167, 186, 278–279, 213–220
* **Discrepancy Description:** `contactQuality2` is a second nullable chip sharing identical enum values with `contactQuality`. No rationale, label, or business rule distinguishes the two chips. The PersonDialog includes a picker for it but neither the schema comment nor the domain section explains when or why a user would set one versus the other. The name `contactQuality2` is a suffix-increment anti-pattern.
* **Rationale & Recommendation:** Add a one-line semantic definition distinguishing the two chips (e.g., "contactQuality = current state; contactQuality2 = target/desired state"), or consolidate to one chip if no valid distinction exists. If semantically different, give `contactQuality2` a meaningful name.

---

### `sortOrder` Field Undocumented and Apparently Unused - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Line 161 (Prisma schema: `sortOrder Int @default(0)`)
* **Discrepancy Description:** The `Person` model includes a `sortOrder` field. No API route documents how it is set or updated. The OrgChart layout algorithm (`_buildForest`, `_calculateLayout`) makes no reference to it. The `GET /api/maps/:id` route is described as returning "pessoas ordenadas" without specifying the ordering field. It is unclear whether `sortOrder` drives ordering or is always `0`.
* **Rationale & Recommendation:** If `sortOrder` drives the API ordering, document it in the `GET /api/maps/:id` route description. If it does not drive ordering, remove it from the schema.

---

### Bezier Formula and Layout Constants Drop to Code Level in Architecture Reference - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 252 (layout constants `NODE_WIDTH=240`, `H_GAP=40`, `LEVEL_HEIGHT=220`, `MARGIN_TOP=50`, `MARGIN_LEFT=40`); lines 258–262 (verbatim `bezierOffset` function with conditional branch); line 274 (CSS timing function `cubic-bezier(0.4,0,0.2,1) 250ms`)
* **Discrepancy Description:** Three sections of the OrgChart spec embed verbatim JS code and raw numeric tuning values rather than documenting architectural interfaces and design decisions. Having these values in both CLAUDE.md and in source code creates two maintenance surfaces, risks value drift, and buries the real architectural points (two-pass rendering, FLIP pattern, forest layout) in implementation noise.
* **Rationale & Recommendation:** Replace verbatim code blocks with interface and behavior descriptions. Move tuning constants and algorithm formulas to code comments adjacent to the implementation in `OrgChart.js`.

---

### FLIP Animation Documented as Core MVP Architecture Without Justification - Severity: Major

* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 272–274 (FLIP Animation section)
* **Discrepancy Description:** FLIP animation is documented as a structural MVP component. For an internal sales tool serving a small team, animated re-layout transitions are a polish feature, not a functional requirement. The technique requires two DOM layout passes and careful event timing, adding complexity to the OrgChart rendering model. The specification does not justify this complexity at MVP scope.
* **Rationale & Recommendation:** Classify FLIP as a polish enhancement in a dedicated section, separate from structural rendering mechanics, and document the rationale for including it in V0.4.

---

### Removed Features Section Creates Re-Implementation Risk - Severity: Nit

* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 290–297 ("Funcionalidades REMOVIDAS do V0.4")
* **Discrepancy Description:** The OrgChart spec includes a dedicated section listing events and code paths removed from V0.3. Architecture references for the current version should describe what currently exists, not what was removed. Listed items risk being read by a future Claude session as candidates for re-implementation.
* **Rationale & Recommendation:** Remove this section from the OrgChart spec. Move the historical context to the version history table (lines 61–68) or a separate changelog.

---

### Versioned Folder Strategy Rejects Git-Native History - Severity: Nit

* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** Lines 23–25 (versioning workflow)
* **Discrepancy Description:** Folder-copy versioning (`V0.1`, `V0.2`, `V0.4`) produces unbounded disk growth, no line-level diff capability between versions, and the junction fragility documented above. The strategy is presented as a fixed workflow rule without documenting the rationale for choosing it over git tags or branches.
* **Rationale & Recommendation:** Replace with git tags (`v0.3`, `v0.4`) on a single working directory, or document the explicit rationale for folder versioning (e.g., "client demo snapshots must remain visually isolated on disk") so the convention is not mistaken for an oversight.

---

### Search Filter Performs Destructive Re-Render Rather Than In-Context Highlight - Severity: Nit

* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 326–327 (SearchField behavior — `orgChart.setPeople(filtered)`)
* **Discrepancy Description:** Passing only filtered people to `setPeople()` causes `_buildForest` to re-layout the subset, restructuring the org chart and firing FLIP animation. Orphaned children become new roots. Users expect "find in context" but receive a destructive re-render that destroys the organizational context they are navigating.
* **Rationale & Recommendation:** Keep all people rendered and apply a `pm-dimmed` CSS class to non-matching cards instead of removing them from the data set. This requires a separate "highlight subset" API on OrgChart distinct from the current "render these people" API.

---

### Custom Reingold-Tilford Layout With No Justification for Not Using d3-hierarchy - Severity: Nit

* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** Lines 242–253 (Layout section — `_buildForest`, `_calculateLayout`)
* **Discrepancy Description:** The OrgChart implements a custom simplified Reingold-Tilford layout. Production-grade implementations such as `d3-hierarchy` exist and are widely used with SVG rendering. No rationale is documented for the custom implementation (e.g., UI5 bundle size constraints, license incompatibility, specific layout behavior not available in libraries).
* **Rationale & Recommendation:** Document why a third-party library was not used, or evaluate adopting `d3-hierarchy` to reduce maintenance burden and eliminate potential edge-case layout bugs.

---

### Two-Pass Rendering Has No Debounce or Concurrent rAF Guard - Severity: Nit

* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 269–270 (two-pass rendering with `requestAnimationFrame`)
* **Discrepancy Description:** No debounce, render queue, or guard against overlapping animation frames is documented. Rapid successive attribute changes (bulk chip clicks, programmatic updates) could queue multiple rAF callbacks, producing visual artifacts or stale DOM measurement reads.
* **Rationale & Recommendation:** Document a `_renderPending` boolean guard: set before scheduling rAF; skip rescheduling if a render is already queued; clear inside the rAF callback.

---

### VCAP_SERVICES Parsing Produces Opaque Startup Crash on Malformed JSON - Severity: Nit

* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** Lines 409–416 (`getDatabaseUrl` function)
* **Discrepancy Description:** `JSON.parse(process.env.VCAP_SERVICES || '{}')` is called without a try/catch. If `VCAP_SERVICES` is set but contains malformed JSON — a realistic BTP misconfiguration — the app crashes at startup with an opaque `SyntaxError` that gives no indication of the actual root cause.
* **Rationale & Recommendation:** Wrap in try/catch and re-throw with a descriptive message identifying `VCAP_SERVICES` as the source (e.g., `"VCAP_SERVICES is set but contains invalid JSON — check BTP service binding configuration."`).

---

## Severity Summary

| # | Finding | Severity |
|---|---------|----------|
| 1 | Notes field in PersonDialog has no backing schema column — silent data loss | Blocker |
| 2 | Dead `x`/`y` columns and `PATCH /position` route | Major |
| 3 | No authentication on API — sensitive data fully exposed | Major |
| 4 | Cross-engine dev/prod divergence — SQLite vs. PostgreSQL | Major |
| 5 | Enum integrity enforced only at route layer, not schema layer | Major |
| 6 | BTP config section embeds speculative unimplemented infrastructure | Major |
| 7 | Base64 photo storage in primary database column | Major |
| 8 | html2canvas CDN dependency — no version pin and BTP CSP conflict | Major |
| 9 | OrgChart.js monolith — seven responsibilities, no decomposition boundary | Major |
| 10 | Dual UX pattern for add vs. edit with no documented rationale | Major |
| 11 | Fragile node_modules junction creates silent cross-version dependency | Major |
| 12 | Environment API base detection via hardcoded port heuristic | Major |
| 13 | `contactQuality2` has no documented business rationale | Major |
| 14 | `sortOrder` field undocumented and apparently unused | Major |
| 15 | Bezier formula and layout constants drop to code level in arch doc | Major |
| 16 | FLIP animation documented as core MVP architecture without justification | Major |
| 17 | Removed features section creates re-implementation risk | Nit |
| 18 | Versioned folder strategy rejects git-native history | Nit |
| 19 | Search filter performs destructive re-render rather than in-context highlight | Nit |
| 20 | Custom Reingold-Tilford layout with no justification for not using d3-hierarchy | Nit |
| 21 | Two-pass rendering has no debounce or concurrent rAF guard | Nit |
| 22 | VCAP_SERVICES parsing produces opaque startup crash on malformed JSON | Nit |

**Total: 1 Blocker · 15 Major · 6 Nit**
