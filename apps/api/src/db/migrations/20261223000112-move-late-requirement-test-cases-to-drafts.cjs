'use strict';

/**
 * SINGLE-TEST-CASE-SOURCE: requirement_test_cases stopped being a Test Case source in
 * 20260821000052, but an API/MCP path kept writing to it. Rows added since then become QA drafts in
 * test_cases so the QA team can complete and activate them (QA-001). Notes are kept in the
 * description. No Test Run or Test Result is created (QA-002), and the source rows are not deleted.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const { sequelize } = queryInterface;

    await sequelize.transaction(async (transaction) => {
      const run = (sql) => sequelize.query(sql, { transaction });
      const count = async (sql) => {
        const [[row]] = await run(sql);
        return row.count;
      };

      await run('LOCK TABLE requirement_test_cases IN SHARE ROW EXCLUSIVE MODE;');
      await run(
        `CREATE TEMP TABLE late_requirement_test_cases ON COMMIT DROP AS
         SELECT legacy.*
         FROM requirement_test_cases legacy
         WHERE NOT EXISTS (
           SELECT 1 FROM legacy_requirement_test_case_migrations migrated
           WHERE migrated.legacy_test_case_id = legacy.id
         );`,
      );
      const pending = await count(
        'SELECT COUNT(*)::int AS count FROM late_requirement_test_cases;',
      );
      if (pending === 0) return;

      const invalid = await count(
        `SELECT COUNT(*)::int AS count FROM late_requirement_test_cases late
         WHERE length(btrim(late.title)) = 0
            OR late.test_type NOT IN ('manual', 'e2e', 'integration', 'unit')
            OR EXISTS (SELECT 1 FROM test_cases canonical WHERE canonical.id = late.id);`,
      );
      if (invalid > 0) {
        throw new Error(
          `${invalid} Requirement Test Case(s) cannot be moved without inventing or overwriting data; migration rolled back.`,
        );
      }

      const executionsSql = `SELECT ((SELECT COUNT(*) FROM test_runs)
        + (SELECT COUNT(*) FROM test_results))::int AS count;`;
      const executionsBefore = await count(executionsSql);

      // external_reference (TC-xxxx) is allocated by trg_test_cases_assign_external_reference.
      await run(
        `INSERT INTO test_cases (
           id, workspace_id, title, description, test_type, status, created_by, created_at, updated_at
         )
         SELECT id, workspace_id, title, NULLIF(btrim(execution_details), ''), test_type, 'draft',
                created_by, created_at, updated_at
         FROM late_requirement_test_cases
         ORDER BY created_at, id;`,
      );
      await run(
        `INSERT INTO test_case_requirements (
           workspace_id, test_case_id, requirement_id, linked_by, linked_at
         )
         SELECT workspace_id, id, requirement_id, created_by, created_at
         FROM late_requirement_test_cases;`,
      );
      await run(
        `INSERT INTO test_case_versions (
           workspace_id, test_case_id, revision, lifecycle_status, definition_snapshot,
           authored_by, origin, created_at
         )
         SELECT
           test_case.workspace_id, test_case.id, 1, 'draft',
           jsonb_build_object(
             'externalReference', test_case.external_reference,
             'title', test_case.title,
             'description', test_case.description,
             'testType', test_case.test_type,
             'priority', test_case.priority,
             'preconditions', test_case.preconditions,
             'steps', test_case.steps_json,
             'expectedResult', test_case.expected_result,
             'testData', test_case.test_data,
             'scenarioKind', test_case.scenario_kind,
             'criticalRisk', test_case.critical_risk,
             'source', test_case.source,
             'requirementIds', jsonb_build_array(late.requirement_id)
           ),
           test_case.created_by, 'legacy_backfill', test_case.created_at
         FROM test_cases test_case
         INNER JOIN late_requirement_test_cases late ON late.id = test_case.id;`,
      );
      await run(
        `INSERT INTO test_case_activity (
           id, workspace_id, test_case_id, test_case_version_id, actor_id, action, metadata_json
         )
         SELECT gen_random_uuid(), version.workspace_id, version.test_case_id, version.id,
                version.authored_by, 'test_case_revision_created',
                jsonb_build_object(
                  'source', 'requirement_test_cases',
                  'legacyStatus', late.status,
                  'status', 'draft',
                  'requirementIds', jsonb_build_array(late.requirement_id)
                )
         FROM test_case_versions version
         INNER JOIN late_requirement_test_cases late ON late.id = version.test_case_id;`,
      );
      await run(
        `INSERT INTO legacy_requirement_test_case_migrations (
           legacy_test_case_id, workspace_id, test_case_id, requirement_id,
           legacy_title, legacy_test_type, legacy_status, legacy_execution_details,
           legacy_created_by, legacy_created_at, legacy_updated_at
         )
         SELECT id, workspace_id, id, requirement_id, title, test_type, status, execution_details,
                created_by, created_at, updated_at
         FROM late_requirement_test_cases;`,
      );

      const moved = await count(
        `SELECT COUNT(*)::int AS count
         FROM late_requirement_test_cases late
         INNER JOIN test_cases test_case ON test_case.id = late.id AND test_case.status = 'draft'
         INNER JOIN test_case_requirements link
           ON link.test_case_id = late.id AND link.requirement_id = late.requirement_id
         INNER JOIN test_case_versions version
           ON version.test_case_id = late.id AND version.revision = 1
         INNER JOIN legacy_requirement_test_case_migrations migrated
           ON migrated.legacy_test_case_id = late.id;`,
      );
      if (moved !== pending || (await count(executionsSql)) !== executionsBefore) {
        throw new Error('Requirement Test Case move verification failed; migration rolled back.');
      }
    });
  },

  // Forward-only data move: QA may already have edited or activated the drafts, and the source rows
  // are untouched, so rolling back the release needs no data change here.
  async down() {},
};
