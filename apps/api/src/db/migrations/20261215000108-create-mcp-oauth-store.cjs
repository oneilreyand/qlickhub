'use strict';

/**
 * QLICKHUB-PRODUCT-MCP P1a (ADR-051, DATA-007):
 * Canonical OAuth 2.1 persistence store for `oidc-provider` so authorization codes, grants,
 * interactions, sessions, dynamic client registrations, and hashed access/refresh tokens share state
 * across Vercel serverless instances.
 *
 * Security notes:
 * - Secret token rows (`AccessToken`, `RefreshToken`, `AuthorizationCode`) store SHA-256 digests in
 *   `id` and never persist raw `jti` tokens in `payload`.
 * - Row Level Security is enabled with zero permissive policies and Supabase API roles are revoked
 *   (`ADR-050` / `DATA-007`).
 * - Additive-only per Owner decision (Opsi 1): does not touch `mcp_spike_oidc_store`.
 */
const API_ROLES = ['anon', 'authenticated'];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `CREATE TABLE IF NOT EXISTS public.mcp_oauth_store (
           model VARCHAR(64) NOT NULL,
           id VARCHAR(512) NOT NULL,
           payload JSONB NOT NULL,
           grant_id VARCHAR(512),
           uid VARCHAR(512),
           user_code VARCHAR(512),
           expires_at TIMESTAMPTZ,
           consumed_at TIMESTAMPTZ,
           PRIMARY KEY (model, id)
         );`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_mcp_oauth_store_grant
           ON public.mcp_oauth_store (grant_id) WHERE grant_id IS NOT NULL;`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_mcp_oauth_store_uid
           ON public.mcp_oauth_store (uid) WHERE uid IS NOT NULL;`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_mcp_oauth_store_user_code
           ON public.mcp_oauth_store (user_code) WHERE user_code IS NOT NULL;`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS idx_mcp_oauth_store_expires
           ON public.mcp_oauth_store (expires_at) WHERE expires_at IS NOT NULL;`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE public.mcp_oauth_store ENABLE ROW LEVEL SECURITY;
         REVOKE ALL ON public.mcp_oauth_store FROM PUBLIC;`,
        { transaction },
      );
      for (const role of API_ROLES) {
        await queryInterface.sequelize.query(
          `DO $$
           BEGIN
             IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN
               REVOKE ALL ON public.mcp_oauth_store FROM ${role};
             END IF;
           END $$;`,
          { transaction },
        );
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('DROP TABLE IF EXISTS public.mcp_oauth_store;');
  },
};
