const { execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');

async function main() {
  if (process.env.VERCEL_ENV !== 'production') {
    console.log('Database initialization skipped outside Vercel production.');
    return;
  }
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error('Production database connection is missing.');
  const env = { ...process.env, DATABASE_URL: url };
  const prisma = new PrismaClient({ datasources: { db: { url } } });
  let initialized;
  try {
    const rows = await prisma.$queryRaw`SELECT to_regclass('public.users') IS NOT NULL AS initialized`;
    initialized = rows[0].initialized;
  } finally {
    await prisma.$disconnect();
  }
  const run = args => execFileSync('npx', args, { env, stdio: 'inherit' });
  if (!initialized) {
    run(['prisma', 'db', 'push', '--skip-generate']);
  }
  run(['prisma', 'db', 'execute', '--file', 'prisma/migrations/202611290001_domain_constraints/migration.sql', '--schema', 'prisma/schema.prisma']);
  const check = new PrismaClient({ datasources: { db: { url } } });
  let count;
  try { count = await check.property.count(); } finally { await check.$disconnect(); }
  if (count === 0) {
    env.ALLOW_SYNTHETIC_SEED = 'true';
    for (const role of ['OWNER', 'BROKER', 'PROSPECTIVE_TENANT', 'ACTIVE_TENANT', 'FACILITY_MANAGER', 'ADMIN']) {
      const key = 'SEED_' + role + '_PASSWORD';
      env[key] = env[key] || randomBytes(32).toString('hex');
    }
    run(['tsx', 'prisma/seed.ts']);
  }
  execFileSync(process.execPath, ['scripts/expand-demo-catalog.cjs'], { env, stdio: 'inherit' });
  console.log('Production database initialization completed.');
}
main().catch(error => { console.error('Database initialization failed:', error.message); process.exitCode = 1; });
