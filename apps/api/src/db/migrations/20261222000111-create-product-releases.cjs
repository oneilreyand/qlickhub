'use strict';

/**
 * QA-KPI-DATA KD-P3 (ADR-054, RELEASE-005, DATA-007):
 * - Creates `releases` and `release_features` (product Releases per Workspace) with RLS enabled.
 * - Adds nullable `bugs.product_release_id` with composite FK to `releases` and source CHECK
 *   (`source = 'production' OR product_release_id IS NULL`). Does NOT touch `bugs.release_id`.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      await sequelize.query(
        `CREATE TABLE releases (
           id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
           workspace_id uuid NOT NULL,
           version varchar(80) NOT NULL,
           environment varchar(20) NOT NULL,
           planned_release_date date NOT NULL,
           released_at timestamptz NULL,
           qa_coordinator_id uuid NOT NULL,
           qa_decision varchar(16) NULL,
           qa_decision_note text NULL,
           qa_decided_at timestamptz NULL,
           po_approved_by uuid NULL,
           po_approved_at timestamptz NULL,
           status varchar(20) NOT NULL DEFAULT 'draft',
           created_by uuid NOT NULL,
           created_at timestamptz NOT NULL DEFAULT now(),
           updated_at timestamptz NOT NULL DEFAULT now(),
           CONSTRAINT uq_releases_workspace_id UNIQUE (workspace_id, id),
           CONSTRAINT uq_releases_workspace_version UNIQUE (workspace_id, version),
           CONSTRAINT fk_releases_workspace
             FOREIGN KEY (workspace_id)
             REFERENCES workspaces(id) ON DELETE CASCADE ON UPDATE CASCADE,
           CONSTRAINT fk_releases_qa_coordinator
             FOREIGN KEY (qa_coordinator_id)
             REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
           CONSTRAINT fk_releases_po_approved_by
             FOREIGN KEY (po_approved_by)
             REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
           CONSTRAINT fk_releases_created_by
             FOREIGN KEY (created_by)
             REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
           CONSTRAINT ck_releases_environment
             CHECK (environment IN ('staging', 'production')),
           CONSTRAINT ck_releases_qa_decision
             CHECK (qa_decision IS NULL OR qa_decision IN ('go', 'no_go')),
           CONSTRAINT ck_releases_status
             CHECK (status IN ('draft', 'decided', 'released', 'cancelled')),
           CONSTRAINT ck_releases_qa_decision_pair
             CHECK ((qa_decision IS NULL) = (qa_decided_at IS NULL)),
           CONSTRAINT ck_releases_po_approval_pair
             CHECK ((po_approved_by IS NULL) = (po_approved_at IS NULL)),
           CONSTRAINT ck_releases_status_released
             CHECK (status <> 'released' OR released_at IS NOT NULL)
         );
         CREATE INDEX idx_releases_workspace_status_planned
           ON releases (workspace_id, status, planned_release_date DESC);
         ALTER TABLE public.releases ENABLE ROW LEVEL SECURITY;`,
        { transaction },
      );

      await sequelize.query(
        `CREATE TABLE release_features (
           id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
           workspace_id uuid NOT NULL,
           release_id uuid NOT NULL,
           feature_task_id uuid NOT NULL,
           added_by uuid NOT NULL,
           created_at timestamptz NOT NULL DEFAULT now(),
           CONSTRAINT uq_release_features_pair UNIQUE (release_id, feature_task_id),
           CONSTRAINT fk_release_features_workspace
             FOREIGN KEY (workspace_id)
             REFERENCES workspaces(id) ON DELETE CASCADE ON UPDATE CASCADE,
           CONSTRAINT fk_release_features_release
             FOREIGN KEY (workspace_id, release_id)
             REFERENCES releases(workspace_id, id) ON DELETE CASCADE ON UPDATE CASCADE,
           CONSTRAINT fk_release_features_feature
             FOREIGN KEY (feature_task_id, workspace_id)
             REFERENCES tasks(id, workspace_id) ON DELETE RESTRICT ON UPDATE CASCADE,
           CONSTRAINT fk_release_features_added_by
             FOREIGN KEY (added_by)
             REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE
         );
         CREATE INDEX idx_release_features_workspace_feature
           ON release_features (workspace_id, feature_task_id);
         ALTER TABLE public.release_features ENABLE ROW LEVEL SECURITY;`,
        { transaction },
      );

      await queryInterface.addColumn(
        'bugs',
        'product_release_id',
        { type: Sequelize.UUID, allowNull: true },
        { transaction },
      );

      await sequelize.query(
        `ALTER TABLE bugs
           ADD CONSTRAINT fk_bugs_product_release
             FOREIGN KEY (workspace_id, product_release_id)
             REFERENCES releases(workspace_id, id) ON DELETE RESTRICT ON UPDATE CASCADE,
           ADD CONSTRAINT ck_bugs_product_release_source
             CHECK (source = 'production' OR product_release_id IS NULL);
         CREATE INDEX idx_bugs_workspace_product_release
           ON bugs (workspace_id, product_release_id)
           WHERE product_release_id IS NOT NULL;`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      await sequelize.query(
        `DROP INDEX IF EXISTS idx_bugs_workspace_product_release;
         ALTER TABLE bugs
           DROP CONSTRAINT IF EXISTS ck_bugs_product_release_source,
           DROP CONSTRAINT IF EXISTS fk_bugs_product_release;`,
        { transaction },
      );
      await queryInterface.removeColumn('bugs', 'product_release_id', { transaction });
      await sequelize.query(
        `DROP TABLE IF EXISTS release_features;
         DROP TABLE IF EXISTS releases;`,
        { transaction },
      );
    });
  },
};
