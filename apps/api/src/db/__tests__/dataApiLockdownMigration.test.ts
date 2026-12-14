import assert from 'node:assert';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, test } from 'node:test';
import { sequelize } from '../sequelize.js';

const require = createRequire(import.meta.url);
const migrationFile = '20261213000107-lock-down-supabase-data-api.cjs';
const migrationPath = [
  path.resolve(process.cwd(), 'src/db/migrations', migrationFile),
  path.resolve(process.cwd(), 'apps/api/src/db/migrations', migrationFile),
].find((candidate) => fs.existsSync(candidate));
if (!migrationPath) throw new Error(`Migration ${migrationFile} not found.`);
const migration = require(migrationPath) as { up: (queryInterface: unknown) => Promise<void> };

/** DATA-API-LOCKDOWN (ADR-050, DATA-007) against PostgreSQL. */
describe('Supabase Data API lockdown migration', () => {
  test('every public table has Row Level Security on after migrations (guards new tables)', async () => {
    const [rows] = await sequelize.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity ORDER BY 1`,
    );
    assert.deepStrictEqual(
      rows,
      [],
      'A new table needs `ALTER TABLE … ENABLE ROW LEVEL SECURITY` in its migration (DATA-007).',
    );
  });

  test('revokes the Supabase API roles from tables, now and for later tables', async () => {
    // Supabase roles do not exist outside Supabase; create stand-ins with Supabase's grants.
    await sequelize.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      END $$;
      GRANT USAGE ON SCHEMA public TO anon, authenticated;
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon, authenticated;
      CREATE TABLE IF NOT EXISTS public.data_api_lockdown_probe_before (id int);
      ALTER TABLE public.data_api_lockdown_probe_before DISABLE ROW LEVEL SECURITY;
    `);
    const canRead = async (role: string, table: string) => {
      const [[row]] = (await sequelize.query(
        `SELECT has_table_privilege('${role}', 'public.${table}', 'SELECT') AS ok`,
      )) as [[{ ok: boolean }], unknown];
      return row.ok;
    };
    assert.strictEqual(await canRead('anon', 'users'), true, 'stand-in grant applied');

    try {
      await migration.up(sequelize.getQueryInterface());

      for (const role of ['anon', 'authenticated']) {
        assert.strictEqual(await canRead(role, 'users'), false, `${role} users`);
        assert.strictEqual(
          await canRead(role, 'data_api_lockdown_probe_before'),
          false,
          `${role} probe`,
        );
      }
      const [[probe]] = (await sequelize.query(
        `SELECT rowsecurity FROM pg_tables WHERE tablename = 'data_api_lockdown_probe_before'`,
      )) as [[{ rowsecurity: boolean }], unknown];
      assert.strictEqual(probe.rowsecurity, true, 'RLS turned on for a table that had it off');

      // A table created later by the same owner no longer gets the API roles' grant.
      await sequelize.query(`CREATE TABLE public.data_api_lockdown_probe_after (id int)`);
      assert.strictEqual(await canRead('anon', 'data_api_lockdown_probe_after'), false);

      // Running it again is harmless.
      await migration.up(sequelize.getQueryInterface());
    } finally {
      await sequelize.query(`
        DROP TABLE IF EXISTS public.data_api_lockdown_probe_before;
        DROP TABLE IF EXISTS public.data_api_lockdown_probe_after;
      `);
    }
  });
});
