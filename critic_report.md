# Goldfish Review Report

**Target:** `C:\Users\I768906\Desktop\Claude Workspace\Projects\Powermap App\CLAUDE.md` (lines 1–492)

---

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm:egm-design` | completed |
| `egm:egm-structural` | completed |
| `egm:egm-style` | completed |

---

## Summary

| Severity | Count |
| --- | --- |
| Blocker | 3 |
| Major | 21 |
| Nit | 14 |
| **Total** | **38** |

---

## Prioritized Findings

---

### Blockers

---

### `notes` Field Contradicts Itself Across Three Sections - Severity: Blocker

* **Reviewer Lens:** `egm:egm-design`, `egm:egm-structural`, `egm:egm-style` (all three)
* **Affected Scope:** Line 322 (`PersonDialog` prose), line 453 (MVP checklist), line 470 (`Fase 2 — Pendente`), lines 140–163 (Prisma schema)
* **Discrepancy Description:** The PersonDialog description lists `notes campo de texto` as a present feature. The MVP checklist at line 453 marks `PersonDialog — add/edit com foto URL/upload + contactQuality2 + notes` as done (`[x]`). The Prisma schema (lines 140–163) contains no `notes` field. Phase 2 at line 470 explicitly states "campo `notes` no schema (ainda não adicionado ao Prisma)" as pending. The document simultaneously marks the feature complete and not yet started, with the schema confirming the latter. Any notes a user enters are silently discarded at the API layer.
* **Rationale & Recommendation:** Remove `+ notes` from the line 453 checklist item (or mark it as a UI-only stub with a parenthetical note, e.g., "(campo renderizado sem schema — ver Fase 2)"). Alternatively, add `notes String?` to the Prisma schema and generate a migration before treating V0.4 as complete. The two authoritative status sources must agree.

---

### No User Ownership on PowerMap — XSUAA Requires Breaking Schema Change - Severity: Blocker

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Lines 130–138 (`PowerMap` model), lines 463–471 (`Fase 2 — Pendente`)
* **Discrepancy Description:** The `PowerMap` model has no `userId`, `ownerId`, or `tenantId` field. Every map is globally visible to every user. Phase 2 defers XSUAA/SSO as a login step, but adding user ownership post-launch requires a destructive schema migration: a `NOT NULL userId` column on a table with existing rows has no safe default, and all existing maps become ownerless. The document treats XSUAA as a drop-in configuration change with no acknowledgment that it requires schema redesign. In an enterprise SAP context with multiple sales representatives, all maps being shared across all users is a data isolation failure.
* **Rationale & Recommendation:** Add `ownerId String?` (or required, depending on the auth strategy decision) to `PowerMap` before the schema has live data. Define the auth-token-to-ownerId mapping now. At minimum, document this as a breaking migration risk in Phase 2 so it is not treated as a configuration-only change.

---

### "Hosear" Is Not a Valid Portuguese Word - Severity: Blocker

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 37 (`Workflow > QA Iterativo`, step 2)
* **Discrepancy Description:** `**Hosear o app localmente**` is not a valid Portuguese word. It is a false-cognate calque from the English verb "host." Because this line is an imperative instruction to the AI code agent in a mandatory QA step, the corrupted term creates an undefined verb in the operational procedure.
* **Rationale & Recommendation:** Replace with `Hospedar o app localmente` or `Subir e rodar o app localmente`.

---

### Majors

---

### Base64 Photo Storage Creates Unbounded API Payload - Severity: Major

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 153 (`photoUrl String?`), line 468 (`Fase 2 — Pendente`)
* **Discrepancy Description:** `photoUrl` accepts raw base64-encoded images from FileReader. A 200 KB photo becomes ~270 KB as base64. The `GET /api/maps/:id` endpoint returns all people in a single payload. A map with 30 contacts with uploaded photos yields ~8 MB per request. The document defers fixing this to Phase 2 as a migration concern, framing it as cosmetic rather than a current usability risk.
* **Rationale & Recommendation:** Add a client-side size guard (e.g., reject uploads over 100 KB base64) for V0.4. Escalate the Phase 2 BTP Object Store item as a high priority, not a cosmetic migration. Consider stripping `photoUrl` from the list endpoint (`GET /api/maps`) to reduce payload on the map grid screen.

---

### `PATCH /position` Endpoint and x/y Fields Are Zombie Dead Code - Severity: Major

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Lines 158–159 (x/y in schema), line 187 (API table), lines 290–297 (`Funcionalidades REMOVIDAS`)
* **Discrepancy Description:** The document states x/y positions are "ignorada pelo frontend MVP" and that `_posOverride` (the mechanism that would have consumed them) was removed in V0.4. The `PATCH /api/people/:id/position` endpoint writes to the database, the data is stored, but it is never read by any frontend code path. The endpoint appears in the official API table without any deprecation notation, making it appear to be functional and intentional.
* **Rationale & Recommendation:** Either formally deprecate the endpoint and x/y fields from V0.4 documentation (and add a REMOVED section alongside the other V0.3 removals), or add explicit inline notes in the API table and data model marking them as reserved for a future interactive layout feature and currently ignored on read.

---

### API_BASE Port-Based Detection Is Fragile and Environment-Specific - Severity: Major

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 401 (`models.js > API_BASE`)
* **Discrepancy Description:** `var API_BASE = window.location.port === "8080" ? "http://localhost:3001/api" : "/api"` hardcodes two assumptions: the frontend dev server always runs on port 8080, and production always runs on port 80/443. Any staging environment (Docker on a different port, shared dev server, BTP trial with a subdomain) or a change to `ui5 serve --port` silently routes all API calls to the wrong address.
* **Rationale & Recommendation:** Replace the port heuristic with a build-time variable using UI5 Tooling's replacement mechanism, or serve an `/env.js` endpoint from Express that exposes `API_BASE` loaded before app bootstrap. Document the chosen approach in this section.

---

### SQLite-to-PostgreSQL Migration Has No Design - Severity: Major

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 54 (stack table), line 125 (Prisma `provider = "sqlite"`), line 465 (`Fase 2`)
* **Discrepancy Description:** Switching the Prisma provider from `sqlite` to `postgresql` invalidates all existing SQLite-dialect migrations; Prisma does not support cross-database migration. The Phase 2 item covers this in a single bullet with no breakdown of the migration strategy, data transfer approach, or acknowledgment that SQLite dev data is not portable.
* **Rationale & Recommendation:** Document the migration strategy explicitly: fresh PostgreSQL schema via `prisma migrate deploy`, dev/demo SQLite data is not migrated (accepted loss for dev data), and a one-time export script if demo data persistence is needed. This is not a complex problem, but it needs to be stated so it is not treated as a `sed -i` one-liner.

---

### Search on a Hierarchy Produces Undefined Behavior for Partial Matches - Severity: Major

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 327 (`Busca`), lines 245–252 (`_buildForest` / `_calculateLayout`)
* **Discrepancy Description:** Search filters `_allPeople` and calls `orgChart.setPeople(filtered)`. `_buildForest` rebuilds the tree from the filtered subset. This produces two undefined-behavior cases: (a) a person whose parent is not in the filtered set becomes a root node disconnected from their actual hierarchy; (b) a parent matches but none of their children do, rendering the parent as a leaf. No UX decision is documented.
* **Rationale & Recommendation:** Define the intended search behavior explicitly. The two defensible options are (1) match-and-highlight: render the full tree with matched cards visually highlighted; (2) match-and-ancestors: include all ancestors of matched nodes to preserve hierarchy context. The current implementation does neither and will produce confusing disconnected forests.

---

### `contactQuality2` Has No Defined Domain Semantic - Severity: Major

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 157 (schema), lines 213–220 (domain table), lines 278–280 (Chips section)
* **Discrepancy Description:** `contactQuality2` is described only as "2º chip de contato, opcional" with no definition of what dimension it measures — secondary contact channel, quality from a different team member's perspective, or future contact quality. The domain table documents `contactQuality` but has no row for `contactQuality2`. A user presented with this chip cannot know what they are setting or why.
* **Rationale & Recommendation:** Either define the semantic of `contactQuality2` explicitly in the domain section (alongside `contactQuality`), or remove it from V0.4 as a premature feature. A UI field with no defined meaning should not be in a shipped interface.

---

### html2canvas CDN Will Likely Break Under BTP CSP; No Version Pin or SRI - Severity: Major

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 97 (`index.html` CDN reference), lines 330–331 (`Export PNG`), line 459 (MVP checklist), line 469 (`Fase 2`)
* **Discrepancy Description:** `html2canvas` is loaded from CDN. BTP's HTML5 Application Repository enforces a Content Security Policy that blocks external `script-src` origins by default. Export PNG is marked complete in the MVP checklist but will silently fail in production with a CSP violation. Additionally, no version is pinned and no SRI hash is provided, creating a supply chain risk.
* **Rationale & Recommendation:** Bundle `html2canvas` as a local npm dependency included in the UI5 build output, resolving both the CSP and SRI concerns. If CDN remains for dev, the Phase 2 Deploy BTP item must include an explicit "bundle html2canvas" subtask before Export PNG can be considered production-ready.

---

### HTML5 Application Repository vs. Express Static Serving Are Mutually Exclusive Architectures - Severity: Major

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 84 (backend: `Express — serve dist/ + API routes`), line 425 (CF manifest `command`), line 467 (`Fase 2`)
* **Discrepancy Description:** The current architecture has Express serving both SAPUI5 static assets and the REST API on a single CF dyno. Phase 2 mentions adopting the BTP HTML5 Application Repository as the "deploy padrão SAP." These are incompatible: HTML5 App Repo serves static assets from SAP's managed CDN, requiring (1) an `xs-app.json` router descriptor, (2) a dedicated API microservice with explicit CORS, (3) a split CF manifest, and (4) a new routing strategy. None of this design work is present.
* **Rationale & Recommendation:** Decide which architecture to commit to and remove the ambiguity. Either keep Express-serves-everything (simpler, less SAP-native) or design the HTML5 App Repo split now. Leaving both as valid options means Phase 2 becomes an unplanned architectural rewrite rather than a deployment step.

---

### No Table of Contents for a 492-Line Reference Document - Severity: Major

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** Lines 1–8 (document header)
* **Discrepancy Description:** The document has 16 H2 sections and ~30 H3 subsections over 492 lines with no navigation index. The document explicitly states "Leia este arquivo completo antes de qualquer implementação," making it a primary AI agent reference, yet locating any specific section requires full scrolling.
* **Rationale & Recommendation:** Add an `## Índice` section directly after the preamble block listing all H2 sections with anchor links.

