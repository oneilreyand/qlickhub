import { createHash } from 'node:crypto';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../../db/sequelize.js';

/**
 * QLICKHUB-PRODUCT-MCP P1a (ADR-051, DATA-007):
 * oidc-provider PostgreSQL adapter backed by `public.mcp_oauth_store` (RLS enabled).
 *
 * Security invariants:
 * - Secret bearer/code models (`AccessToken`, `RefreshToken`, `AuthorizationCode`) use SHA-256
 *   digests for `id`, strip raw `jti` from persisted JSONB `payload` (restoring it in memory on
 *   `find`), and disable Sequelize SQL logging so opaque tokens never land in DB rows or logs.
 * - Expired rows (`expires_at <= now()`) are pruned boundedly on `upsert` (`LIMIT 50 FOR UPDATE
 *   SKIP LOCKED`) and on demand via `purgeExpired()`.
 */
type Payload = Record<string, unknown> & {
  grantId?: string;
  uid?: string;
  userCode?: string;
  consumed?: unknown;
  jti?: string;
};

const HASHED_ID_MODELS = new Set(['AccessToken', 'RefreshToken', 'AuthorizationCode']);
const CLEANUP_BATCH_SIZE = 50;

export function hashOidcStorageId(model: string, id: string): string {
  if (!HASHED_ID_MODELS.has(model)) return id;
  return `sha256:${createHash('sha256').update(`${model}:${id}`).digest('hex')}`;
}

function sanitizePersistedPayload(model: string, payload: Payload): Payload {
  if (!HASHED_ID_MODELS.has(model) || !('jti' in payload)) return payload;
  const copy = { ...payload };
  delete copy.jti;
  return copy;
}

export class McpOidcPostgresAdapter {
  constructor(private readonly model: string) {}

  private storageId(id: string): string {
    return hashOidcStorageId(this.model, id);
  }

  async upsert(id: string, payload: Payload, expiresIn?: number): Promise<void> {
    const persisted = sanitizePersistedPayload(this.model, payload);
    const storageId = this.storageId(id);
    await sequelize.query(
      `INSERT INTO public.mcp_oauth_store (model, id, payload, grant_id, uid, user_code, expires_at)
       VALUES (:model, :id, CAST(:payload AS JSONB), :grantId, :uid, :userCode,
               CASE WHEN CAST(:expiresIn AS INTEGER) IS NULL THEN NULL
                    ELSE now() + make_interval(secs => CAST(:expiresIn AS INTEGER)) END)
       ON CONFLICT (model, id) DO UPDATE SET payload = EXCLUDED.payload, grant_id = EXCLUDED.grant_id,
         uid = EXCLUDED.uid, user_code = EXCLUDED.user_code, expires_at = EXCLUDED.expires_at`,
      {
        logging: false,
        replacements: {
          model: this.model,
          id: storageId,
          payload: JSON.stringify(persisted),
          grantId: payload.grantId ?? null,
          uid: payload.uid ?? null,
          userCode: payload.userCode ?? null,
          expiresIn: expiresIn ?? null,
        },
      },
    );
    await McpOidcPostgresAdapter.purgeExpiredBatch(this.model, storageId);
  }

  private async findWhere(
    column: 'id' | 'uid' | 'user_code',
    value: string,
    rawId?: string,
  ): Promise<Payload | undefined> {
    const rows = await sequelize.query<{ payload: Payload; consumed_at: Date | null }>(
      `SELECT payload, consumed_at FROM public.mcp_oauth_store
        WHERE model = :model AND ${column} = :value AND (expires_at IS NULL OR expires_at > now())
        LIMIT 1`,
      { type: QueryTypes.SELECT, logging: false, replacements: { model: this.model, value } },
    );
    const row = rows[0];
    if (!row) return undefined;
    const base =
      rawId && HASHED_ID_MODELS.has(this.model) ? { ...row.payload, jti: rawId } : row.payload;
    return row.consumed_at
      ? { ...base, consumed: Math.floor(row.consumed_at.getTime() / 1000) }
      : base;
  }

  find(id: string) {
    return this.findWhere('id', this.storageId(id), id);
  }

  findByUid(uid: string) {
    return this.findWhere('uid', uid);
  }

  findByUserCode(userCode: string) {
    return this.findWhere('user_code', userCode);
  }

  async consume(id: string): Promise<void> {
    await sequelize.query(
      `UPDATE public.mcp_oauth_store SET consumed_at = now() WHERE model = :model AND id = :id`,
      { logging: false, replacements: { model: this.model, id: this.storageId(id) } },
    );
  }

  async destroy(id: string): Promise<void> {
    await sequelize.query(`DELETE FROM public.mcp_oauth_store WHERE model = :model AND id = :id`, {
      logging: false,
      replacements: { model: this.model, id: this.storageId(id) },
    });
  }

  async revokeByGrantId(grantId: string): Promise<void> {
    await sequelize.query(`DELETE FROM public.mcp_oauth_store WHERE grant_id = :grantId`, {
      logging: false,
      replacements: { grantId },
    });
  }

  private static async purgeExpiredBatch(excludeModel: string, excludeId: string): Promise<void> {
    await sequelize.query(
      `WITH expired AS (
         SELECT model, id FROM public.mcp_oauth_store
          WHERE expires_at IS NOT NULL
            AND expires_at <= now()
            AND NOT (model = :excludeModel AND id = :excludeId)
          ORDER BY expires_at, model, id
          LIMIT :batchSize
          FOR UPDATE SKIP LOCKED
       )
       DELETE FROM public.mcp_oauth_store s
       USING expired e
       WHERE s.model = e.model AND s.id = e.id AND s.expires_at <= now()`,
      {
        logging: false,
        replacements: { excludeModel, excludeId, batchSize: CLEANUP_BATCH_SIZE },
      },
    );
  }

  static async listGrantsByAccount(
    accountId: string,
    limit = 100,
  ): Promise<Array<{ id: string; payload: Payload; expiresAt: Date | null }>> {
    return sequelize.query<{ id: string; payload: Payload; expiresAt: Date | null }>(
      `SELECT id, payload, expires_at AS "expiresAt"
         FROM public.mcp_oauth_store
        WHERE model = 'Grant'
          AND payload->>'accountId' = :accountId
          AND (expires_at IS NULL OR expires_at > now())
        ORDER BY expires_at DESC NULLS LAST, id ASC
        LIMIT :limit`,
      { type: QueryTypes.SELECT, logging: false, replacements: { accountId, limit } },
    );
  }

  static async purgeExpired(): Promise<number> {
    const [, meta] = await sequelize.query(
      `DELETE FROM public.mcp_oauth_store WHERE expires_at IS NOT NULL AND expires_at <= now()`,
      { logging: false },
    );
    return (meta as { rowCount?: number } | undefined)?.rowCount ?? 0;
  }
}
