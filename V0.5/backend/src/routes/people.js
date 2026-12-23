// Rotas de pessoas — montadas em /api
// POST   /api/maps/:mapId/people
// PUT    /api/people/:id
// PATCH  /api/people/:id/attribute
// PATCH  /api/people/:id/position
// DELETE /api/people/:id
const express = require('express');
const { prisma } = require('../lib/db');

const router = express.Router();

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Valores válidos por atributo (espelha os enums do schema)
const ENUM_VALUES = {
  status: ['mentor', 'friend', 'neutral', 'opponent', 'enemy'],
  profileType: ['facts', 'emotions', 'results', 'action'],
  contactQuality: ['optimal', 'to_improve', 'some', 'no_contact'],
  contactQuality2: ['optimal', 'to_improve', 'some', 'no_contact'],
};

// Campos de texto que aceitamos em create/update
const TEXT_FIELDS = ['name', 'role', 'company', 'email', 'phone', 'linkedinUrl', 'photoUrl', 'notes'];

function pickPersonData(body) {
  const data = {};
  for (const f of TEXT_FIELDS) {
    if (body[f] !== undefined) data[f] = body[f] === '' ? null : body[f];
  }
  for (const attr of ['status', 'profileType', 'contactQuality']) {
    if (body[attr] !== undefined) {
      if (!ENUM_VALUES[attr].includes(body[attr])) {
        const err = new Error(`Valor inválido para ${attr}: ${body[attr]}`);
        err.status = 400;
        throw err;
      }
      data[attr] = body[attr];
    }
  }
  // contactQuality2 — nullable enum
  if (body.contactQuality2 !== undefined) {
    if (body.contactQuality2 === null || body.contactQuality2 === '') {
      data.contactQuality2 = null;
    } else if (!ENUM_VALUES.contactQuality2.includes(body.contactQuality2)) {
      const err = new Error(`Valor inválido para contactQuality2: ${body.contactQuality2}`);
      err.status = 400;
      throw err;
    } else {
      data.contactQuality2 = body.contactQuality2;
    }
  }
  // x/y position
  if (body.x !== undefined) data.x = parseFloat(body.x) || 0;
  if (body.y !== undefined) data.y = parseFloat(body.y) || 0;

  if (body.parentId !== undefined) data.parentId = body.parentId || null;
  if (body.sortOrder !== undefined) data.sortOrder = Number(body.sortOrder) || 0;
  return data;
}

// POST /api/maps/:mapId/people — adicionar pessoa a um mapa
router.post(
  '/maps/:mapId/people',
  wrap(async (req, res) => {
    const { mapId } = req.params;
    const data = pickPersonData(req.body);

    if (!data.name || !data.role) {
      return res.status(400).json({ error: 'name e role são obrigatórios' });
    }
    // company tem default obrigatório no schema (String não-nulo)
    if (data.company === undefined || data.company === null) data.company = '';

    // sortOrder: coloca no fim se não informado
    if (data.sortOrder === undefined) {
      const count = await prisma.person.count({ where: { mapId } });
      data.sortOrder = count;
    }

    const parentId = data.parentId;
    delete data.parentId;
    const parentConnect = parentId
      ? { parent: { connect: { id: parentId } } }
      : {};
    const person = await prisma.person.create({
      data: { ...data, map: { connect: { id: mapId } }, ...parentConnect },
    });
    res.status(201).json({ data: person });
  })
);

// PUT /api/people/:id — atualizar todos os campos
router.put(
  '/people/:id',
  wrap(async (req, res) => {
    const data = pickPersonData(req.body);
    const parentId = data.parentId;
    delete data.parentId;
    const parentConnect = parentId !== undefined
      ? (parentId ? { parent: { connect: { id: parentId } } } : { parent: { disconnect: true } })
      : {};
    const person = await prisma.person.update({
      where: { id: req.params.id },
      data: { ...data, ...parentConnect },
    });
    res.json({ data: person });
  })
);

// PATCH /api/people/:id/attribute — atualizar 1 atributo (status/profileType/contactQuality/contactQuality2)
router.patch(
  '/people/:id/attribute',
  wrap(async (req, res) => {
    const { attribute, value } = req.body;
    if (!ENUM_VALUES[attribute]) {
      return res.status(400).json({ error: `attribute inválido: ${attribute}` });
    }
    // contactQuality2 aceita null
    if (attribute === 'contactQuality2') {
      const person = await prisma.person.update({
        where: { id: req.params.id },
        data: { contactQuality2: value || null },
      });
      return res.json({ data: person });
    }
    if (!ENUM_VALUES[attribute].includes(value)) {
      return res.status(400).json({ error: `value inválido para ${attribute}: ${value}` });
    }
    const person = await prisma.person.update({
      where: { id: req.params.id },
      data: { [attribute]: value },
    });
    res.json({ data: person });
  })
);

// PATCH /api/people/:id/position — salvar posição de drag (x, y)
router.patch(
  '/people/:id/position',
  wrap(async (req, res) => {
    const x = parseFloat(req.body.x);
    const y = parseFloat(req.body.y);
    if (isNaN(x) || isNaN(y)) {
      return res.status(400).json({ error: 'x e y são obrigatórios e devem ser números' });
    }
    const person = await prisma.person.update({
      where: { id: req.params.id },
      data: { x, y },
    });
    res.json({ data: person });
  })
);

// PATCH /api/people/:id/move — reorder/reparent via drag & drop
router.patch(
  '/people/:id/move',
  wrap(async (req, res) => {
    const { newParentId, newIndex } = req.body;
    const personId = req.params.id;
    const person = await prisma.person.findUnique({ where: { id: personId } });
    if (!person) return res.status(404).json({ error: 'Pessoa não encontrada' });

    // Siblings at the destination parent
    const siblings = await prisma.person.findMany({
      where: {
        mapId: person.mapId,
        parentId: newParentId || null,
        id: { not: personId },
      },
      orderBy: { sortOrder: 'asc' },
    });

    // Insert at newIndex position
    const idx = Math.max(0, Math.min(newIndex, siblings.length));
    siblings.splice(idx, 0, { id: personId });

    // Batch update sortOrder
    await prisma.$transaction(
      siblings.map((p, i) =>
        prisma.person.update({
          where: { id: p.id },
          data: {
            sortOrder: i,
            ...(p.id === personId
              ? { parentId: newParentId || null }
              : {}),
          },
        })
      )
    );

    const updated = await prisma.person.findUnique({ where: { id: personId } });
    res.json({ data: updated });
  })
);

// DELETE /api/people/:id — remover (filhos viram raiz via onDelete:SetNull)
router.delete(
  '/people/:id',
  wrap(async (req, res) => {
    await prisma.person.delete({ where: { id: req.params.id } });
    res.json({ data: { id: req.params.id } });
  })
);

module.exports = router;