---

### `## ui5.yaml` Is an Orphaned File-Named H2 After the Roadmap - Severity: Major

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** Line 475 (`## ui5.yaml`)
* **Discrepancy Description:** `## ui5.yaml` is the final section, a raw configuration snippet with no description or rationale, appearing after `## Status das Fases`. It is structurally disconnected from the document flow. `## SAPUI5 — Detalhes de Implementação` (line 360) already hosts `manifest.json` and `models.js` subsections — the natural home for this content. Using a bare filename as an H2 heading also violates the naming convention of every other H2.
* **Rationale & Recommendation:** Demote to `### ui5.yaml` under `## SAPUI5 — Detalhes de Implementação`, adjacent to the `manifest.json` subsection.

---

### `## PersonCard — Visual (V0.4)` Is Misplaced Between Unrelated Sections - Severity: Major

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** Line 335 (`## PersonCard — Visual (V0.4)`)
* **Discrepancy Description:** PersonCard HTML is generated and owned entirely by `OrgChart.js`. Yet it appears as a standalone H2 between `## Map.controller.js` (which does not generate card HTML) and `## SAPUI5 — Detalhes de Implementação`. This placement misrepresents component ownership and decouples the card spec from the control that owns it.
* **Rationale & Recommendation:** Relocate as `### PersonCard — Visual` directly under `## OrgChart.js — Custom Control (V0.4)`, after `### Chips (Attribute Bar)`.

