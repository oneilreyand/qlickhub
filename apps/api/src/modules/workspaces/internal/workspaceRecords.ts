import { QueryTypes, type Transaction } from 'sequelize';
import { sequelize } from '../../../db/sequelize.js';

const quote = (table: string) => `"${table.replace(/"/g, '""')}"`;

/**
 * Deletes every record of one Workspace, and the Workspace itself (DATA-003, ADR-008).
 *
 * The tables are read from the schema (everything with a `workspace_id`), so a new table is covered
 * without editing a list here. They are deleted in one statement because delivery records refer to
 * each other in circles (a Bug to its Test Result, a retest Run back to the Bug): PostgreSQL checks
 * the foreign keys after the whole statement, when both sides are gone.
 *
 * Tickets go first: their events are append-only and may only disappear together with the ticket.
 */
export async function deleteWorkspaceRecords(
  workspaceId: string,
  transaction: Transaction,
): Promise<void> {
  const bind = [workspaceId];
  await sequelize.query('DELETE FROM support_tickets WHERE workspace_id = $1', {
    bind,
    transaction,
  });

  const tables = await sequelize.query<{ name: string }>(
    `SELECT c.relname AS name
       FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
      WHERE a.attname = 'workspace_id' AND NOT a.attisdropped
        AND c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace
        AND c.relname <> 'ticket_events'
      ORDER BY c.relname`,
    { type: QueryTypes.SELECT, transaction },
  );
  const children = tables.map(
    ({ name }, index) => `d${index} AS (DELETE FROM ${quote(name)} WHERE workspace_id = $1)`,
  );
  await sequelize.query(`WITH ${children.join(',\n')}\nDELETE FROM workspaces WHERE id = $1`, {
    bind,
    transaction,
  });
}
