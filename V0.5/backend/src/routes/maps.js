// Rotas /api/maps — CRUD de PowerMaps
const express = require('express');
const { prisma } = require('../lib/db');

const router = express.Router();

// Helper: parse tags JSON string → array
function parseTags(raw) {
  try { return JSON.parse(raw || '[]'); } catch (e) { return []; }
}

// Wrapper async para encaminhar erros ao errorHandler
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// GET /api/maps — listar todos (com contagem + thumbnail de pessoas)
router.get(
  '/',
  wrap(async (req, res) => {
    const maps = await prisma.powerMap.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { people: true } },
        people: {
          select: { id: true, name: true, status: true, photoUrl: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    const data = maps.map((m) => {
      const statusCounts = {};
      m.people.forEach((p) => {
        statusCounts[p.status] = (statusCounts[p.status] || 0) + 1;
      });
      return {
        id: m.id,
        name: m.name,
        companyName: m.companyName,
        description: m.description,
        tags: parseTags(m.tags),
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
        peopleCount: m._count.people,
        topPeople: m.people.slice(0, 5),
        statusCounts,
      };
    });
    res.json({ data });
  })
);

// POST /api/maps — criar
router.post(
  '/',
  wrap(async (req, res) => {
    const { name, companyName, description, tags } = req.body;
    if (!name || !companyName) {
      return res.status(400).json({ error: 'name e companyName são obrigatórios' });
    }
    const map = await prisma.powerMap.create({
      data: {
        name,
        companyName,
        description: description || null,
        tags: JSON.stringify(Array.isArray(tags) ? tags : []),
      },
    });
    res.status(201).json({ data: { ...map, tags: parseTags(map.tags) } });
  })
);

// GET /api/maps/:id — buscar + pessoas
router.get(
  '/:id',
  wrap(async (req, res) => {
    const map = await prisma.powerMap.findUnique({
      where: { id: req.params.id },
      include: { people: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!map) return res.status(404).json({ error: 'Mapa não encontrado' });
    res.json({ data: { ...map, tags: parseTags(map.tags) } });
  })
);

// PUT /api/maps/:id — atualizar
router.put(
  '/:id',
  wrap(async (req, res) => {
    const { name, companyName, description, tags } = req.body;
    const map = await prisma.powerMap.update({
      where: { id: req.params.id },
      data: {
        ...(name !== undefined && { name }),
        ...(companyName !== undefined && { companyName }),
        ...(description !== undefined && { description }),
        ...(tags !== undefined && { tags: JSON.stringify(Array.isArray(tags) ? tags : []) }),
      },
    });
    res.json({ data: { ...map, tags: parseTags(map.tags) } });
  })
);

// DELETE /api/maps/:id — deletar (cascade em people)
router.delete(
  '/:id',
  wrap(async (req, res) => {
    await prisma.powerMap.delete({ where: { id: req.params.id } });
    res.json({ data: { id: req.params.id } });
  })
);

module.exports = router;