---

### `## Convenções` Displaced to Near-End; Should Be an Early Orientation Section - Severity: Major

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** Line 433 (`## Convenções`)
* **Discrepancy Description:** The Conventions section establishes the namespace, model naming, controller inheritance pattern, and API call discipline that every subsequent section depends on. It currently appears at line 433 — after twelve technical implementation sections — meaning a developer encounters component implementations before the rules governing them.
* **Rationale & Recommendation:** Move `## Convenções` to immediately after `## Stack` (before `## Histórico de Versões`) so it functions as a project standards primer rather than an appendix.

---

### Domain Enum Tables Split Across Two Non-Adjacent Sections with No Cross-Reference - Severity: Major

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** `## Domínio — Enums, Ícones e Labels` (line 194), `## SAPUI5 — Detalhes de Implementação > models.js — Constantes` (line 381)
* **Discrepancy Description:** The domain section documents enum names, icons, and labels in three tables. The JavaScript implementation of those same enums (`STATUS_OPTIONS`, `STATUS_ICONS`, `STATUS_LABELS`, `STATUS_COLORS`, and the cycling logic) is documented 187 lines later under `models.js — Constantes` with no link between them. The two sections contain complementary halves of the same concept.
* **Rationale & Recommendation:** Either merge `models.js — Constantes` into a `### models.js` H3 under `## Domínio`, or add explicit cross-reference lines to both sections (e.g., "Implementação em `models.js` — ver `## SAPUI5`").

