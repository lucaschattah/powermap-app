# Stage 8 — Intermediate Zoom Out Report
## PowerMap V0.4 CLAUDE.md

**Target:** `C:\Users\I768906\Desktop\Claude Workspace\Projects\Powermap App\CLAUDE.md`
**Prior stages consumed:** Stage 5 Zoom Out, Stage 6 Comprehension, Stage 7 Critic

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm:egm-zoom-out` | completed |

---

## 1. Summary: What Changed or Was Amplified vs Stage 5

Stage 5 produced 22 findings and treated most architectural concerns as independent items. After ingesting Stage 6 (Comprehension) and Stage 7 (Critic), the following shifts are visible from altitude:

**Character shift on auth/ownership.** Stage 5 rated missing API authentication as a Major and noted XSUAA is deferred to Phase 2. Stage 7 surfaced a new Blocker: the PowerMap model has no userId/ownerId field, meaning Phase 2 auth is not a configuration step but a breaking destructive schema migration against a table that may already hold production data. At Stage 8, this reveals the auth deferral strategy is architecturally incorrect at its root — the schema must change before any data accumulates, not after.

**Phase 2 has transformed in aggregate.** Stage 5 flagged BTP config as speculative documentation. Stage 7 independently identified the HTML5 App Repo vs. Express incompatibility and the ownerId schema gap. Stage 6 confirmed the notes schema absence. Seen together for the first time at Stage 8 altitude: Phase 2 contains at least six independent breaking changes (schema migration for ownerId, schema migration for notes, base64 data rewrite, html2canvas bundling, Prisma provider switch, and an unresolved architectural fork between Express-serves-all and HTML5 App Repo). No prior reviewer summed these. The document presents Phase 2 as an enhancement layer; it is actually an unplanned architectural remediation with no scope estimate.

**MVP checklist reliability is compromised.** Stage 5 identified the notes blocker. Stage 7 confirmed Export PNG will silently fail under BTP CSP. Both are marked `[x]` done in the MVP checklist. The checklist is now a known-unreliable status indicator, but no prior stage named this as a systemic document-reliability problem.

**Dead code accumulation as a pattern.** Stage 5 flagged x/y and PATCH /position. Stage 7 added sortOrder. Stage 6 noted x/y appears three times. Across all three stages, five schema columns and one API route exist with no current consumer, no Phase 2 owner, and no deprecation notation. This is a pattern, not an isolated oversight.

**Two new gaps no prior stage caught** — frontend state lifecycle and frontend error handling strategy — are described in findings M-4 and M-5 below.

---

## 2. Findings by Severity

---

### Blockers

---

#### B-1 — Phase 2 Is an Unrecognized Architectural Rewrite, Not an Enhancement Layer

**Severity:** Blocker
**Affected Scope:** Lines 463–471 (Fase 2 — Pendente), lines 406–429 (BTP — Configuração), line 54 (Stack table), lines 130–138 (PowerMap model), line 153 (photoUrl base64), lines 94–95 (index.html html2canvas CDN), lines 84, 467 (Express serving model vs HTML5 App Repo)

Phase 2 is documented as seven discrete pending items, each appearing independently manageable. When seen together from altitude after all three prior stages, the aggregate picture is structurally different: Phase 2 requires (a) a destructive schema migration to add ownerId/userId, with no safe default for existing rows; (b) a second schema migration to add the notes column, which has a live but data-discarding UI field today; (c) a Prisma provider switch from sqlite to postgresql, which invalidates all existing migrations and requires a fresh schema deployment; (d) a base64-to-file-storage rewrite that changes the data model and URL structure for photoUrl; (e) bundling html2canvas locally to satisfy BTP CSP; and (f) an architectural decision between Express-serves-everything and the BTP HTML5 Application Repository, which are mutually exclusive deployment models requiring different routing descriptors, CORS configuration, and CF manifest structure.

None of these items is documented as blocking the others. No migration strategy exists for the data already accumulated in SQLite. No architectural decision on the Express vs HTML5 App Repo fork has been made or deferred explicitly. The document presents Phase 2 as "add auth and deploy" but the actual scope is closer to "rebuild the deployment architecture and fix four data model decisions made in Phase 1." No prior reviewer assembled these items together; the risk only becomes visible at altitude.

**Recommendation:** Rewrite the Phase 2 section as an explicit scope document. Separate migration prerequisites (must-do before any data accumulates: ownerId, notes, base64 strategy) from deployment steps (BTP arch decision, VCAP_SERVICES, CF push). Add an explicit dependency graph: ownerId migration must precede XSUAA; html2canvas bundling must precede BTP deploy; architectural fork decision must precede any BTP work.

---

#### B-2 — MVP Status Checklist Cannot Be Trusted — Two Marked-Done Items Are Functionally Broken

**Severity:** Blocker
**Affected Scope:** Line 452 (`[x] PersonDialog — add/edit com foto URL/upload + contactQuality2 + notes`), line 459 (`[x] Export PNG (html2canvas, scale 2×)`); lines 122–164 (Prisma schema confirms no notes column); line 469 (Phase 2 notes "verificar CSP do BTP")

The MVP checklist at lines 446–461 uses `[x]` markers as authoritative completion status. At minimum two of these are false:

1. PersonDialog with notes is marked `[x]` complete. All three prior stages confirmed the Prisma schema contains no notes column. Any value entered in the notes field is silently discarded at the ORM layer with no error. The feature is not complete; it is a data-loss bug presented as a shipped feature.

2. Export PNG is marked `[x]` complete. Stage 7 confirmed that BTP HTML5 Application Repository enforces CSP headers that block external script-src by default, and html2canvas is loaded from an unpinned external CDN with no SRI hash. In the production deployment target the document describes as Phase 2, Export PNG will silently fail with a CSP violation. The feature is conditionally complete only in a local dev environment that has no CSP.

The document instructs Claude to "Leia este arquivo completo antes de qualquer implementação." An AI agent reading the checklist will treat both items as implemented and correct, and will not investigate them further. The checklist is the primary status surface of the document and it is unreliable at two known points. No prior reviewer named the checklist's reliability as a systemic issue — each stage identified individual instances but did not flag the meta-problem.

**Recommendation:** Introduce a third checklist state: `[~]` for features that exist in the UI but are incomplete or broken (notes, export PNG in production). Add inline parenthetical notes on each: `(campo renderizado sem schema — dados descartados silenciosamente)` and `(funciona apenas em dev local — CSP bloqueará em BTP)`.

---

### Majors

---

#### M-1 — Deployment Architecture Fork Is Unresolved — Express-Serves-All and HTML5 App Repo Are Mutually Exclusive

**Severity:** Major
**Affected Scope:** Line 84 (`index.js — Express — serve dist/ + API routes`), lines 425–429 (manifest.yml CF command), line 467 (Phase 2: "HTML5 Application Repository — deploy padrão SAP")

Stage 7 identified this as a Major finding. Stage 8 elevates the systemic implication: the document simultaneously commits to two deployment architectures that share no components and require incompatible configurations. The current architecture has a single Express process serving both the compiled SAPUI5 static assets and the REST API. The BTP HTML5 Application Repository model requires the static assets to be served from SAP's managed CDN via an `xs-app.json` router descriptor, the REST API to exist as a separate CF application with explicit CORS configuration, a split `mta.yaml` or separate `manifest.yml` files, and a different frontend bootstrap URL strategy.

There is no halfway point: either Express serves both concerns, or the app is split. The document describes both as valid paths without making a decision or documenting a decision criteria. An AI agent implementing any deployment step will randomly choose one and produce configuration incompatible with the other.

**Recommendation:** Add a decision record to the BTP configuration section: either "Deploy strategy: Express-serves-all. HTML5 App Repo is not adopted." or "Deploy strategy: HTML5 App Repo. API microservice is separate. Design work required." Remove the opposing architecture from the document once decided.

---

#### M-2 — User Ownership Deferral Creates a Compounding Data Isolation Failure

**Severity:** Major
**Affected Scope:** Lines 130–138 (PowerMap model — no userId), lines 463–471 (Phase 2 XSUAA), lines 140–164 (Prisma schema)

Stage 7 raised missing user ownership to a Blocker based on the schema impact. Stage 8 adds the systemic dimension: the consequence of deferring ownership grows nonlinearly with usage. The current schema stores all maps globally with no per-user scope. Each map a sales rep creates is visible to and writable by every other user. If the product is used by a sales team before Phase 2 ships, accumulating records in the database makes the ownerId migration progressively harder: a NOT NULL column on a table with existing rows has no valid default, and all pre-migration maps would need to be assigned ownership manually or discarded.

The document treats XSUAA as a Phase 2 login step. It is actually a Phase 1 data model decision that was deferred past the point of safe execution. No prior stage drew the connection that the longer the product is used in its current state, the more destructive the eventual migration.

**Recommendation:** Add `ownerId String?` to the PowerMap schema immediately, even as a nullable placeholder, before any data accumulates. Document the auth-token-to-ownerId mapping strategy. Mark the ownerId addition as a migration prerequisite for XSUAA in Phase 2, not a Phase 2 deliverable.

---

#### M-3 — FLIP Animation Compounds the Destructive Search Failure

**Severity:** Major
**Affected Scope:** Lines 272–274 (FLIP Animation), lines 326–327 (Busca — `orgChart.setPeople(filtered)`)

Stage 5 flagged search as a Nit (destructive re-render). Stage 7 elevated it to Major for semantic reasons (filtered children become disconnected roots, hierarchy context is destroyed). Stage 8 adds a compound failure mode invisible to either prior reviewer in isolation: when the search filter calls `orgChart.setPeople(filtered)`, the FLIP animation is triggered by the re-render. FLIP works by capturing the DOM positions of existing cards before destroying the DOM, then computing a translate from old positions to new. When the filtered set removes cards, FLIP has no prior-position data for newly orphaned root cards (they were not previously roots). Cards that were visible in the pre-filter state but are absent from the filtered set have stale FLIP state. The result is not only a semantically incorrect hierarchy but an animation that may fly cards to incorrect screen coordinates or produce null-position transitions. No prior reviewer connected these two findings.

**Recommendation:** The FLIP animation must not run on filter operations. Introduce a boolean parameter on `setPeople` (or a separate `filterPeople` method) that bypasses the FLIP capture-and-replay path. Filter operations should apply a CSS opacity/dim transition in-place, not a DOM-destructive re-layout.

---

#### M-4 — Frontend State Model Lifecycle Is Entirely Undocumented

**Severity:** Major
**Affected Scope:** Lines 436–438 (Convenções — JSONModel names), lines 301–332 (Map.controller.js), lines 225–298 (OrgChart.js events)

This finding was not raised by any prior stage. The document names three JSONModels: `"mapList"` (home), `"mapModel"` (map page), and `"dialogModel"` (form). No lifecycle rules are documented for any of them. Specifically: when a chip is clicked in OrgChart.js, an `attributeChange` event fires. The Map.controller.js must catch this, call PATCH /attribute, and then decide whether to refresh mapModel. Is mapModel refreshed from the API? Updated locally with the new value? Left stale until the next page load? The answer determines whether the sidebar reflects current chip state and whether the chip shows the correct value after a concurrent edit.

The same question applies to sidebar saves (PUT /people/:id), node additions (POST /maps/:mapId/people), and node deletions (DELETE /people/:id). The document specifies API routes and OrgChart events but never describes how controller state is kept consistent with the API. An AI agent implementing any new feature that involves data mutation will have no authoritative basis for deciding how to update local model state.

**Recommendation:** Add a Model Lifecycle subsection to Map.controller.js documenting: (a) which operations refresh mapModel from API vs update it in-place, (b) how the sidebar stays synchronized with OrgChart chip state, and (c) the optimistic vs pessimistic update strategy.

---

#### M-5 — Frontend Error Handling Strategy Is Undocumented

**Severity:** Major
**Affected Scope:** Lines 436–441 (Convenções — toast(), API response format), lines 170–190 (API Routes), line 303 (Map.controller.js)

This finding was not raised by any prior stage. The document specifies that API responses return `{ error: string }` on failure, and that BaseController provides a `toast()` helper. No pattern is documented for how controllers are expected to handle error responses. Questions left unanswered: Does every API failure show a toast? Which errors are recoverable (retry) vs fatal (navigate away)? Does the sidebar show inline validation errors or bubble them to toast? Is there a global fetch error handler or does each controller catch individually? Does `{ error: string }` from a failed PATCH /attribute roll back the chip UI?

Because this document is the primary reference for an AI code agent implementing new features, the absence of a documented error handling pattern means every new feature will implement error handling differently — some silently swallowing errors, some showing toasts, some crashing.

**Recommendation:** Add an Error Handling subsection to Convenções documenting: (a) `toast()` is the standard mechanism for user-visible API errors; (b) optimistic UI updates are reverted on API failure; (c) fatal errors (network down, 500) trigger a specific error state. Even one sentence per case is sufficient.

---

#### M-6 — The Document's Dual Audience Is Not Designed For and Produces the Contradictions Found by All Prior Stages

**Severity:** Major
**Affected Scope:** Lines 1–8 (document preamble), document-wide

This finding was not named by any prior stage, though all three stages found its symptoms. The document serves two incompatible audiences: (1) a human developer who needs narrative context, rationale, and architectural intent; (2) an AI code agent that needs precision, consistency, zero contradiction, and unambiguous state declarations.

The notes field contradiction (found by all three stages) is a dual-audience failure: a human developer would seek clarification; an AI agent reading "notes campo de texto" as an implemented feature and "ainda não adicionado ao Prisma" as a Phase 2 item will be confused about the authoritative state. The BTP configuration section (flagged by Stage 5 as speculative) is there to give the AI agent context, but it introduces speculative infrastructure as if it were current. The Removed Features section (flagged by Stage 5 as a Nit) exists to inform a human developer about history but signals re-implementation to an AI agent.

Every contradiction found across 72 combined findings is, at root, the document trying to be both a changelog and a machine-readable specification without declaring either as primary.

**Recommendation:** Add a preamble sentence explicitly declaring the document's read model for the AI agent: "Este arquivo é a especificação canônica do estado atual (V0.4). Seções marcadas como Fase 2 ou futura descrevem intenções, não implementações atuais. Claude não deve implementar funcionalidades Fase 2 sem instrução explícita." This single clarification prevents the AI agent from treating Phase 2 items as current behavior.

---

#### M-7 — Dead Schema Column Accumulation Is a Documented Pattern With No Governance

**Severity:** Major
**Affected Scope:** Lines 158–159 (x, y columns), line 161 (sortOrder), line 470 (notes), lines 290–297 (Funcionalidades REMOVIDAS)

Across all three prior stages, five database schema fields have been identified as having no current frontend consumer: x, y (confirmed by Stage 5 and Stage 7), sortOrder (confirmed by Stage 5 and Stage 7), and notes (confirmed by all three stages as a schema column that does not exist despite the UI expecting it — the inverse dead-code problem). Additionally, PATCH /position writes to x and y with no reader.

The document acknowledges this for x/y with the comment "ignorada pelo frontend MVP" but provides no deprecation timeline and no Phase 2 item claiming these columns. sortOrder has no comment at all. The Funcionalidades REMOVIDAS section shows this is a recurring pattern across versions.

Stage 8 elevation: this is not an isolated issue per column — it is an undeclared schema governance policy of "accumulate and annotate, never remove." Each version adds new columns that become orphaned. The schema will continue accruing dead weight unless a policy is explicitly stated.

**Recommendation:** Add a schema governance rule to Convenções: "Columns or endpoints with no frontend consumer in the current version must be either (a) explicitly tagged as reserved with a Phase 2 owner, or (b) removed. Columns tagged as ignored for more than one version are candidates for removal."

---

### Nits

---

#### N-1 — No Fresh-Environment Setup Path — The Document Is Not Self-Sufficient for Onboarding

**Severity:** Nit
**Affected Scope:** Lines 27–39 (Workflow section), line 33 (node_modules junction)

This finding was partially noted in Stage 6 (Comprehension) for the junction but not as a general onboarding gap. The Workflow section describes how to start the servers but assumes the following preconditions without documenting them: V0.3 directory exists on disk (for the node_modules junction), the Prisma migration has been run (schema.prisma → SQLite DB), the SQLite database file exists at the path specified in .env, and npm packages are installed. A developer with only the V0.4 directory — which is the natural state after a git clone or a zip extraction — cannot run the app by following only this document. The QA scripts have no setup instructions (confirmed Stage 6 Comprehension finding).

**Recommendation:** Add a "Setup (primeira vez)" subsection to Workflow with four steps: clone or extract V0.4, create the node_modules junction or run npm install directly, copy `.env.example` to `.env`, and run `npx prisma migrate dev` to create the SQLite database. This is three to five lines and makes the document self-sufficient.

---

#### N-2 — `models.nextEnumValue` Referenced in Two Sections but Specified in Neither

**Severity:** Nit
**Affected Scope:** Line 280 (OrgChart.js Chips: "cycles via models.nextEnumValue"), lines 381–401 (models.js Constantes — function not listed)

Stage 6 (Comprehension) raised this as a Major: the function is referenced but never defined. Stage 8 adds the cross-section dimension: `models.nextEnumValue` is the bridge between the domain enum arrays (STATUS_OPTIONS, PROFILE_OPTIONS, CONTACT_OPTIONS) and the chip cycle behavior. It is the single most-called integration point between OrgChart.js and models.js, yet neither section documents it. Stage 7 found no mention of it in the Critic review. The function is implicitly assumed to exist, accept (attribute, current) parameters, and return the next value with wraparound — but none of this is specified.

Because the function bridges two documented sections (domain constants and chip rendering), its absence creates a gap that two independent reviewers missed because each reviewed its own section and found the reference, but neither was responsible for documenting the function itself.

**Recommendation:** Add a `nextEnumValue(attribute, currentValue)` entry to the models.js Constants subsection specifying: attribute is a key in `{status, profileType, contactQuality, contactQuality2}`, currentValue is the current enum string, and the return value is the next string in the corresponding OPTIONS array (wrapping from last to first).

---

## 3. Cross-Stage Finding Amplification Table

The following table shows how the combined lens changes the severity or meaning of findings already in prior stages:

| Prior Finding | Prior Stage / Severity | Stage 8 Amplification |
|---|---|---|
| No auth on API | Stage 5, Major | Auth deferral requires breaking schema migration; cannot be treated as Phase 2 configuration. Systemic risk compounds with every row inserted. |
| BTP config speculative | Stage 5, Major | Now known to be part of an unresolved architectural fork (Express vs HTML5 App Repo). Not just premature documentation — an undecided design question. |
| Search destructive re-render | Stage 5, Nit → Stage 7, Major | FLIP animation compounds this into a visual failure mode, not only a semantic one. Severity escalates further. |
| notes field blocker | All three stages, Blocker | MVP checklist marks it done. The checklist is now a known-unreliable document surface, not just an isolated contradiction. |
| Export PNG CDN | Stage 5, Major | Also in MVP checklist as done. Confirms the checklist reliability systemic issue (B-2). |
| Dead x/y columns | Stage 5, Major | Pattern repeats with sortOrder. Schema governance policy is absent, not just an isolated oversight. |
| Phase 2 items | Stage 5 (scattered) | Aggregate scope is an unplanned architectural rewrite (B-1) — only visible when all items are read together. |

---

## Severity Summary

| ID | Finding | Severity |
|---|---|---|
| B-1 | Phase 2 is an unrecognized architectural rewrite with no scope estimate | Blocker |
| B-2 | MVP checklist cannot be trusted — two [x] items are functionally broken | Blocker |
| M-1 | Deployment architecture fork unresolved — Express vs HTML5 App Repo mutually exclusive | Major |
| M-2 | User ownership deferral creates compounding data isolation failure | Major |
| M-3 | FLIP animation compounds the destructive search failure | Major |
| M-4 | Frontend state model lifecycle entirely undocumented | Major |
| M-5 | Frontend error handling strategy undocumented | Major |
| M-6 | Dual-audience document design is not declared and produces all prior contradictions | Major |
| M-7 | Dead schema column accumulation is a pattern with no governance policy | Major |
| N-1 | No fresh-environment setup path — document not self-sufficient for onboarding | Nit |
| N-2 | models.nextEnumValue referenced across two sections but specified in neither | Nit |

**New findings at Stage 8: 2 Blocker, 7 Major, 2 Nit**

Combined across all stages: 6+ Blocker, 37+ Major, 22+ Nit
