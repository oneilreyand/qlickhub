'use strict';

/**
 * BUG-SOURCES BI-P1 (ADR-048): every Bug records where it came from, Developers may log their own
 * findings for QA triage, and a production Bug may reference the approved release decision it was
 * found after. Additive except for relaxing NOT NULL on requirement_id / assignee_id, which a
 * conditional CHECK now guards.
 */

const PREVIOUS_STATUSES = "'open', 'in_progress', 'resolved', 'verified', 'reopened'";
const STATUSES = `${PREVIOUS_STATUSES}, 'needs_triage', 'rejected'`;
const PREVIOUS_ACTIONS =
  "'bug_created', 'bug_assigned', 'bug_updated', 'bug_work_started', 'bug_resolved', 'bug_reopened', 'bug_verified'";
const ACTIONS = `${PREVIOUS_ACTIONS}, 'bug_triaged'`;

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      const add = (column, definition) =>
        queryInterface.addColumn('bugs', column, definition, { transaction });

      await add('source', { type: Sequelize.STRING(32), allowNull: true });
      await sequelize.query(
        `UPDATE bugs
            SET source = CASE WHEN environment = 'production' THEN 'production' ELSE 'qa_test' END
          WHERE source IS NULL;`,
        { transaction },
      );
      await sequelize.query(`ALTER TABLE bugs ALTER COLUMN source SET NOT NULL;`, { transaction });
      await sequelize.query(`ALTER TABLE bugs ALTER COLUMN source SET DEFAULT 'qa_test';`, {
        transaction,
      });

      await add('release_id', { type: Sequelize.UUID, allowNull: true });
      await add('triage_outcome', { type: Sequelize.STRING(32), allowNull: true });
      await add('duplicate_of_bug_id', { type: Sequelize.UUID, allowNull: true });
      await add('triage_note', { type: Sequelize.TEXT, allowNull: true });
      await add('triaged_by', { type: Sequelize.UUID, allowNull: true });
      await add('triaged_at', { type: Sequelize.DATE, allowNull: true });

      await sequelize.query(
        `ALTER TABLE bugs
           ALTER COLUMN requirement_id DROP NOT NULL,
           ALTER COLUMN assignee_id DROP NOT NULL,
           DROP CONSTRAINT ck_bugs_status,
           DROP CONSTRAINT ck_bugs_lifecycle_timestamps,
           ADD CONSTRAINT ck_bugs_status CHECK (status IN (${STATUSES})),
           ADD CONSTRAINT ck_bugs_lifecycle_timestamps CHECK (
             (status IN ('open', 'in_progress', 'reopened', 'needs_triage', 'rejected')
               AND resolved_at IS NULL AND verified_at IS NULL)
             OR (status = 'resolved' AND resolved_at IS NOT NULL AND verified_at IS NULL)
             OR (status = 'verified' AND resolved_at IS NOT NULL AND verified_at IS NOT NULL)
           ),
           ADD CONSTRAINT ck_bugs_source CHECK (
             source IN ('dev_finding', 'qa_test', 'production', 'user_ticket')
           ),
           ADD CONSTRAINT ck_bugs_assignee_required CHECK (
             assignee_id IS NOT NULL OR status IN ('needs_triage', 'rejected')
           ),
           ADD CONSTRAINT ck_bugs_requirement_required CHECK (
             requirement_id IS NOT NULL
             OR status IN ('needs_triage', 'rejected')
             OR source IN ('production', 'user_ticket')
           ),
           ADD CONSTRAINT ck_bugs_triage_outcome CHECK (
             (status = 'rejected' AND triage_outcome IS NOT NULL AND triage_outcome IN ('duplicate', 'not_a_bug'))
             OR (status <> 'rejected' AND triage_outcome IS NULL)
           ),
           ADD CONSTRAINT ck_bugs_duplicate_reference CHECK (
             (triage_outcome = 'duplicate' AND duplicate_of_bug_id IS NOT NULL AND duplicate_of_bug_id <> id)
             OR (triage_outcome IS DISTINCT FROM 'duplicate' AND duplicate_of_bug_id IS NULL)
           ),
           ADD CONSTRAINT ck_bugs_triage_note_not_blank CHECK (
             triage_note IS NULL OR length(btrim(triage_note)) > 0
           ),
           ADD CONSTRAINT ck_bugs_release_production CHECK (
             release_id IS NULL OR source = 'production'
           ),
           ADD CONSTRAINT fk_bugs_release FOREIGN KEY (workspace_id, release_id)
             REFERENCES release_decisions(workspace_id, id) ON DELETE RESTRICT ON UPDATE CASCADE,
           ADD CONSTRAINT fk_bugs_duplicate_of FOREIGN KEY (workspace_id, duplicate_of_bug_id)
             REFERENCES bugs(workspace_id, id) ON DELETE RESTRICT ON UPDATE CASCADE,
           ADD CONSTRAINT fk_bugs_triager_membership FOREIGN KEY (workspace_id, triaged_by)
             REFERENCES workspace_members(workspace_id, user_id) ON DELETE RESTRICT ON UPDATE CASCADE;`,
        { transaction },
      );

      await sequelize.query(
        `ALTER TABLE bug_activities
           DROP CONSTRAINT ck_bug_activities_action,
           DROP CONSTRAINT ck_bug_activities_from_status,
           DROP CONSTRAINT ck_bug_activities_to_status,
           ADD CONSTRAINT ck_bug_activities_action CHECK (action IN (${ACTIONS})),
           ADD CONSTRAINT ck_bug_activities_from_status CHECK (
             from_status IS NULL OR from_status IN (${STATUSES})
           ),
           ADD CONSTRAINT ck_bug_activities_to_status CHECK (
             to_status IS NULL OR to_status IN (${STATUSES})
           );`,
        { transaction },
      );

      await queryInterface.addIndex('bugs', ['workspace_id', 'status', 'source'], {
        name: 'idx_bugs_workspace_status_source',
        transaction,
      });
      await queryInterface.addIndex('bugs', ['workspace_id', 'release_id'], {
        name: 'idx_bugs_release',
        transaction,
      });
    });
  },

  async down(queryInterface) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      const [[blocking]] = await sequelize.query(
        `SELECT
           (SELECT COUNT(*)::int FROM bugs
             WHERE status IN ('needs_triage', 'rejected')
                OR requirement_id IS NULL OR assignee_id IS NULL) AS bugs,
           (SELECT COUNT(*)::int FROM bug_activities
             WHERE action = 'bug_triaged'
                OR from_status IN ('needs_triage', 'rejected')
                OR to_status IN ('needs_triage', 'rejected')) AS activities;`,
        { transaction },
      );
      if (blocking.bugs > 0 || blocking.activities > 0) {
        throw new Error(
          `Refusing to roll back BUG-SOURCES: ${blocking.bugs} bug(s) and ${blocking.activities} activity row(s) ` +
            'use triage statuses or have no Requirement/assignee. Export and resolve them first.',
        );
      }

      await queryInterface.removeIndex('bugs', 'idx_bugs_release', { transaction });
      await queryInterface.removeIndex('bugs', 'idx_bugs_workspace_status_source', { transaction });

      await sequelize.query(
        `ALTER TABLE bug_activities
           DROP CONSTRAINT ck_bug_activities_action,
           DROP CONSTRAINT ck_bug_activities_from_status,
           DROP CONSTRAINT ck_bug_activities_to_status,
           ADD CONSTRAINT ck_bug_activities_action CHECK (action IN (${PREVIOUS_ACTIONS})),
           ADD CONSTRAINT ck_bug_activities_from_status CHECK (
             from_status IS NULL OR from_status IN (${PREVIOUS_STATUSES})
           ),
           ADD CONSTRAINT ck_bug_activities_to_status CHECK (
             to_status IS NULL OR to_status IN (${PREVIOUS_STATUSES})
           );`,
        { transaction },
      );

      await sequelize.query(
        `ALTER TABLE bugs
           DROP CONSTRAINT fk_bugs_triager_membership,
           DROP CONSTRAINT fk_bugs_duplicate_of,
           DROP CONSTRAINT fk_bugs_release,
           DROP CONSTRAINT ck_bugs_release_production,
           DROP CONSTRAINT ck_bugs_triage_note_not_blank,
           DROP CONSTRAINT ck_bugs_duplicate_reference,
           DROP CONSTRAINT ck_bugs_triage_outcome,
           DROP CONSTRAINT ck_bugs_requirement_required,
           DROP CONSTRAINT ck_bugs_assignee_required,
           DROP CONSTRAINT ck_bugs_source,
           DROP CONSTRAINT ck_bugs_lifecycle_timestamps,
           DROP CONSTRAINT ck_bugs_status,
           ADD CONSTRAINT ck_bugs_status CHECK (status IN (${PREVIOUS_STATUSES})),
           ADD CONSTRAINT ck_bugs_lifecycle_timestamps CHECK (
             (status IN ('open', 'in_progress', 'reopened') AND resolved_at IS NULL AND verified_at IS NULL)
             OR (status = 'resolved' AND resolved_at IS NOT NULL AND verified_at IS NULL)
             OR (status = 'verified' AND resolved_at IS NOT NULL AND verified_at IS NOT NULL)
           ),
           ALTER COLUMN requirement_id SET NOT NULL,
           ALTER COLUMN assignee_id SET NOT NULL;`,
        { transaction },
      );

      for (const column of [
        'triaged_at',
        'triaged_by',
        'triage_note',
        'duplicate_of_bug_id',
        'triage_outcome',
        'release_id',
        'source',
      ]) {
        await queryInterface.removeColumn('bugs', column, { transaction });
      }
    });
  },
};