---

### `Home.controller.js` Has No Documentation Section - Severity: Major

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** Line 102 (file tree comment), lines 301–332 (`## Map.controller.js`)
* **Discrepancy Description:** `Map.controller.js` receives a dedicated H2 section with six H3 subsections. `Home.controller.js` — which manages the map grid, create-map flow, and delete confirmation — has no equivalent section. Its logic is documented only as a one-line comment in the file tree. The two controllers are treated with entirely different depth in a document that is the primary reference for AI-assisted implementation.
* **Rationale & Recommendation:** Add `## Home.controller.js — Funcionalidades (V0.4)` covering at minimum the map grid rendering, `NewMapDialog` workflow, and delete confirmation pattern.

---

### API Response Format Duplicated Verbatim in Two Sections - Severity: Major

* **Reviewer Lens:** `egm:egm-structural`, `egm:egm-style`
* **Affected Scope:** Line 190 (`## API Routes`), line 439 (`## Convenções`)
* **Discrepancy Description:** `Respostas: { data: T } em sucesso · { error: string } em erro` at line 190 is reproduced almost identically at line 439. Exact content duplication creates a maintenance hazard where one copy may be updated without the other.
* **Rationale & Recommendation:** Remove the inline note at line 190 and replace with a pointer (`(formato de resposta — ver Convenções)`), letting `## Convenções` serve as the single authoritative source.

---

### "xyflow Algorithm" Attributed Without Declaring a Dependency - Severity: Major

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 255 (`OrgChart.js > Bézier SVG (xyflow algorithm)`), line 44 (Stack table)
* **Discrepancy Description:** The Stack table lists no xyflow or React Flow dependency. The heading "### Bézier SVG (xyflow algorithm)" implies the algorithm originates from the xyflow library without clarifying whether it is an undeclared dependency, an independent reimplementation, or a loose attribution. An AI code agent could add xyflow as a dependency based on this heading when it should not be.
* **Rationale & Recommendation:** Rename the heading to `### Bézier SVG Edge Rendering` and add a one-line inline comment inside the code block: `// algorithm adapted from xyflow's edge-path implementation`. Attribution belongs in the code, not in the section heading.

