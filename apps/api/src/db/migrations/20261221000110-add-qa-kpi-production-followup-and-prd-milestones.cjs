'use strict';

/**
 * QA-KPI-DATA KD-P2 (ADR-054, QA-012, DATA-007):
 * - Adds production/user_ticket Bug escape follow-up fields with source CHECK and composite FK.
 * - Creates `feature_prd_qa_milestones` (one row per Feature) with RLS enabled.
 * Strictly additive; existing Bugs keep all four follow-up columns NULL.
 */

const ESCAPE_CAUSES = [
  'no_test_case',
  'test_case_not_executed',
  'test_case_inaccurate',
  'data_environment_difference',
  'outside_qa_scope',
  'other',
]
  .map((value) => `'${value}'`)
  .join(', ');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'bugs',
        'escape_cause',
        { type: Sequelize.STRING(40), allowNull: true },
        { transaction },
      );
      await queryInterface.addColumn(
        'bugs',
        'escape_cause_note',
        { type: Sequelize.TEXT, allowNull: true },
        { transaction },
      );
      await queryInterface.addColumn(
        'bugs',
        'follow_up_test_case_id',
        { type: Sequelize.UUID, allowNull: true },
        { transaction },
      );
      await queryInterface.addColumn(
        'bugs',
        'affected_user_count',
        { type: Sequelize.INTEGER, allowNull: true },
        { transaction },
      );

      await sequelize.query(
        `ALTER TABLE bugs
           ADD CONSTRAINT fk_bugs_follow_up_test_case
             FOREIGN KEY (workspace_id, follow_up_test_case_id)
             REFERENCES test_cases(workspace_id, id) ON DELETE RESTRICT ON UPDATE CASCADE,
           ADD CONSTRAINT ck_bugs_escape_cause
             CHECK (escape_cause IS NULL OR escape_cause IN (${ESCAPE_CAUSES})),
           ADD CONSTRAINT ck_bugs_affected_user_count
             CHECK (affected_user_count IS NULL OR affected_user_count >= 0),
           ADD CONSTRAINT ck_bugs_production_follow_up_source
             CHECK (
               source IN ('production', 'user_ticket')
               OR (
                 escape_cause IS NULL
                 AND escape_cause_note IS NULL
                 AND follow_up_test_case_id IS NULL
                 AND affected_user_count IS NULL
               )
             );
         CREATE INDEX idx_bugs_workspace_follow_up_tc
           ON bugs (workspace_id, follow_up_test_case_id)
           WHERE follow_up_test_case_id IS NOT NULL;`,
        { transaction },
      );

      await sequelize.query(
        `CREATE TABLE feature_prd_qa_milestones (
           id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
           workspace_id uuid NOT NULL,
           feature_task_id uuid NOT NULL,
           received_at timestamptz NOT NULL,
           received_by uuid NOT NULL,
           reviewed_at timestamptz NULL,
           reviewed_by uuid NULL,
           created_at timestamptz NOT NULL DEFAULT now(),
           updated_at timestamptz NOT NULL DEFAULT now(),
           CONSTRAINT uq_feature_prd_qa_milestones_feature
             UNIQUE (workspace_id, feature_task_id),
           CONSTRAINT fk_feature_prd_qa_milestones_workspace
             FOREIGN KEY (workspace_id)
             REFERENCES workspaces(id) ON DELETE CASCADE ON UPDATE CASCADE,
           CONSTRAINT fk_feature_prd_qa_milestones_feature
             FOREIGN KEY (feature_task_id, workspace_id)
             REFERENCES tasks(id, workspace_id) ON DELETE CASCADE ON UPDATE CASCADE,
           CONSTRAINT fk_feature_prd_qa_milestones_received_by
             FOREIGN KEY (received_by)
             REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
           CONSTRAINT fk_feature_prd_qa_milestones_reviewed_by
             FOREIGN KEY (reviewed_by)
             REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
           CONSTRAINT ck_feature_prd_qa_milestones_review_pair
             CHECK ((reviewed_at IS NULL) = (reviewed_by IS NULL)),
           CONSTRAINT ck_feature_prd_qa_milestones_review_order
             CHECK (reviewed_at IS NULL OR reviewed_at >= received_at)
         );
         ALTER TABLE public.feature_prd_qa_milestones ENABLE ROW LEVEL SECURITY;`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      await sequelize.query(`DROP TABLE IF EXISTS feature_prd_qa_milestones;`, { transaction });
      await sequelize.query(
        `DROP INDEX IF EXISTS idx_bugs_workspace_follow_up_tc;
         ALTER TABLE bugs
           DROP CONSTRAINT IF EXISTS ck_bugs_production_follow_up_source,
           DROP CONSTRAINT IF EXISTS ck_bugs_affected_user_count,
           DROP CONSTRAINT IF EXISTS ck_bugs_escape_cause,
           DROP CONSTRAINT IF EXISTS fk_bugs_follow_up_test_case;`,
        { transaction },
      );
      await queryInterface.removeColumn('bugs', 'affected_user_count', { transaction });
      await queryInterface.removeColumn('bugs', 'follow_up_test_case_id', { transaction });
      await queryInterface.removeColumn('bugs', 'escape_cause_note', { transaction });
      await queryInterface.removeColumn('bugs', 'escape_cause', { transaction });
    });
  },
};
