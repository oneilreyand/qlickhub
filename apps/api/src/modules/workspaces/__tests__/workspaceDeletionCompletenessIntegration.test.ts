import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, afterEach, before, describe, test } from 'node:test';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../../../db/sequelize.js';
import { storageService } from '../../../services/storageService.js';
import { workspaceService } from '../workspaceService.js';

/**
 * RFA-100 (DATA-003, ADR-008): a Workspace with real delivery work is deleted completely, and a
 * refused deletion never costs it its files. Records are persisted fixtures; only the storage
 * provider (a true external seam) is replaced, to see when it is called.
 */
describe('Permanent Workspace deletion of real delivery work / PostgreSQL integration', () => {
  const realDelete = storageService.deleteWorkspace.bind(storageService);
  const workspaceIds: string[] = [];
  let ownerId: string;
  let qaId: string;
  let storageCalls: string[] = [];

  async function insert(table: string, values: Record<string, unknown>): Promise<string> {
    const id = (values.id as string) ?? randomUUID();
    const row = { ...values, id };
    const columns = Object.keys(row);
    await sequelize.query(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`,
      { bind: Object.values(row) },
    );
    return id;
  }

  /** One archived Workspace with nested folders, Subtasks, a retested Bug and a linked ticket. */
  async function deliveredWorkspace(): Promise<{ id: string; name: string }> {
    const id = randomUUID();
    const name = `Deletion ${id}`;
    workspaceIds.push(id);
    await insert('workspaces', {
      id,
      name,
      slug: `deletion-${id}`,
      owner_id: ownerId,
      archived_at: new Date(),
    });
    const inWorkspace = (table: string, values: Record<string, unknown>) =>
      insert(table, { workspace_id: id, ...values });
    await inWorkspace('workspace_members', { user_id: ownerId, role: 'owner' });
    await inWorkspace('workspace_members', { user_id: qaId, role: 'qa' });

    const parentFolder = await inWorkspace('work_folders', { name: 'Induk', created_by: ownerId });
    const folder = await inWorkspace('work_folders', {
      name: 'Anak',
      created_by: ownerId,
      parent_folder_id: parentFolder,
    });
    const task = (values: Record<string, unknown>) =>
      inWorkspace('tasks', { folder_id: folder, reporter_id: ownerId, ...values });
    const feature = await task({ title: 'Feature' });
    await task({ title: 'Subtask Developer', parent_task_id: feature, delivery_area: 'backend' });
    await task({
      title: 'Subtask QA',
      parent_task_id: feature,
      delivery_area: 'qa',
      assignee_id: qaId,
    });
    const requirement = await inWorkspace('requirements', {
      code: 'REQ-1',
      title: 'Requirement',
      status: 'active',
      created_by: ownerId,
    });

    // A Bug points at its Test Result, and the retest Run points back at the Bug.
    const testCase = await inWorkspace('test_cases', {
      title: 'Test Case',
      created_by: qaId,
    });
    const run = (values: Record<string, unknown> = {}) =>
      inWorkspace('test_runs', {
        test_case_id: testCase,
        build: 'b1',
        environment: 'staging',
        executor_id: qaId,
        ...values,
      });
    const failed = await inWorkspace('test_results', {
      test_run_id: await run(),
      status: 'failed',
      executor_id: qaId,
    });
    const bug = await inWorkspace('bugs', {
      feature_task_id: feature,
      requirement_id: requirement,
      test_result_id: failed,
      title: 'Bug',
      severity: 'high',
      status: 'open',
      reproduction_details: 'Langkah',
      assignee_id: ownerId,
      created_by: qaId,
    });
    const resolution = await inWorkspace('bug_resolution_events', {
      bug_id: bug,
      sequence: 1,
      candidate_fingerprint: 'fix',
      resolution_notes: 'Diperbaiki',
      resolved_by: ownerId,
    });
    const passed = await inWorkspace('test_results', {
      test_run_id: await run({ retest_bug_id: bug, retest_resolution_event_id: resolution }),
      status: 'passed',
      executor_id: qaId,
    });
    await inWorkspace('bug_retest_attempts', {
      bug_id: bug,
      resolution_event_id: resolution,
      test_result_id: passed,
      outcome: 'verified',
      attempted_by: qaId,
    });

    const ticket = await inWorkspace('support_tickets', {
      number: 1,
      title: 'Tiket',
      description: 'Keluhan',
      severity: 'high',
      channel: 'email',
      received_at: new Date(),
      reporter_name: 'Pelapor',
      created_by: ownerId,
    });
    await inWorkspace('ticket_events', { ticket_id: ticket, actor_id: ownerId, type: 'created' });
    await sequelize.query(
      'INSERT INTO ticket_bug_links (workspace_id, ticket_id, bug_id, linked_by) VALUES ($1, $2, $3, $4)',
      { bind: [id, ticket, bug, ownerId] },
    );
    return { id, name };
  }

  /** Rows per table, so a leftover names its table. */
  async function rowsOf(workspaceId: string): Promise<Record<string, number>> {
    const tables = await sequelize.query<{ t: string }>(
      `SELECT table_name AS t FROM information_schema.columns
        WHERE column_name = 'workspace_id' AND table_schema = 'public'`,
      { type: QueryTypes.SELECT },
    );
    const rows: Record<string, number> = {};
    for (const { t } of [...tables, { t: 'workspaces' }]) {
      const key = t === 'workspaces' ? 'id' : 'workspace_id';
      const [{ n }] = await sequelize.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM "${t}" WHERE ${key} = $1`,
        { bind: [workspaceId], type: QueryTypes.SELECT },
      );
      if (n) rows[t] = n;
    }
    return rows;
  }

  before(async () => {
    await sequelize.authenticate();
    [ownerId, qaId] = await Promise.all(
      ['Owner', 'QA'].map((name) =>
        insert('users', { email: `deletion-${randomUUID()}@example.com`, name, role: 'dev' }),
      ),
    );
    storageService.deleteWorkspace = async (workspaceId: string) => {
      storageCalls.push(workspaceId);
    };
  });

  afterEach(() => {
    storageCalls = [];
    storageService.deleteWorkspace = async (workspaceId: string) => {
      storageCalls.push(workspaceId);
    };
  });

  after(async () => {
    for (const id of workspaceIds) {
      const [workspace] = await sequelize.query<{ name: string }>(
        'SELECT name FROM workspaces WHERE id = $1',
        { bind: [id], type: QueryTypes.SELECT },
      );
      if (workspace) {
        await workspaceService.permanentlyDeleteWorkspace(id, ownerId, workspace.name);
      }
    }
    storageService.deleteWorkspace = realDelete;
    await sequelize.query('DELETE FROM users WHERE id = ANY($1::uuid[])', {
      bind: [[ownerId, qaId]],
    });
  });

  test('removes every record and the files, and nothing of another Workspace or any user', async () => {
    const target = await deliveredWorkspace();
    const neighbour = await deliveredWorkspace();
    const neighbourBefore = await rowsOf(neighbour.id);
    assert.ok(Object.keys(neighbourBefore).length >= 14, 'the fixture covers real delivery work');

    await workspaceService.permanentlyDeleteWorkspace(target.id, ownerId, target.name);

    assert.deepEqual(await rowsOf(target.id), {});
    assert.deepEqual(storageCalls, [target.id]);
    assert.deepEqual(await rowsOf(neighbour.id), neighbourBefore);
    const [{ n }] = await sequelize.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM users WHERE id = ANY($1::uuid[])',
      { bind: [[ownerId, qaId]], type: QueryTypes.SELECT },
    );
    assert.equal(n, 2);
  });

  test('a deletion the database refuses leaves the files and every record alone', async () => {
    const target = await deliveredWorkspace();
    const recordsBefore = await rowsOf(target.id);
    // One statement batch, so the table never exists without RLS (DATA-007 is checked in parallel).
    await sequelize.query(
      `CREATE TABLE deletion_probe (ref uuid REFERENCES workspaces(id) ON DELETE RESTRICT);
       ALTER TABLE deletion_probe ENABLE ROW LEVEL SECURITY;`,
    );
    try {
      await sequelize.query('INSERT INTO deletion_probe VALUES ($1)', { bind: [target.id] });
      await assert.rejects(
        workspaceService.permanentlyDeleteWorkspace(target.id, ownerId, target.name),
        /foreign key/,
      );
      assert.deepEqual(storageCalls, [], 'storage is not touched');
      assert.deepEqual(await rowsOf(target.id), recordsBefore);
    } finally {
      await sequelize.query('DROP TABLE deletion_probe');
    }
  });

  test('a storage failure rolls every record back, and a retry succeeds', async () => {
    const target = await deliveredWorkspace();
    const recordsBefore = await rowsOf(target.id);
    storageService.deleteWorkspace = async () => {
      throw new Error('Storage unavailable');
    };
    await assert.rejects(
      workspaceService.permanentlyDeleteWorkspace(target.id, ownerId, target.name),
      /Storage unavailable/,
    );
    assert.deepEqual(await rowsOf(target.id), recordsBefore);

    storageService.deleteWorkspace = async (workspaceId: string) => {
      storageCalls.push(workspaceId);
    };
    await workspaceService.permanentlyDeleteWorkspace(target.id, ownerId, target.name);
    assert.deepEqual(await rowsOf(target.id), {});
  });
});