---

### "Junction Simbólica" Conflates Two Distinct Windows Filesystem Concepts - Severity: Major

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 33 (`Workflow > node_modules (V0.4)`)
* **Discrepancy Description:** "Junction simbólica" mixes a directory junction (`mklink /J`) and a symbolic link (`mklink /D`). These behave differently under copy, deletion, and cross-volume operations. In a Windows dev environment where npm and git interact with these paths, the distinction is material.
* **Rationale & Recommendation:** Replace with the specific term: either `Windows directory junction (mklink /J)` or `symbolic link (mklink /D)`, whichever was actually used.

---

### Chip `<span>` Description Embeds "18px" as Apparent DOM Text Content - Severity: Major

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 279 (`OrgChart.js > Chips`), lines 348–350 (`PersonCard — Visual`)
* **Discrepancy Description:** Line 279 writes `<span class="attr-btn__symbol">18px</span>`, implying the text content of the span is the string "18px". The PersonCard HTML template at lines 348–350 correctly shows `<span class="attr-btn__symbol">{icon}</span>`. The "18px" is a font-size annotation accidentally embedded inside markup notation. An AI agent generating or modifying chip HTML from line 279 would produce a literal "18px" text node.
* **Rationale & Recommendation:** Correct line 279 to `<span class="attr-btn__symbol">{icon}</span>` and express the size annotation as a comment or CSS reference.

---

### No Language Policy Declared for a Mixed PT-BR/EN Document - Severity: Major

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Document-wide
* **Discrepancy Description:** The document mixes Portuguese section headers, English technical labels, Portuguese-English hybrid table columns, and Portuguese inline code comments without declaring a policy. Because this document is explicitly the reference for an AI code agent, the agent will mirror the document's linguistic register when generating new comments, variable names, and documentation — with indeterminate results.
* **Rationale & Recommendation:** Add a one-line policy to `## Convenções`, e.g.: "Prosa: PT-BR. Identificadores e comentários de código: inglês. Cabeçalhos de colunas: inglês. Labels de domínio: PT-BR."

---

### "73 Stress-Test Assertions" Is an Uncalibrated Quantitative Claim - Severity: Major

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 66 (`Histórico de Versões`, V0.3 entry)
* **Discrepancy Description:** The V0.3 entry claims "73 stress-test assertions" but no V0.3 QA file is referenced (the `_qa/` directory lists only `qa-mvp.js` and `qa-v04.js`). An AI agent cannot verify this count against any evidence in the document.
* **Rationale & Recommendation:** Either add the V0.3 QA file path as a reference, or replace the count with a qualitative description such as "Playwright stress-test suite." If the file no longer exists, drop the specific count.

---

### Avatar "Paleta de 10 Cores SAP" Is Not Defined Anywhere in the Document - Severity: Major

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 356 (`PersonCard — Visual`)
* **Discrepancy Description:** The prose states the initials avatar uses a "paleta de 10 cores SAP" but no such palette is defined anywhere in the document. `STATUS_COLORS` in `models.js` (line 397) defines only 5 entries, which is a different set. An AI agent implementing or modifying the avatar function has no authoritative color list.
* **Rationale & Recommendation:** List the 10 hex values inline at line 356, or reference the specific CSS class or JavaScript variable that defines them.

---

### Nits

---

