// Prisma client singleton
const { PrismaClient } = require('@prisma/client');
const { getDatabaseUrl } = require('./dbUrl');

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
