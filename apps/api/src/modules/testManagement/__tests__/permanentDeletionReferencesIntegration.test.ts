import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../../../db/sequelize.js';
import { requirementService } from '../../requirements/requirementService.js';
import { testManagementService } from '../testManagementService.js';

/**
 * Permanent deletion of one Requirement or Test Case (DATA-004): a record that delivery history
 * still refers to is refused with a reason, never with a database error. Persisted fixtures.
 */
describe('Permanent deletion of referenced records / PostgreSQL integration', () => {
  const workspaceId = randomUUID();
  let ownerId: string;
  let featureId: string;

  async function insert(table: string, values: Record<string, unknown>): Promise<string> {
    const id = (values.id as string) ?? randomUUID();
    const row = { ...values, id };
    await sequelize.query(
      `INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row)
        .map((_, i) => `$${i + 1}`)
        .join(', ')})`,
      { bind: Object.values(row) },
    );
    return id;
  }
  const inWorkspace = (table: string, values: Record<string, unknown>) =>
    insert(table, { workspace_id: workspaceId, ...values });

  const exists = async (table: string, id: string) =>
    (
      await sequelize.query(`SELECT 1 FROM ${table} WHERE id = $1`, {
        bind: [id],
        type: QueryTypes.SELECT,
      })
    ).length === 1;

  async function linkedRequirement(code: string) {
    const id = await inWorkspace('requirements', {
      code,
      title: code,
      status: 'active',
      created_by: ownerId,
    });
    await inWorkspace('task_requirements', {
      task_id: featureId,
      requirement_id: id,
      linked_by: ownerId,
    });
    const criterionId = await inWorkspace('acceptance_criteria', {
      requirement_id: id,
      sequence: 1,
      text: 'Kriteria',
      created_by: ownerId,
    });
    return { id, criterionId };
  }

  const testCase = () =>
    inWorkspace('test_cases', { title: 'Test Case', created_by: ownerId, status: 'draft' });

  const deleteRequirement = (id: string) =>
    requirementService.bulkCorrectTaskRequirements(workspaceId, featureId, ownerId, {
      workspaceId,
      action: 'delete',
      requirementIds: [id],
      confirmation: 'DELETE',
    });

  before(async () => {
    await sequelize.authenticate();
    ownerId = await insert('users', {
      email: `delete-refs-${randomUUID()}@example.com`,
      name: 'Owner',
      role: 'dev',
    });
    await insert('workspaces', {
      id: workspaceId,
      name: 'Deletion references',
      slug: `deletion-references-${workspaceId}`,
      owner_id: ownerId,
    });
    await inWorkspace('workspace_members', { user_id: ownerId, role: 'owner' });
    const folderId = await inWorkspace('work_folders', { name: 'Folder', created_by: ownerId });
    featureId = await inWorkspace('tasks', {
      title: 'Feature',
      folder_id: folderId,
      reporter_id: ownerId,
    });
  });

  after(async () => {
    for (const table of ['bugs', 'test_cases', 'requirements', 'tasks', 'work_folders']) {
      await sequelize.query(`DELETE FROM ${table} WHERE workspace_id = $1`, {
        bind: [workspaceId],
      });
    }
    await sequelize.query('DELETE FROM workspaces WHERE id = $1', { bind: [workspaceId] });
    await sequelize.query('DELETE FROM users WHERE id = $1', { bind: [ownerId] });
  });

  test('an unused Requirement and an unused Test Case are deleted', async () => {
    const requirement = await linkedRequirement('REQ-FREE');
    await deleteRequirement(requirement.id);
    assert.equal(await exists('requirements', requirement.id), false);
    assert.equal(await exists('acceptance_criteria', requirement.criterionId), false);

    const free = await testCase();
    await testManagementService.deleteTestCase(workspaceId, free, ownerId);
    assert.equal(await exists('test_cases', free), false);
  });

  test('a Test Case that follows up a production Bug is kept, with the reason', async () => {
    const followUp = await testCase();
    await inWorkspace('bugs', {
      feature_task_id: featureId,
      title: 'Bug production',
      severity: 'high',
      status: 'open',
      source: 'production',
      environment: 'production',
      reproduction_details: 'Langkah',
      assignee_id: ownerId,
      created_by: ownerId,
      follow_up_test_case_id: followUp,
    });
    await assert.rejects(
      testManagementService.deleteTestCase(workspaceId, followUp, ownerId),
      /^Error: CONFLICT: .*tindak lanjut Bug/,
    );
    assert.equal(await exists('test_cases', followUp), true);
  });

  test('a Requirement whose criteria an earlier Test Case version covers is kept, with the reason', async () => {
    const requirement = await linkedRequirement('REQ-COVERED');
    const covering = await testCase();
    const versionId = await inWorkspace('test_case_versions', {
      test_case_id: covering,
      revision: 1,
      lifecycle_status: 'draft',
      definition_snapshot: JSON.stringify({ title: 'v1' }),
      authored_by: ownerId,
    });
    await sequelize.query(
      `INSERT INTO test_case_version_acceptance_criteria
         (workspace_id, test_case_version_id, acceptance_criterion_id, mapping_status, mapped_by)
       VALUES ($1, $2, $3, 'mapped', $4)`,
      { bind: [workspaceId, versionId, requirement.criterionId, ownerId] },
    );
    await assert.rejects(
      deleteRequirement(requirement.id),
      /^Error: CONFLICT: .*1 Test Case version/,
    );
    assert.equal(await exists('requirements', requirement.id), true);
    assert.equal(await exists('acceptance_criteria', requirement.criterionId), true);
  });
});