### Symbol-Only Chip Buttons Use `title` Not `aria-label` — WCAG 2.1 SC 4.1.2 Gap - Severity: Nit

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 221 (chips label hidden), lines 347–352 (PersonCard HTML)
* **Discrepancy Description:** Chip buttons display only a symbol character. The accessible name is provided solely via the HTML `title` attribute, which is not reliably announced by screen readers (particularly on touch devices). WCAG 2.1 SC 4.1.2 requires buttons to have programmatically determinable names; `aria-label` is the correct mechanism for icon-only buttons.
* **Rationale & Recommendation:** Add `aria-label="{label}"` to each chip `<button>` in the OrgChart rendering code.

---

### `sortOrder` Field Has No Documented Effect on the Layout Algorithm - Severity: Nit

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 160 (`sortOrder Int @default(0)`), lines 245–252 (layout algorithm)
* **Discrepancy Description:** `sortOrder` exists in the schema but the layout algorithm description makes no mention of how siblings are ordered. It is unknown whether `sortOrder` controls the left-to-right child slot assignment in `_buildForest`.
* **Rationale & Recommendation:** Document whether `sortOrder` affects sibling ordering. If it does not, the field is undocumented dead weight in the schema.

---

### Two-Pass Rendering Produces a One-Frame Edge Jump With No Mitigation - Severity: Nit

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Lines 270–271 (Two-Pass Rendering)
* **Discrepancy Description:** The first pass draws edges using the estimated constant `NODE_HEIGHT=170`. The second pass corrects edges to actual heights. On slow GPU compositing or low-end devices, users will see edges jump positions. No mitigation is offered.
* **Rationale & Recommendation:** Consider rendering edges only in the second pass (render cards in pass one with no SVG, render SVG in pass two after measurement). This eliminates the artifact at no visual cost since the SVG is invisible during the single-frame gap.

---

### CF Memory Allocation of 256 MB Is Not Sized Against the Base64 Payload Pattern - Severity: Nit

* **Reviewer Lens:** `egm:egm-design`
* **Affected Scope:** Line 425 (`manifest.yml memory: 256M`)
* **Discrepancy Description:** With base64 photos stored in the database, a single map load can return 8+ MB of JSON. Under even light concurrent load, the Node.js heap must buffer multiple large payloads. No sizing rationale is provided for the 256 MB limit.
* **Rationale & Recommendation:** Document the sizing rationale. If base64 storage is fixed before production (which it should be per the Major finding above), 256 MB may be acceptable. If not, the limit should be revisited.

---

### Inconsistent `(V0.4)` Version Tagging in H2 Headings - Severity: Nit

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** Multiple H2 headings
* **Discrepancy Description:** Five H2s carry `(V0.4)` suffixes; several others covering equally V0.4-specific content do not (e.g., `SAPUI5 — Detalhes de Implementação`, `BTP — Configuração (futura)`, `Convenções`, `ui5.yaml`). The version tag conveys no actionable information since the document header already declares "Versão atual: V0.4 (MVP Final)."
* **Rationale & Recommendation:** Either tag all implementation sections uniformly or remove the `(V0.4)` suffixes entirely and rely on the document-level version declaration.

---

### QA Information Fragmented Across Three Sections With No Cross-References - Severity: Nit

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** Lines 35–39 (`### QA Iterativo`), lines 115–116 (file structure), lines 440–441 (`## Convenções`)
* **Discrepancy Description:** QA process rules appear in `## Workflow`, QA file paths appear in `## Estrutura de Arquivos`, and QA script descriptions appear in `## Convenções`. None of the three locations references the others.
* **Rationale & Recommendation:** Consolidate into a `## QA` section, or at minimum add cross-reference lines in each of the three locations pointing to the others.

---

### Phase 2 BTP Task Item Missing Cross-Reference to `## BTP — Configuração` - Severity: Nit

