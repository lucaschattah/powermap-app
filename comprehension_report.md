# Comprehension Review — PowerMap V0.4 CLAUDE.md

Target: `C:\Users\I768906\Desktop\Claude Workspace\Projects\Powermap App\CLAUDE.md`
Stage: 6 (Comprehension Test)

---

## What this proposes

PowerMap V0.4 is a completed MVP web application for SAP sales teams. It lets users create one "power map" per target company, then place contacts on an interactive org chart and tag each contact with three attribute dimensions: relationship type (status), communication profile (profileType), and contact quality (contactQuality / contactQuality2). The document is simultaneously an architecture reference for an AI assistant (Claude Code) and a living spec/changelog for the project. It covers the full stack (SAPUI5 frontend, Node.js/Express backend, Prisma ORM, SQLite in dev, PostgreSQL on BTP in production), and a checklist of what is done versus what remains.

## How the existing system works, per this document

The backend exposes a REST API (CRUD for maps, CRUD + attribute patch + position patch for people) returning `{ data: T }` on success and `{ error: string }` on error. The SAPUI5 frontend has two routes: a Home view (grid of maps) and a Map view (the org chart canvas). The org chart is a custom SAPUI5 control (`OrgChart.js`) that builds a forest (multiple-root tree) using a simplified Reingold-Tilford layout, draws edges as SVG Bézier curves (computing actual card heights in a two-pass render), and animates node moves with a FLIP-style translate technique. Each person card shows a circular photo (or initials avatar), contact details, and four attribute chips that cycle through enums on click. The Map controller wraps this control and adds zoom/pan, a fixed legend overlay, an inline edit sidebar (opened by clicking a card), a toolbar search bar, and a PNG export via html2canvas loaded from CDN.

---

## Findings

### 🔴 BLOCKER

**1. `notes` field — contradictory state between sections**
- Scope: "PersonDialog (Fragment)" vs "Fase 2 — Pendente"
- The PersonDialog section lists `notes campo de texto` as an implemented feature. The Phase 2 pending checklist explicitly states "Notas por pessoa — campo `notes` no schema (ainda não adicionado ao Prisma)." The Prisma schema confirms no `notes` field on `Person`. A cold reader cannot determine whether (a) the notes UI exists but silently discards data, (b) the PersonDialog section is aspirational, or (c) the Phase 2 item is stale. The two sections directly contradict each other.

---

### 🟡 MAJOR

**2. `PATCH /api/people/:id/attribute` — no request body schema**
- Scope: "API Routes (V0.4) > People"
- The endpoint is documented as "Atualizar 1 atributo" but never specifies the request body. The OrgChart section implies body is `{ attribute: string, value: string }` from the `attributeChange` event parameters, but this connection is never made explicit.

**3. `V0.4/node_modules` symlink junction — no setup instructions for fresh environment**
- Scope: "Workflow > node_modules (V0.4)"
- The document states V0.4 uses a symbolic junction to `V0.3/node_modules` but does not say how to create it, what command to run (Windows vs macOS/Linux), or what happens if V0.3 is absent. A developer with only V0.4 has no documented recovery path.

**4. `models.nextEnumValue(attribute, current)` — referenced but never defined**
- Scope: "OrgChart.js > Chips (Attribute Bar)"
- The function is referenced as if it exists in `model/models.js`, but the models.js section documents only constants and `API_BASE`. The function signature, wrap-around cycling logic, and return type are not described anywhere.

**5. `html2canvas` — CDN source and version unspecified**
- Scope: "Map.controller.js > Export PNG", "Stack > Frontend"
- Loaded via CDN but no URL, pinned version, or integrity hash is provided. Phase 2 acknowledges BTP CSP may block it, making this a known risk with no actionable mitigation documented.

---

### 🟢 NIT

**6. "Bézier xyflow algorithm" — unclear whether xyflow is a dependency**
- "xyflow" (react-flow) is a proprietary React library. The heading implies the algorithm was borrowed from xyflow but it is ambiguous whether this is an actual npm import or only credits mathematical inspiration.

**7. FLIP acronym not expanded**
- "FLIP" (First, Last, Invert, Play) is never expanded or linked. Description of mechanics is adequate but naming requires assumed knowledge.

**8. Reingold-Tilford "simplificado" — simplifications unspecified**
- Labelled "simplified" with no explanation of what was omitted (subtree centering, crossing reduction, minimum-width). A reader familiar with the full algorithm may incorrectly anticipate removed behaviors.

**9. `x/y` position fields and `PATCH /position` described as ignored — no rationale**
- "ignorado pelo frontend MVP" appears three times without a Phase 2 item justifying why the endpoint was built or what it is for.

**10. XSUAA and "HTML5 Application Repository" undefined**
- Phase 2 items referencing SAP BTP-specific services with no definition or context.

**11. `BaseController` — only method names listed, no signatures**
- Lists `getRouter`, `getModel`, `i18n()`, `toast()` with no signatures or behavior description.

**12. QA Playwright — no prerequisite installation or seed instructions**
- No instruction on installing Playwright, required Node version, or how to seed the database for `qa-v04.js`.
