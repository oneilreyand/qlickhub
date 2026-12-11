'use strict';

/**
 * USER-TICKETS TK-P1 (ADR-049): a `support` Workspace role, user tickets with an append-only
 * event history, and the ticket ↔ bug link plus the "Perbaikan production" Feature marker that
 * TK-P2 uses (kept in this one migration so Production runs one schema change for the Feature).
 */

const metadataShape = (targetRoles) => `
  (
    event_type IN ('password_reset_completed', 'password_changed')
    AND metadata_json ? 'revokedSessionCount'
    AND (metadata_json - 'revokedSessionCount') = '{}'::jsonb
    AND jsonb_typeof(metadata_json -> 'revokedSessionCount') = 'number'
    AND (metadata_json ->> 'revokedSessionCount') ~ '^[0-9]+$'
  )
  OR (
    event_type = 'member_password_reset'
    AND metadata_json ?& ARRAY['revokedSessionCount', 'actorWorkspaceRole', 'targetWorkspaceRole']
    AND (metadata_json - ARRAY['revokedSessionCount', 'actorWorkspaceRole', 'targetWorkspaceRole']) = '{}'::jsonb
    AND jsonb_typeof(metadata_json -> 'revokedSessionCount') = 'number'
    AND (metadata_json ->> 'revokedSessionCount') ~ '^[0-9]+$'
    AND COALESCE(metadata_json ->> 'actorWorkspaceRole' IN ('owner', 'admin'), false)
    AND COALESCE(metadata_json ->> 'targetWorkspaceRole' IN (${targetRoles}), false)
  )`;

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const { sequelize } = queryInterface;
    // ADD VALUE cannot run inside a transaction block that later uses the value; run it alone.
    await sequelize.query(
      `ALTER TYPE "enum_workspace_members_role" ADD VALUE IF NOT EXISTS 'support';`,
    );

    await sequelize.transaction(async (transaction) => {
      await sequelize.query(
        `ALTER TABLE auth_security_events
           DROP CONSTRAINT ck_auth_security_events_metadata_shape,
           ADD CONSTRAINT ck_auth_security_events_metadata_shape CHECK (${metadataShape(
             "'owner', 'admin', 'po', 'dev', 'qa', 'support'",
           )});`,
        { transaction },
      );

      await sequelize.query(
        `CREATE TABLE support_tickets (
           id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
           workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
           number integer NOT NULL CHECK (number > 0),
           title varchar(255) NOT NULL CHECK (length(btrim(title)) > 0),
           description text NOT NULL CHECK (length(btrim(description)) > 0),
           severity varchar(16) NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
           channel varchar(16) NOT NULL
             CHECK (channel IN ('whatsapp', 'email', 'phone', 'in_app', 'other')),
           received_at timestamptz NOT NULL,
           reporter_name varchar(255) NOT NULL CHECK (length(btrim(reporter_name)) > 0),
           customer_ref varchar(255) CHECK (customer_ref IS NULL OR length(btrim(customer_ref)) > 0),
           status varchar(24) NOT NULL DEFAULT 'new'
             CHECK (status IN ('new', 'in_review', 'waiting_on_user', 'in_progress', 'resolved', 'closed')),
           close_reason text,
           external_ref varchar(255),
           created_by uuid NOT NULL,
           created_at timestamptz NOT NULL DEFAULT now(),
           updated_at timestamptz NOT NULL DEFAULT now(),
           CONSTRAINT uq_support_tickets_number UNIQUE (workspace_id, number),
           CONSTRAINT uq_support_tickets_workspace_id UNIQUE (workspace_id, id),
           CONSTRAINT uq_support_tickets_external_ref UNIQUE (workspace_id, external_ref),
           CONSTRAINT ck_support_tickets_close_reason CHECK (
             (status = 'closed' AND close_reason IS NOT NULL AND length(btrim(close_reason)) > 0)
             OR (status <> 'closed' AND close_reason IS NULL)
           ),
           CONSTRAINT fk_support_tickets_creator FOREIGN KEY (workspace_id, created_by)
             REFERENCES workspace_members(workspace_id, user_id) ON DELETE RESTRICT ON UPDATE CASCADE
         );
         CREATE INDEX idx_support_tickets_workspace_status
           ON support_tickets (workspace_id, status, received_at);

         CREATE TABLE ticket_events (
           id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
           workspace_id uuid NOT NULL,
           ticket_id uuid NOT NULL,
           actor_id uuid NOT NULL,
           type varchar(24) NOT NULL
             CHECK (type IN ('created', 'status_changed', 'note', 'reply', 'linked_bug', 'unlinked_bug')),
           payload_json jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload_json) = 'object'),
           created_at timestamptz NOT NULL DEFAULT now(),
           CONSTRAINT fk_ticket_events_ticket FOREIGN KEY (workspace_id, ticket_id)
             REFERENCES support_tickets(workspace_id, id) ON DELETE CASCADE,
           CONSTRAINT fk_ticket_events_actor FOREIGN KEY (workspace_id, actor_id)
             REFERENCES workspace_members(workspace_id, user_id) ON DELETE RESTRICT ON UPDATE CASCADE
         );
         CREATE INDEX idx_ticket_events_ticket ON ticket_events (ticket_id, created_at);

         -- ticket_events is append-only (AC-4.1, AC-6.1).
         CREATE FUNCTION ticket_events_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
         BEGIN
           RAISE EXCEPTION 'ticket_events is append-only';
         END;
         $$;
         CREATE TRIGGER trg_ticket_events_append_only
           BEFORE UPDATE OR DELETE ON ticket_events
           FOR EACH ROW WHEN (pg_trigger_depth() = 0)
           EXECUTE FUNCTION ticket_events_append_only();

         CREATE TABLE ticket_bug_links (
           workspace_id uuid NOT NULL,
           ticket_id uuid NOT NULL,
           bug_id uuid NOT NULL,
           linked_by uuid NOT NULL,
           linked_at timestamptz NOT NULL DEFAULT now(),
           PRIMARY KEY (ticket_id, bug_id),
           CONSTRAINT fk_ticket_bug_links_ticket FOREIGN KEY (workspace_id, ticket_id)
             REFERENCES support_tickets(workspace_id, id) ON DELETE CASCADE,
           CONSTRAINT fk_ticket_bug_links_bug FOREIGN KEY (workspace_id, bug_id)
             REFERENCES bugs(workspace_id, id) ON DELETE CASCADE,
           CONSTRAINT fk_ticket_bug_links_linker FOREIGN KEY (workspace_id, linked_by)
             REFERENCES workspace_members(workspace_id, user_id) ON DELETE RESTRICT ON UPDATE CASCADE
         );
         CREATE INDEX idx_ticket_bug_links_bug ON ticket_bug_links (bug_id);

         ALTER TABLE tasks ADD COLUMN system_kind varchar(32)
           CHECK (system_kind IS NULL OR system_kind = 'production_fixes');
         CREATE UNIQUE INDEX uq_tasks_workspace_system_kind
           ON tasks (workspace_id, system_kind) WHERE system_kind IS NOT NULL;`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      const [[blocking]] = await sequelize.query(
        `SELECT
           (SELECT COUNT(*)::int FROM support_tickets) AS tickets,
           (SELECT COUNT(*)::int FROM workspace_members WHERE role::text = 'support') AS members,
           (SELECT COUNT(*)::int FROM tasks WHERE system_kind IS NOT NULL) AS tasks;`,
        { transaction },
      );
      if (blocking.tickets > 0 || blocking.members > 0 || blocking.tasks > 0) {
        throw new Error(
          `Refusing to roll back USER-TICKETS: ${blocking.tickets} ticket(s), ${blocking.members} support member(s), ` +
            `${blocking.tasks} system Feature(s) exist. Export and remove them first.`,
        );
      }
      await sequelize.query(
        `DROP INDEX uq_tasks_workspace_system_kind;
         ALTER TABLE tasks DROP COLUMN system_kind;
         DROP TABLE ticket_bug_links;
         DROP TABLE ticket_events;
         DROP FUNCTION ticket_events_append_only();
         DROP TABLE support_tickets;
         ALTER TABLE auth_security_events
           DROP CONSTRAINT ck_auth_security_events_metadata_shape,
           ADD CONSTRAINT ck_auth_security_events_metadata_shape CHECK (${metadataShape(
             "'owner', 'admin', 'po', 'dev', 'qa'",
           )});`,
        { transaction },
      );
      // PostgreSQL cannot drop an enum value; 'support' stays in enum_workspace_members_role
      // unused, which the down check above guarantees.
    });
  },
};
