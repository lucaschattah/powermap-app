// Middleware central de erros — responde sempre { error: string }
function errorHandler(err, req, res, next) {
  // eslint-disable-line no-unused-vars
  console.error(`[PowerMap] ${req.method} ${req.originalUrl} ->`, err.message);

  // Prisma: registro não encontrado
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Registro não encontrado' });
  }
  // Prisma: violação de FK (ex: mapId/parentId inválido)
  if (err.code === 'P2003') {
    return res.status(400).json({ error: 'Referência inválida (mapId ou parentId inexistente)' });
  }

  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Erro interno do servidor' });
}

module.exports = { errorHandler };
