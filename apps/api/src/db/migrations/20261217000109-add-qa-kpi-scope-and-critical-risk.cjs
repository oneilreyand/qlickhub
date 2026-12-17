'use strict';

/**
 * QA-KPI-DATA KD-P1 (ADR-054, QA-012): a Test Case can be flagged as covering a critical risk, and a
 * Bug records whether it is in or out of the release scope. Both are additive; existing Bugs keep
 * `scope = NULL` ("not decided yet") and existing Test Cases default to `critical_risk = false`.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'test_cases',
        'critical_risk',
        { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        { transaction },
      );
      await queryInterface.addColumn(
        'bugs',
        'scope',
        { type: Sequelize.STRING(16), allowNull: true },
        { transaction },
      );
      await sequelize.query(
        `ALTER TABLE bugs
           ADD CONSTRAINT ck_bugs_scope CHECK (scope IS NULL OR scope IN ('in_scope', 'out_of_scope'));`,
        { transaction },
      );
      await sequelize.query(
        `CREATE INDEX idx_test_cases_workspace_critical_risk
           ON test_cases (workspace_id) WHERE critical_risk;`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    const { sequelize } = queryInterface;
    await sequelize.transaction(async (transaction) => {
      await sequelize.query(`DROP INDEX IF EXISTS idx_test_cases_workspace_critical_risk;`, {
        transaction,
      });
      await sequelize.query(`ALTER TABLE bugs DROP CONSTRAINT IF EXISTS ck_bugs_scope;`, {
        transaction,
      });
      await queryInterface.removeColumn('bugs', 'scope', { transaction });
      await queryInterface.removeColumn('test_cases', 'critical_risk', { transaction });
    });
  },
};