* **Reviewer Lens:** `egm:egm-structural`
* **Affected Scope:** Line 465 (`Fase 2 — Pendente`)
* **Discrepancy Description:** The Phase 2 bullet "Deploy BTP — migrar de SQLite para PostgreSQL + CF push (manifest.yml já existe como template)" mentions the manifest.yml template but does not point to the `## BTP — Configuração (futura)` section (line 406) where the VCAP_SERVICES parser and template are defined.
* **Rationale & Recommendation:** Add `(ver ## BTP — Configuração)` inline on line 465.

---

### `y` Field in Prisma Schema Missing the Comment That `x` Carries - Severity: Nit

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Lines 158–159 (`Data Model > Person`)
* **Discrepancy Description:** The `x` field has the inline comment `// posição salva via PATCH /position (ignorada pelo frontend MVP)`. The `y` field on the immediately following line has no comment. Both fields are functionally symmetric.
* **Rationale & Recommendation:** Add the same comment to `y`, or move it to a single comment covering the `x, y` pair together.

---

### "Estilos Refinados" Is a Subjective Quality Judgment in Version History - Severity: Nit

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 65 (`Histórico de Versões`, V0.2 entry)
* **Discrepancy Description:** "estilos refinados" is an evaluative label rather than a factual description of a change.
* **Rationale & Recommendation:** Replace with a specific description of what changed, e.g., "PersonCard padding and color palette adjusted."

---

### "Verificar CSP do BTP" Is a Vague Action Item - Severity: Nit

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 469 (`Fase 2 — Pendente`, Export PNG item)
* **Discrepancy Description:** "em produção verificar CSP do BTP" does not name a concrete operator decision or acceptance criteria.
* **Rationale & Recommendation:** Replace with a specific action: "Confirm BTP HTML5 Application Repository CSP policy permits loading `html2canvas` from CDN; if not, bundle `html2canvas` locally."

---

### SVG Path Pseudocode Parentheses Could Be Misread as Valid SVG Syntax - Severity: Nit

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 263 (`OrgChart.js > Bézier SVG`)
* **Discrepancy Description:** The comment `// Aresta: M x1,y1 C x1,(y1+off) x2,(y2-off) x2,y2` embeds arithmetic expressions in parentheses inside what visually resembles an SVG `d` attribute string. SVG path data does not support parentheses or arithmetic; an AI agent generating SVG paths from this comment could produce invalid markup.
* **Rationale & Recommendation:** Prefix clearly as pseudocode: `// Pseudocode: M x1,y1 C x1,(y1+off) x2,(y2-off) x2,y2`, or rewrite as prose: `// cubic bezier from (x1,y1) with control points offset by bezierOffset`.

---

### BTP Section Heading Uses Informal Qualifier "(futura)" - Severity: Nit

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 406 (`## BTP — Configuração (futura)`)
* **Discrepancy Description:** "(futura)" is an informal annotation in a section heading. The document already has a `Fase 2 — Pendente` section tracking pending work. The duplicate status annotation in the heading is inconsistent with the rest of the document's heading style.
* **Rationale & Recommendation:** Remove the qualifier and let the Phase 2 checklist carry the status, or use `## BTP — Deployment Configuration` with a reference to the Phase 2 section.

---

### "de fato" Is a Filler Phrase - Severity: Nit

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 37 (`Workflow > QA Iterativo`, step 2)
* **Discrepancy Description:** `e verificar de fato` — "de fato" adds no information beyond emphasis in an imperative instruction.
* **Rationale & Recommendation:** Delete "de fato."

---

### "linguagem SAPUI5 completa" Is Vague - Severity: Nit

* **Reviewer Lens:** `egm:egm-style`
* **Affected Scope:** Line 16 (`Visão Geral`)
* **Discrepancy Description:** "linguagem SAPUI5 completa (sap.m, sap.f, UI5 Tooling)" does not specify what "completa" means. The Stack table already enumerates the specific libraries used.
* **Rationale & Recommendation:** Replace with "Fiori design language implemented with SAPUI5 (sap.m, sap.f)" and drop the word "completa," or remove the prose line entirely and rely on the Stack table.
