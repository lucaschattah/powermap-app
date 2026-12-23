/**
 * QA Round 1 — API smoke tests (Node.js native fetch, no browser)
 * Tests every backend route relevant to V0.5 changes.
 */
const BASE = "http://localhost:3001/api";

let pass = 0, fail = 0;
const errors = [];

async function req(method, path, body) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(BASE + path, opts);
  const json = await r.json();
  return { status: r.status, body: json };
}

function ok(label, cond, detail) {
  if (cond) {
    console.log("  ✓", label);
    pass++;
  } else {
    console.error("  ✗", label, detail || "");
    fail++;
    errors.push(label);
  }
}

async function run() {
  let mapId, personId, childId;

  // ── §maps: CRUD + tags ─────────────────────────────────────────────
  console.log("\n[§ Maps]");

  // Create map WITH companyName (§9 only removes company from Person, not map)
  let r = await req("POST", "/maps", { name: "QA Map", companyName: "Acme Corp", tags: ["sales", "enterprise"] });
  ok("POST /maps — 201", r.status === 201);
  ok("POST /maps — has id", !!r.body.data?.id);
  ok("POST /maps — tags array returned", Array.isArray(r.body.data?.tags));
  ok("POST /maps — tags content correct", JSON.stringify(r.body.data?.tags) === '["sales","enterprise"]');
  mapId = r.body.data?.id;

  // GET list
  r = await req("GET", "/maps");
  ok("GET /maps — 200", r.status === 200);
  const found = (r.body.data || []).find(m => m.id === mapId);
  ok("GET /maps — created map in list", !!found);
  ok("GET /maps — tags in list item", Array.isArray(found?.tags));

  // GET single
  r = await req("GET", `/maps/${mapId}`);
  ok("GET /maps/:id — 200", r.status === 200);
  ok("GET /maps/:id — tags array", Array.isArray(r.body.data?.tags));
  ok("GET /maps/:id — tags correct", JSON.stringify(r.body.data?.tags) === '["sales","enterprise"]');

  // PUT update tags
  r = await req("PUT", `/maps/${mapId}`, { name: "QA Map Updated", tags: ["updated"] });
  ok("PUT /maps/:id — 200", r.status === 200);
  ok("PUT /maps/:id — tags updated", JSON.stringify(r.body.data?.tags) === '["updated"]');

  // ── §people: CRUD without company ─────────────────────────────────
  console.log("\n[§ People]");

  // Create root person WITHOUT company (§9: company is now optional)
  r = await req("POST", `/maps/${mapId}/people`, {
    name: "Alice CEO",
    role: "CEO",
    status: "mentor",
    profileType: "results",
    contactQuality: "optimal",
    email: "alice@example.com",
  });
  ok("POST /people — 201", r.status === 201);
  ok("POST /people — no company required", !!r.body.data?.id);
  ok("POST /people — company defaults to ''", r.body.data?.company === "");
  personId = r.body.data?.id;

  // Create child
  r = await req("POST", `/maps/${mapId}/people`, {
    name: "Bob VP",
    role: "VP Sales",
    parentId: personId,
  });
  ok("POST /people child — 201", r.status === 201);
  childId = r.body.data?.id;

  // GET map (people ordered by sortOrder)
  r = await req("GET", `/maps/${mapId}`);
  ok("GET /maps/:id — people array", Array.isArray(r.body.data?.people));
  ok("GET /maps/:id — 2 people", r.body.data?.people?.length === 2);

  // PUT person update (notes)
  r = await req("PUT", `/people/${personId}`, { notes: "Key decision maker" });
  ok("PUT /people/:id — 200", r.status === 200);
  ok("PUT /people/:id — notes saved", r.body.data?.notes === "Key decision maker");

  // PATCH attribute
  r = await req("PATCH", `/people/${personId}/attribute`, { attribute: "status", value: "friend" });
  ok("PATCH /attribute — 200", r.status === 200);

  // PATCH attribute — invalid value
  r = await req("PATCH", `/people/${personId}/attribute`, { attribute: "status", value: "INVALID" });
  ok("PATCH /attribute — 400 on invalid value", r.status === 400);

  // PATCH attribute — contactQuality2 set to null (§3 clear)
  r = await req("PATCH", `/people/${personId}/attribute`, { attribute: "contactQuality2", value: "optimal" });
  ok("PATCH contactQuality2 set — 200", r.status === 200);

  // ── §8: Move person (drag & drop backend) ─────────────────────────
  console.log("\n[§ Move Person — §8]");

  // Create a sibling
  const r2 = await req("POST", `/maps/${mapId}/people`, {
    name: "Carol Dir",
    role: "Director",
    parentId: personId,
  });
  const siblingId = r2.body.data?.id;

  // Move childId to position 0 under same parent
  r = await req("PATCH", `/people/${childId}/move`, { newParentId: personId, newIndex: 0 });
  ok("PATCH /move — 200", r.status === 200);
  ok("PATCH /move — returns updated person", !!r.body.data?.id);

  // Move childId to root (newParentId = null)
  r = await req("PATCH", `/people/${childId}/move`, { newParentId: null, newIndex: 0 });
  ok("PATCH /move to root — 200", r.status === 200);

  // ── Cleanup ────────────────────────────────────────────────────────
  console.log("\n[§ Cleanup]");

  r = await req("DELETE", `/maps/${mapId}`);
  ok("DELETE /maps/:id — 200", r.status === 200);

  // Verify deleted
  r = await req("GET", `/maps/${mapId}`);
  ok("GET deleted map — 404", r.status === 404);

  // ── Summary ───────────────────────────────────────────────────────
  console.log(`\n${"─".repeat(50)}`);
  console.log(`Round 1 API: ${pass} passed, ${fail} failed`);
  if (errors.length) console.error("FAILED:", errors.join(", "));
  process.exit(fail > 0 ? 1 : 0);
}

run().catch(err => {
  console.error("FATAL:", err.message);
  process.exit(1);
});
