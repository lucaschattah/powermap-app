// Prisma client singleton + parser do VCAP_SERVICES (BTP PostgreSQL)
const { PrismaClient } = require('@prisma/client');

function getDatabaseUrl() {
  // Local / dev: usa DATABASE_URL do .env
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  // Produção BTP: credenciais vêm de VCAP_SERVICES
  const vcap = JSON.parse(process.env.VCAP_SERVICES || '{}');
  const pg =
    vcap['postgresql-db']?.[0]?.credentials ||
    vcap['postgresql']?.[0]?.credentials;

  if (!pg) throw new Error('PostgreSQL service not bound (VCAP_SERVICES vazio e DATABASE_URL ausente)');

  const sslmode = pg.sslmode || 'require';
  return `postgresql://${pg.username}:${pg.password}@${pg.hostname}:${pg.port}/${pg.dbname}?sslmode=${sslmode}`;
}

// Garante que o Prisma receba a URL resolvida (inclusive quando vinda do VCAP)
process.env.DATABASE_URL = getDatabaseUrl();

// Singleton — evita múltiplas conexões em hot-reload
const globalForPrisma = globalThis;
const prisma =
  globalForPrisma.__prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'production' ? ['error'] : ['error', 'warn'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__prisma = prisma;
}

module.exports = { prisma };
