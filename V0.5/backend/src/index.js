// PowerMap — Express entry point
// Serve webapp/dist (SPA) + rotas /api
require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');

const mapsRouter = require('./routes/maps');
const peopleRouter = require('./routes/people');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Health check (BTP)
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Only the approuter knows this token; blocks direct hits on the backend route
const INTERNAL_TOKEN = process.env.BACKEND_INTERNAL_TOKEN;
if (INTERNAL_TOKEN) {
  const crypto = require('crypto');
  const expected = Buffer.from(INTERNAL_TOKEN);
  app.use((req, res, next) => {
    const got = Buffer.from(String(req.headers['x-internal-token'] || ''));
    if (got.length === expected.length && crypto.timingSafeEqual(got, expected)) return next();
    res.status(403).send('Forbidden');
  });
}

// API
app.use('/api/maps', mapsRouter);
app.use('/api', peopleRouter);

// Estáticos do build SAPUI5
const distDir = process.env.WEBAPP_DIST
  ? path.resolve(process.env.WEBAPP_DIST)
  : path.join(__dirname, '../../webapp/dist');

app.use(express.static(distDir));

// SPA fallback — qualquer rota não-API devolve o index.html
app.get(/^(?!\/api).+/, (req, res) => {
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) res.status(404).json({ error: 'Frontend não buildado. Rode: npm run build' });
  });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`[PowerMap] API ouvindo em http://localhost:${PORT}`);
  console.log(`[PowerMap] Servindo estáticos de: ${distDir}`);
});

module.exports = app;
