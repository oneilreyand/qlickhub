import assert from 'node:assert';
import { after, before, beforeEach, describe, test } from 'node:test';
import { CreateTaskSchema, type TestCaseImportResult } from '@qlick/contracts';
import {
  AcceptanceCriterionModel,
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
  TestRunModel,
  UserModel,
  WorkFolderModel,
  WorkspaceMemberModel,
  WorkspaceModel,
} from '../../../db/models/index.js';
import { taskService } from '../../tasks/taskService.js';
import { testCaseImportService } from '../testCaseImportService.js';
import { testManagementService } from '../testManagementService.js';

const HEADER =
  'Test Case ID,Title,Requirement Code,Steps,Expected Result,Test Data,Priority,Scenario Kind,Test Type,Preconditions';

describe('Spreadsheet import in update mode follows the edit rules (ADR-058)', () => {
  const stamp = Date.now();
  let owner: UserModel;
  let qa: UserModel;
  let workspace: WorkspaceModel;
  let feature: { id: string };
  let qaSubtask: { id: string };
  let requirement: RequirementModel;
  let criterion: AcceptanceCriterionModel;
  let sequence = 0;
  let reference = '';

  before(async () => {
    const mkUser = (key: string, role: 'admin' | 'qa') =>
      UserModel.create({
        email: `adr058-${key}-${stamp}@example.com`,
        passwordHash: 'hashed_pw',
        name: `ADR058 ${key}`,
        role,
      });
    owner = await mkUser('owner', 'admin');
    qa = await mkUser('qa', 'qa');
    workspace = await WorkspaceModel.create({
      name: 'ADR058 Workspace',
      slug: `adr058-ws-${stamp}`,
      ownerId: owner.id,
    });
    await WorkspaceMemberModel.create({
      workspaceId: workspace.id,
      userId: owner.id,
      role: 'owner',
    });
    await WorkspaceMemberModel.create({ workspaceId: workspace.id, userId: qa.id, role: 'qa' });
    const folder = await WorkFolderModel.create({
      workspaceId: workspace.id,
      name: 'ADR058',
      position: 0,
      createdBy: owner.id,
    });
    feature = await taskService.createTask(
      owner.id,
      CreateTaskSchema.parse({
        workspaceId: workspace.id,
        folderId: folder.id,
        title: 'ADR058 Feature',
        status: 'in_progress',
        priority: 'high',
      }),
    );
    requirement = await RequirementModel.create({
      workspaceId: workspace.id,
      code: `REQ-ADR058-${stamp}`,
      title: 'Imported requirement',
      status: 'active',
      createdBy: owner.id,
    });
    await TaskRequirementModel.create({
      workspaceId: workspace.id,
      taskId: feature.id,
      requirementId: requirement.id,
      linkedBy: owner.id,
    });
    criterion = await AcceptanceCriterionModel.create({
      workspaceId: workspace.id,
      requirementId: requirement.id,
      sequence: 1,
      text: 'The imported scenario passes.',
      createdBy: owner.id,
    });
    qaSubtask = await taskService.createTask(
      owner.id,
      CreateTaskSchema.parse({
        workspaceId: workspace.id,
        parentTaskId: feature.id,
        deliveryArea: 'qa',
        title: 'ADR058 QA subtask',
        assigneeId: qa.id,
        requirementIds: [requirement.id],
      }),
    );
  });

  after(async () => {
    await TestRunModel.destroy({ where: { workspaceId: workspace.id }, force: true });
    await TestCaseModel.destroy({ where: { workspaceId: workspace.id }, force: true });
    await TaskRequirementModel.destroy({ where: { workspaceId: workspace.id }, force: true });
    await TaskModel.destroy({ where: { workspaceId: workspace.id }, force: true });
    await AcceptanceCriterionModel.destroy({ where: { workspaceId: workspace.id }, force: true });
    await RequirementModel.destroy({ where: { workspaceId: workspace.id }, force: true });
    await WorkFolderModel.destroy({ where: { workspaceId: workspace.id }, force: true });
    await WorkspaceMemberModel.destroy({ where: { workspaceId: workspace.id } });
    await WorkspaceModel.destroy({ where: { id: workspace.id }, force: true });
    await UserModel.destroy({ where: { id: [owner.id, qa.id] }, force: true });
  });

  beforeEach(() => {
    sequence += 1;
    reference = `TC-ADR058-${stamp}-${sequence}`;
  });

  const row = (
    title: string,
    rest = '"1. Buka\n2. Simpan",Tersimpan,Data A,high,negative,e2e,Login',
  ) => `${reference},${title},${requirement.code},${rest}`;

  async function importRows(
    mode: 'create_only' | 'update',
    rows: string[],
    scope: { qaSubtaskId?: string } = { qaSubtaskId: qaSubtask.id },
  ): Promise<TestCaseImportResult> {
    const preview = await testCaseImportService.previewImport(
      workspace.id,
      qa.id,
      'adr058.csv',
      [HEADER, ...rows].join('\n'),
      'text/csv',
      undefined,
      undefined,
      scope.qaSubtaskId,
    );
    return testCaseImportService.commitImport(qa.id, {
      workspaceId: workspace.id,
      importSessionId: preview.importSessionId,
      contentHash: preview.contentHash,
      mode,
      ...scope,
    });
  }

  const findCase = async () =>
    (await TestCaseModel.findOne({
      where: { workspaceId: workspace.id, externalReference: reference },
    }))!;
  const findVersions = (testCaseId: string) =>
    TestCaseVersionModel.findAll({
      where: { workspaceId: workspace.id, testCaseId },
      order: [['revision', 'ASC']],
    });
  const mappedCriteria = async (testCaseVersionId: string) =>
    (await TestCaseVersionAcceptanceCriterionModel.findAll({ where: { testCaseVersionId } })).map(
      (mapping) => mapping.acceptanceCriterionId,
    );

  async function importDraftWithCriterion(): Promise<TestCaseModel> {
    await importRows('create_only', [row('Judul awal')]);
    const testCase = await findCase();
    const [draft] = await findVersions(testCase.id);
    await testManagementService.replaceTestCaseVersionAcceptanceCriteria(qa.id, {
      workspaceId: workspace.id,
      testCaseId: testCase.id,
      testCaseVersionId: draft.id,
      mappings: [{ acceptanceCriterionId: criterion.id, mappingStatus: 'mapped' }],
    });
    return testCase;
  }

  async function importActive(): Promise<TestCaseModel> {
    const testCase = await importDraftWithCriterion();
    await testManagementService.updateTestCase(qa.id, {
      workspaceId: workspace.id,
      testCaseId: testCase.id,
      qaSubtaskId: qaSubtask.id,
      status: 'active',
    });
    return testCase;
  }

  test('a draft keeps its criterion on the new draft revision', async () => {
    const testCase = await importDraftWithCriterion();
    const result = await importRows('update', [row('Judul baru')]);
    assert.strictEqual(result.updatedRows, 1);

    const versions = await findVersions(testCase.id);
    assert.deepStrictEqual(
      versions.map((version) => version.lifecycleStatus),
      ['draft', 'draft'],
    );
    assert.deepStrictEqual(await mappedCriteria(versions[1].id), [criterion.id]);
    assert.strictEqual((await findCase()).title, 'Judul baru');
  });

  test('an executed active Test Case gets a new active revision with its criterion', async () => {
    const testCase = await importActive();
    const executed = (await findVersions(testCase.id)).at(-1)!;
    await TestRunModel.create({
      workspaceId: workspace.id,
      testCaseId: testCase.id,
      build: 'build-1',
      environment: 'staging',
      status: 'completed',
      completedAt: new Date(),
      executorId: qa.id,
    });

    const result = await importRows('update', [row('Judul sesudah diuji')]);
    assert.strictEqual(result.updatedRows, 1);

    const latest = (await findVersions(testCase.id)).at(-1)!;
    assert.strictEqual(latest.revision, executed.revision + 1);
    assert.strictEqual(latest.lifecycleStatus, 'active');
    assert.strictEqual(latest.definitionSnapshot.title, 'Judul sesudah diuji');
    assert.deepStrictEqual(await mappedCriteria(latest.id), [criterion.id]);
    const untouched = await TestCaseVersionModel.findByPk(executed.id);
    assert.strictEqual(untouched?.definitionSnapshot.title, 'Judul awal');

    const activity = await TestCaseActivityModel.findOne({
      where: { testCaseId: testCase.id, testCaseVersionId: latest.id },
    });
    assert.strictEqual(activity?.actorId, qa.id);
    assert.strictEqual(activity?.metadata?.importId, result.importId);
  });

  test('an active Test Case that never ran is changed in place', async () => {
    const testCase = await importActive();
    const before = await findVersions(testCase.id);
    const result = await importRows('update', [row('Judul sebelum diuji')]);
    assert.strictEqual(result.updatedRows, 1);

    const versions = await findVersions(testCase.id);
    assert.strictEqual(versions.length, before.length);
    assert.strictEqual(versions.at(-1)?.definitionSnapshot.title, 'Judul sebelum diuji');
  });

  test('a row with the same content is skipped and never asks for a retest', async () => {
    const testCase = await importActive();
    const before = await findVersions(testCase.id);
    const result = await importRows('update', [row('Judul awal')]);
    assert.strictEqual(result.updatedRows, 0);
    assert.strictEqual(result.skippedRows, 1);
    assert.strictEqual((await findVersions(testCase.id)).length, before.length);
  });

  test('blank cells leave the stored values alone', async () => {
    await importDraftWithCriterion();
    const result = await importRows('update', [row('Hanya judul', ',,,,,,')]);
    assert.strictEqual(result.updatedRows, 1);

    const testCase = await findCase();
    assert.strictEqual(testCase.title, 'Hanya judul');
    assert.deepStrictEqual(
      [testCase.priority, testCase.scenarioKind, testCase.testType],
      ['high', 'negative', 'e2e'],
    );
    assert.deepStrictEqual(testCase.steps, ['Buka', 'Simpan']);
    assert.strictEqual(testCase.expectedResult, 'Tersimpan');
    assert.strictEqual(testCase.testData, 'Data A');
    assert.strictEqual(testCase.preconditions, 'Login');
  });

  test('a refused row fails alone: nothing of it is saved and the other rows go through', async () => {
    const active = await importActive();
    const activeRow = row('Tidak boleh berubah');
    const before = await findVersions(active.id);
    reference = `${reference}-NEW`;

    // Without a QA Subtask there is no proven scope, so an active Test Case may not change.
    const result = await importRows('update', [activeRow, row('Baris lain')], {});
    assert.strictEqual(result.failedRows, 1);
    assert.strictEqual(result.createdRows, 1);
    assert.match(result.errors[0].error, /^QA can edit draft Test Cases/);

    const reloaded = await TestCaseModel.findByPk(active.id);
    assert.strictEqual(reloaded?.title, 'Judul awal');
    assert.strictEqual((await findVersions(active.id)).length, before.length);
    assert.strictEqual((await findCase()).status, 'draft');
  });

  test('an archived Test Case is not changed', async () => {
    const testCase = await importActive();
    await testCase.update({ status: 'archived' });
    const result = await importRows('update', [row('Judul arsip')]);
    assert.strictEqual(result.failedRows, 1);
    assert.strictEqual((await findCase()).title, 'Judul awal');
  });
});
