import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { QueryTypes, Sequelize } from 'sequelize';

const require = createRequire(import.meta.url);
const apiRoot = [process.cwd(), path.resolve(process.cwd(), 'apps/api')].find((candidate) =>
  fs.existsSync(path.join(candidate, 'src/db/migrations')),
)!;
const testConfig = require(path.join(apiRoot, 'src/config/database.cjs')).test;
const migration = require(
  path.join(
    apiRoot,
    'src/db/migrations/20261223000112-move-late-requirement-test-cases-to-drafts.cjs',
  ),
);
const PREVIOUS = '20261222000111-create-product-releases.cjs';

// Uses its own database: the move covers the whole table, so it must not touch rows of other suites.
describe('Migration 112 moves late Requirement Test Cases to QA drafts', () => {
  const databaseName = `late_requirement_tc_${process.pid}_${Date.now()}`;
  const admin = new Sequelize({ ...testConfig, database: 'postgres' });
  const db = new Sequelize({ ...testConfig, database: databaseName });
  const ids = {
    user: randomUUID(),
    workspace: randomUUID(),
    requirement: randomUUID(),
    withNotes: randomUUID(),
    withoutNotes: randomUUID(),
  };
  const select = <T extends object>(sql: string) => db.query<T>(sql, { type: QueryTypes.SELECT });
  const up = () => migration.up(db.getQueryInterface());

  before(async () => {
    await admin.query(`CREATE DATABASE "${databaseName}";`);
    const { username, password, host, port } = testConfig;
    const url = `postgres://${encodeURIComponent(username)}:${encodeURIComponent(password || '')}@${host}:${port}/${databaseName}`;
    const result = spawnSync(
      'npx',
      ['sequelize-cli', 'db:migrate', '--env', 'test', '--to', PREVIOUS],
      {
        cwd: apiRoot,
        env: { ...process.env, NODE_ENV: 'test', TEST_DATABASE_URL: url },
        encoding: 'utf8',
      },
    );
    assert.equal(result.status, 0, result.stderr || result.stdout);

    await db.query(
      `INSERT INTO users (id, email, password_hash, name)
         VALUES ('${ids.user}', 'late-tc@example.com', 'hashed_pw', 'Late TC');
       INSERT INTO workspaces (id, name, slug, owner_id)
         VALUES ('${ids.workspace}', 'Late TC', 'late-tc', '${ids.user}');
       INSERT INTO requirements (id, workspace_id, code, title, created_by)
         VALUES ('${ids.requirement}', '${ids.workspace}', 'REQ-042', 'Harga', '${ids.user}');
       INSERT INTO requirement_test_cases
         (id, workspace_id, requirement_id, title, status, execution_details, created_by, created_at)
       VALUES
         ('${ids.withNotes}', '${ids.workspace}', '${ids.requirement}', 'AC-A01', 'pending',
          E'Given: A\\nWhen: B\\nThen: C', '${ids.user}', '2026-12-22T07:59:20Z'),
         ('${ids.withoutNotes}', '${ids.workspace}', '${ids.requirement}', 'AC-A02', 'passed',
          NULL, '${ids.user}', '2026-12-22T07:59:21Z');`,
    );
  });

  after(async () => {
    await db.close();
    await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE);`);
    await admin.close();
  });

  test('creates one draft with notes, number, revision, link and audit per row, and no result', async () => {
    await up();
    const rows = await select<Record<string, unknown>>(
      `SELECT tc.id, tc.status, tc.description, tc.external_reference, v.lifecycle_status,
              v.definition_snapshot->>'externalReference' AS snapshot_reference,
              v.definition_snapshot->'requirementIds' AS requirement_ids,
              link.requirement_id, a.action, a.metadata_json->>'legacyStatus' AS legacy_status
       FROM test_cases tc
       JOIN test_case_versions v ON v.test_case_id = tc.id
       JOIN test_case_requirements link ON link.test_case_id = tc.id
       JOIN test_case_activity a ON a.test_case_id = tc.id AND a.test_case_version_id = v.id
       ORDER BY tc.created_at;`,
    );
    const shared = {
      status: 'draft',
      lifecycle_status: 'draft',
      requirement_id: ids.requirement,
      requirement_ids: [ids.requirement],
      action: 'test_case_revision_created',
    };
    assert.deepEqual(rows, [
      {
        ...shared,
        id: ids.withNotes,
        description: 'Given: A\nWhen: B\nThen: C',
        external_reference: rows[0].snapshot_reference,
        snapshot_reference: rows[0].external_reference,
        legacy_status: 'pending',
      },
      {
        ...shared,
        id: ids.withoutNotes,
        description: null,
        external_reference: rows[1].snapshot_reference,
        snapshot_reference: rows[1].external_reference,
        legacy_status: 'passed',
      },
    ]);
    assert.match(String(rows[0].external_reference), /^TC-\d+$/);
    assert.notEqual(rows[0].external_reference, rows[1].external_reference);

    const [counts] = await select<Record<string, number>>(
      `SELECT (SELECT COUNT(*)::int FROM test_runs) AS runs,
              (SELECT COUNT(*)::int FROM test_results) AS results,
              (SELECT COUNT(*)::int FROM requirement_test_cases) AS source_rows;`,
    );
    assert.deepEqual(counts, { runs: 0, results: 0, source_rows: 2 });
  });

  test('does nothing when run again and keeps QA edits', async () => {
    await db.query(`UPDATE test_cases SET title = 'Diubah QA' WHERE id = '${ids.withNotes}';`);
    await up();
    const rows = await select<{ title: string }>(
      'SELECT title FROM test_cases ORDER BY created_at;',
    );
    assert.deepEqual(
      rows.map((row) => row.title),
      ['Diubah QA', 'AC-A02'],
    );
  });

  test('rolls everything back when a row cannot be moved safely', async () => {
    await db.query(
      `INSERT INTO requirement_test_cases (workspace_id, requirement_id, title, created_by)
       VALUES ('${ids.workspace}', '${ids.requirement}', 'Valid', '${ids.user}'),
              ('${ids.workspace}', '${ids.requirement}', '   ', '${ids.user}');`,
    );
    await assert.rejects(up, /rolled back/);
    const [{ count }] = await select<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM test_cases;',
    );
    assert.equal(count, 2);
  });
});
