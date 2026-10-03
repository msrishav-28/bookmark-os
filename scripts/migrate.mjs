import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
if(!process.env.DATABASE_URL) { console.error('DATABASE_URL is missing. Set it privately in .env.local.'); process.exit(1); }
const sql=neon(process.env.DATABASE_URL);
const source=await readFile(new URL('../schema.sql',import.meta.url),'utf8');
const checksum=createHash('sha256').update(source).digest('hex');
try {
  const ledger=await sql`SELECT to_regclass('public.schema_versions') AS table_name,to_regclass('public.users') AS users_table`;
  if(!ledger[0].table_name && ledger[0].users_table) throw new Error('Existing unversioned database detected. Nothing changed. Back up and review its structure before continuing.');
  if(ledger[0].table_name) {
    const applied=await sql`SELECT checksum FROM schema_versions WHERE version=1`;
    if(applied[0]) {
      if(applied[0].checksum!==checksum) throw new Error('The applied baseline differs from schema.sql. Add a numbered change instead of replacing an applied baseline.');
      console.log('Database is already at version 1. No changes.'); process.exit(0);
    }
  }
  // The baseline contains plain DDL only, without procedural bodies or semicolons inside literals.
  const statements=source.split(';').map(s=>s.trim()).filter(Boolean);
  await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(73102844)`,
    sql`CREATE TABLE IF NOT EXISTS schema_versions(version INTEGER PRIMARY KEY,checksum TEXT NOT NULL,applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`,
    ...statements.map(statement=>sql(statement)),
    sql`INSERT INTO schema_versions(version,checksum) VALUES (1,${checksum})`,
  ]);
  console.log('Database version 1 installed successfully.');
} catch(error) {
  const message=error instanceof Error && /Existing unversioned|applied baseline/.test(error.message)?error.message:'Database setup failed. No partial baseline was committed. Check connection, extension permissions, and server logs.';
  console.error(message); process.exitCode=1;
}
