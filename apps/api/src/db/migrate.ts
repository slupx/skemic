import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './index.js';

loadEnv({ path: resolve(process.cwd(), '../../.env') });
loadEnv();

async function runMigrations() {
  const migrationsFolder = resolve(process.cwd(), 'drizzle');
  console.log(`[skemic-api] Running Drizzle migrations from ${migrationsFolder}...`);
  await migrate(db, { migrationsFolder });
  console.log('[skemic-api] Migrations applied successfully.');
  await pool.end();
}

runMigrations().catch((err: unknown) => {
  console.error('[skemic-api] Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
