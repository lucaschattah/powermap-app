// Resolves the Prisma DATABASE_URL: bound BTP PostgreSQL (VCAP_SERVICES) first, else .env locally
const fs = require('fs');
const os = require('os');
const path = require('path');

function getDatabaseUrl() {
  let vcap;
  try {
    vcap = JSON.parse(process.env.VCAP_SERVICES || '{}');
  } catch (e) {
    throw new Error('VCAP_SERVICES contém JSON inválido — verificar service binding no BTP');
  }
  const pg = vcap['postgresql-db']?.[0]?.credentials || vcap['postgresql']?.[0]?.credentials;

  // CF injects a bare DATABASE_URL (no schema) for bound DBs, so it must not win over VCAP
  if (!pg) {
    if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
    throw new Error('PostgreSQL service not bound (VCAP_SERVICES vazio e DATABASE_URL ausente)');
  }

  // Shared instance: PowerMap tables live in their own PG schema, isolated from other apps
  const params = new URLSearchParams({
    schema: process.env.PG_SCHEMA || 'powermap',
    connection_limit: process.env.PG_CONNECTION_LIMIT || '3',
    sslmode: 'require',
  });
  if (pg.sslrootcert) {
    const certPath = path.join(os.tmpdir(), 'pg-root.crt');
    fs.writeFileSync(certPath, pg.sslrootcert);
    params.set('sslcert', certPath);
  }

  const user = encodeURIComponent(pg.username);
  const pass = encodeURIComponent(pg.password);
  return `postgresql://${user}:${pass}@${pg.hostname}:${pg.port}/${pg.dbname}?${params}`;
}

module.exports = { getDatabaseUrl };
