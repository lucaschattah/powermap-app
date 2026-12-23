// QA mock backend — NÃO faz parte do app (fora de V0.1).
// Reimplementa /api em memória para hostear o PowerMap localmente sem PostgreSQL.
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");

const app = express();
app.use(cors());
app.use(express.json());

/** @type {Map<string, any>} */
const maps = new Map();
/** @type {Map<string, any>} */
const people = new Map();

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// seed: 1 mapa de exemplo
(function seed() {
  const mId = uid();
  maps.set(mId, {
    id: mId,
    name: "Conta Acme — Diretoria",
    companyName: "Acme Corp",
    description: "Mapa de exemplo (seed QA)",
    createdAt: now(),
    updatedAt: now(),
  });
})();

app.get("/health", (req, res) => res.json({ status: "ok" }));

// ===== Maps =====
app.get("/api/maps", (req, res) => {
  const data = [...maps.values()]
    .map((m) => ({
      ...m,
      peopleCount: [...people.values()].filter((p) => p.mapId === m.id).length,
    }))
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  res.json({ data });
});

app.post("/api/maps", (req, res) => {
  const { name, companyName, description } = req.body;
  if (!name || !companyName)
    return res.status(400).json({ error: "name e companyName são obrigatórios" });
  const m = { id: uid(), name, companyName, description: description || null, createdAt: now(), updatedAt: now() };
  maps.set(m.id, m);
  res.status(201).json({ data: m });
});

app.get("/api/maps/:id", (req, res) => {
  const m = maps.get(req.params.id);
  if (!m) return res.status(404).json({ error: "Mapa não encontrado" });
  const ppl = [...people.values()]
    .filter((p) => p.mapId === m.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  res.json({ data: { ...m, people: ppl } });
});

app.put("/api/maps/:id", (req, res) => {
  const m = maps.get(req.params.id);
  if (!m) return res.status(404).json({ error: "Mapa não encontrado" });
  Object.assign(m, req.body, { updatedAt: now() });
  res.json({ data: m });
});

app.delete("/api/maps/:id", (req, res) => {
  maps.delete(req.params.id);
  [...people.values()].forEach((p) => {
    if (p.mapId === req.params.id) people.delete(p.id);
  });
  res.json({ data: { id: req.params.id } });
});

// ===== People =====
const TEXT = ["name", "role", "company", "email", "phone", "linkedinUrl", "photoUrl", "notes"];
const ENUMS = {
  status: ["mentor", "friend", "neutral", "opponent", "enemy"],
  profileType: ["facts", "emotions", "results", "action"],
  contactQuality: ["optimal", "to_improve", "some", "no_contact"],
};

function pick(body) {
  const d = {};
  TEXT.forEach((f) => { if (body[f] !== undefined) d[f] = body[f] === "" ? null : body[f]; });
  Object.keys(ENUMS).forEach((a) => { if (body[a] !== undefined) d[a] = body[a]; });
  if (body.parentId !== undefined) d.parentId = body.parentId || null;
  if (body.sortOrder !== undefined) d.sortOrder = Number(body.sortOrder) || 0;
  return d;
}

app.post("/api/maps/:mapId/people", (req, res) => {
  const d = pick(req.body);
  if (!d.name || !d.role) return res.status(400).json({ error: "name e role são obrigatórios" });
  const count = [...people.values()].filter((p) => p.mapId === req.params.mapId).length;
  const p = {
    id: uid(), mapId: req.params.mapId, parentId: d.parentId || null,
    name: d.name, role: d.role, company: d.company || "",
    email: d.email || null, phone: d.phone || null, linkedinUrl: d.linkedinUrl || null, photoUrl: d.photoUrl || null,
    status: d.status || "neutral", profileType: d.profileType || "facts", contactQuality: d.contactQuality || "no_contact",
    sortOrder: d.sortOrder !== undefined ? d.sortOrder : count, createdAt: now(), updatedAt: now(),
  };
  people.set(p.id, p);
  res.status(201).json({ data: p });
});

app.put("/api/people/:id", (req, res) => {
  const p = people.get(req.params.id);
  if (!p) return res.status(404).json({ error: "Pessoa não encontrada" });
  Object.assign(p, pick(req.body), { updatedAt: now() });
  res.json({ data: p });
});

app.patch("/api/people/:id/attribute", (req, res) => {
  const p = people.get(req.params.id);
  if (!p) return res.status(404).json({ error: "Pessoa não encontrada" });
  const { attribute, value } = req.body;
  if (!ENUMS[attribute] || !ENUMS[attribute].includes(value))
    return res.status(400).json({ error: "atributo/valor inválido" });
  p[attribute] = value; p.updatedAt = now();
  res.json({ data: p });
});

app.delete("/api/people/:id", (req, res) => {
  const p = people.get(req.params.id);
  if (p) {
    [...people.values()].forEach((c) => { if (c.parentId === p.id) c.parentId = null; });
    people.delete(p.id);
  }
  res.json({ data: { id: req.params.id } });
});

const PORT = 3001;
app.listen(PORT, () => console.log(`[QA-mock] API em http://localhost:${PORT}`));
