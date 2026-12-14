'use strict';

/**
 * DATA-API-LOCKDOWN (ADR-050): the app reads and writes PostgreSQL only through the API, as the
 * table owner `postgres` (BYPASSRLS). Supabase's Data API (PostgREST) roles `anon` and
 * `authenticated` still had SELECT on every `public` table, so anyone holding the project's anon
 * key could read data such as `users.password_hash`. This migration:
 * - turns on Row Level Security for every `public` table that has it off (no policies, so only
 *   the owner and BYPASSRLS roles see rows); and
 * - revokes table, sequence and function privileges from `anon` and `authenticated`, now and for
 *   objects that `postgres` creates later.
 * The Supabase roles only exist on Supabase; elsewhere (local, CI) the REVOKE part is skipped.
 */

const API_ROLES = ['anon', 'authenticated'];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `DO $$
         DECLARE
           t record;
         BEGIN
           FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity
           LOOP
             EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
           END LOOP;
         END $$;`,
        { transaction },
      );
      for (const role of API_ROLES) {
        await queryInterface.sequelize.query(
          `DO $$
           BEGIN
             IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN
               REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ${role};
               REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM ${role};
               REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM ${role};
               ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM ${role};
               ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM ${role};
               ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM ${role};
             END IF;
           END $$;`,
          { transaction },
        );
      }
    });
  },

  /**
   * Security hardening is not rolled back: re-opening the Data API would expose the data again.
   * Re-granting, if ever needed, is a separate reviewed migration (ADR-050).
   */
  async down() {},
};
