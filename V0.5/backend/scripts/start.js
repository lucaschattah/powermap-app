// Production entry point (BTP Cloud Foundry): prepare Prisma for PostgreSQL, then start the API
const path = require('path');
const { execFileSync } = require('child_process');
const { getDatabaseUrl } = require('../src/lib/dbUrl');

process.env.DATABASE_URL = getDatabaseUrl();

// Shared database: never let Prisma touch any schema other than ours (e.g. another app's "public")
const expectedSchema = process.env.PG_SCHEMA || 'powermap';
const dbUrl = new URL(process.env.DATABASE_URL);
console.log('[start] DB host=%s db=%s params=%s', dbUrl.hostname, dbUrl.pathname, dbUrl.search);
if (dbUrl.searchParams.get('schema') !== expectedSchema) {
  console.error('[start] ABORT: DATABASE_URL does not target schema "%s"', expectedSchema);
  process.exit(1);
}

const prismaCli = require.resolve('prisma/build/index.js');
const schema = path.join(__dirname, '../prisma/schema.pg.prisma');
const prisma = (...args) => execFileSync(process.execPath, [prismaCli, ...args, `--schema=${schema}`], { stdio: 'inherit' });

prisma('generate');
// No --accept-data-loss: a destructive schema change aborts startup instead of dropping data
prisma('db', 'push', '--skip-generate');

require('../src/index.js');
