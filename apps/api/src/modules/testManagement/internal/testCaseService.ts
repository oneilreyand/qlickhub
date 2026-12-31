import { Op, type Transaction } from 'sequelize';
import {
  CreateTestCaseInput,
  ListTestCasesQuery,
  ReplaceTestCaseVersionAcceptanceCriteriaInput,
  TaskTestExecutionWorkspace,
  TestCase,
  TestCaseScopeValidationResult,
  TestCaseVersionAcceptanceCriteriaResponse,
  TestCaseVersionCoverageSummary,
  TestRun,
  UpdateTestCaseInput,
  ValidateTestCaseScopeInput,
  WorkspaceRole,
} from '@qlick/contracts';

import { sequelize } from '../../../db/sequelize.js';
import {
  AcceptanceCriterionModel,
  QrisSandboxTransactionModel,
  RequirementModel,
  TaskActivityModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseImportRowModel,
  BugModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionAcceptanceCriterionModel,
  TestCaseVersionModel,
  TestRunModel,
  WorkspaceMemberModel,
} from '../../../db/models/index.js';
import { assertTaskAccessForActor } from '../../tasks/internal/taskAccess.js';
import { assertQaOwnsDraft } from '../../tasks/internal/qaFeatureScope.js';
import {
  contentForbidden,
  loadFeatureReadScope,
  readableTestCaseIds,
  type FeatureReadScope,
} from '../../tasks/internal/featureContentAccess.js';
import {
  assertCanCreateTestCase,
  assertCanDeleteTestCase,
  assertCanReadTestManagement,
  assertCanUpdateTestCase,
} from '../../../policies/testManagementPolicy.js';
import { requireActiveMember } from '../../../db/repositories/workspaceMemberRepository.js';
import { iso } from '../../../utils/dateUtils.js';
import { reliableNotificationOutboxService } from '../../notifications/reliableNotificationOutboxService.js';
import {
  type TestCaseWithLinks,
  type TestRunWithResult,
  formatRun,
  formatTestCase,
  hasDefinitionChanges,
  snapshotTestCase,
  testCaseIncludes,
  testRunIncludes,
} from './testManagementFormatters.js';
import {
  createRevisionWithCopiedMappings,
  validateQaDirectScope,
} from './testManagementValidation.js';

/** AUTH-013 / ADR-062: a Test Case follows the Features its Requirements belong to. */
export async function assertTestCaseReadable(
  workspaceId: string,
  testCase: { id: string; createdBy: string },
  scope: FeatureReadScope,
  actorId: string,
  transaction?: Transaction,
): Promise<void> {
  const readable = await readableTestCaseIds(workspaceId, [testCase], scope, actorId, transaction);
  if (!readable.has(testCase.id)) throw contentForbidden();
}

async function assertTestCaseIdReadable(
  workspaceId: string,
  testCaseId: string,
  actorId: string,
  role: WorkspaceRole,
  transaction?: Transaction,
): Promise<void> {
  const scope = await loadFeatureReadScope(workspaceId, actorId, role, transaction);
  if (scope === null) return;
  const testCase = await TestCaseModel.findOne({
    where: { id: testCaseId, workspaceId },
    attributes: ['id', 'createdBy'],
    transaction,
  });
  // A missing Test Case keeps the caller's own not-found answer.
  if (testCase) await assertTestCaseReadable(workspaceId, testCase, scope, actorId, transaction);
}

export async function listTestCaseVersionCoverage(
  workspaceId: string,
  testCaseId: string,
  actorId: string,
): Promise<TestCaseVersionCoverageSummary[]> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanReadTestManagement(membership.role);
  await assertTestCaseIdReadable(workspaceId, testCaseId, actorId, membership.role);
  const versions = await TestCaseVersionModel.findAll({
    where: { workspaceId, testCaseId },
    order: [['revision', 'DESC']],
  });
  if (versions.length === 0) throw new Error('NOT_FOUND: Test Case revision history not found.');
  const counts = await TestCaseVersionAcceptanceCriterionModel.findAll({
    where: { workspaceId, testCaseVersionId: versions.map((version) => version.id) },
  });
  return versions.map((version) => ({
    id: version.id,
    revision: version.revision,
    lifecycleStatus: version.lifecycleStatus,
    mappedCount: counts.filter(
      (mapping) => mapping.testCaseVersionId === version.id && mapping.mappingStatus === 'mapped',
    ).length,
    excludedCount: counts.filter(
      (mapping) => mapping.testCaseVersionId === version.id && mapping.mappingStatus === 'excluded',
    ).length,
    createdAt: iso(version.createdAt),
  }));
}

export async function replaceTestCaseVersionAcceptanceCriteria(
  actorId: string,
  input: ReplaceTestCaseVersionAcceptanceCriteriaInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<TestCaseVersionAcceptanceCriteriaResponse> {
  const uniqueCriterionIds = [
    ...new Set(input.mappings.map((mapping) => mapping.acceptanceCriterionId)),
  ];
  if (uniqueCriterionIds.length !== input.mappings.length) {
    throw new Error('BAD_REQUEST: Acceptance Criterion mappings must not contain duplicates.');
  }

  return sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
    assertCanCreateTestCase(membership.role);
    const version = await TestCaseVersionModel.findOne({
      where: {
        id: input.testCaseVersionId,
        testCaseId: input.testCaseId,
        workspaceId: input.workspaceId,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!version) throw new Error('NOT_FOUND: Test Case revision not found in this workspace.');
    if (version.lifecycleStatus !== 'draft') {
      throw new Error(
        'CONFLICT: Acceptance Criteria can only be mapped on a draft Test Case revision.',
      );
    }

    const requirementIds = Array.isArray(version.definitionSnapshot.requirementIds)
      ? version.definitionSnapshot.requirementIds.filter(
          (value): value is string => typeof value === 'string',
        )
      : [];
    const testCase = await TestCaseModel.findOne({
      where: { id: input.testCaseId, workspaceId: input.workspaceId },
      attributes: ['createdBy'],
      transaction,
    });
    if (!testCase) throw new Error('NOT_FOUND: Test Case not found in this workspace.');
    await assertQaOwnsDraft(
      input.workspaceId,
      { createdBy: testCase.createdBy, requirementIds },
      actorId,
      transaction,
    );

    const criteria = await AcceptanceCriterionModel.findAll({
      where: { workspaceId: input.workspaceId, id: uniqueCriterionIds },
      transaction,
    });
    if (
      criteria.length !== uniqueCriterionIds.length ||
      criteria.some((criterion) => !requirementIds.includes(criterion.requirementId))
    ) {
      throw new Error(
        'BAD_REQUEST: Every Acceptance Criterion must belong to a Requirement in this Test Case revision.',
      );
    }

    await TestCaseVersionAcceptanceCriterionModel.destroy({
      where: { workspaceId: input.workspaceId, testCaseVersionId: version.id },
      transaction,
    });
    await TestCaseVersionAcceptanceCriterionModel.bulkCreate(
      input.mappings.map((mapping) => ({
        workspaceId: input.workspaceId,
        testCaseVersionId: version.id,
        acceptanceCriterionId: mapping.acceptanceCriterionId,
        mappingStatus: mapping.mappingStatus,
        exclusionReason: mapping.exclusionReason || null,
        mappedBy: actorId,
      })),
      { transaction },
    );
    await TestCaseActivityModel.bulkCreate(
      input.mappings.map((mapping) => ({
        workspaceId: input.workspaceId,
        testCaseId: input.testCaseId,
        testCaseVersionId: version.id,
        actorId,
        action:
          mapping.mappingStatus === 'mapped' ? 'test_case_ac_mapped' : 'test_case_ac_excluded',
        metadata: {
          acceptanceCriterionId: mapping.acceptanceCriterionId,
          exclusionReason: mapping.exclusionReason || null,
          ...(options?.auditMetadata ?? {}),
        },
      })),
      { transaction },
    );
    return listTestCaseVersionAcceptanceCriteria(
      input.workspaceId,
      input.testCaseId,
      version.id,
      actorId,
      transaction,
    );
  });
}

export async function listTestCaseVersionAcceptanceCriteria(
  workspaceId: string,
  testCaseId: string,
  testCaseVersionId: string,
  actorId: string,
  transaction?: Transaction,
): Promise<TestCaseVersionAcceptanceCriteriaResponse> {
  const membership = await requireActiveMember(workspaceId, actorId, transaction);
  assertCanReadTestManagement(membership.role);
  await assertTestCaseIdReadable(workspaceId, testCaseId, actorId, membership.role, transaction);
  const version = await TestCaseVersionModel.findOne({
    where: { id: testCaseVersionId, testCaseId, workspaceId },
    transaction,
  });
  if (!version) throw new Error('NOT_FOUND: Test Case revision not found in this workspace.');
  const mappings = await TestCaseVersionAcceptanceCriterionModel.findAll({
    where: { workspaceId, testCaseVersionId },
    order: [['mappedAt', 'ASC']],
    transaction,
  });
  return {
    testCaseVersionId,
    mappings: mappings.map((mapping) => ({
      acceptanceCriterionId: mapping.acceptanceCriterionId,
      mappingStatus: mapping.mappingStatus,
      exclusionReason: mapping.exclusionReason || null,
      mappedBy: mapping.mappedBy,
      mappedAt: iso(mapping.mappedAt),
    })),
  };
}

export async function getTaskTestExecutions(
  workspaceId: string,
  taskId: string,
  actorId: string,
): Promise<TaskTestExecutionWorkspace> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanReadTestManagement(membership.role);

  const requestedTask = await TaskModel.findOne({ where: { id: taskId, workspaceId } });
  if (!requestedTask) {
    throw new Error('NOT_FOUND: Task not found in this workspace.');
  }

  const featureTask = requestedTask.parentTaskId
    ? await TaskModel.findOne({ where: { id: requestedTask.parentTaskId, workspaceId } })
    : requestedTask;
  if (!featureTask) {
    throw new Error('NOT_FOUND: Parent Feature not found in this workspace.');
  }

  await assertTaskAccessForActor(workspaceId, requestedTask, actorId, membership.role);

  const subtasks = await TaskModel.findAll({
    where: { workspaceId, parentTaskId: featureTask.id },
    attributes: ['id'],
  });
  const deliveryTaskIds = [featureTask.id, ...subtasks.map((subtask) => subtask.id)];
  const taskRequirementLinks = await TaskRequirementModel.findAll({
    where: { workspaceId, taskId: deliveryTaskIds },
    attributes: ['requirementId'],
  });
  const requirementIds = [...new Set(taskRequirementLinks.map((link) => link.requirementId))];

  if (requirementIds.length === 0) {
    return {
      workspaceId,
      requestedTaskId: requestedTask.id,
      featureTaskId: featureTask.id,
      executions: [],
    };
  }

  const scopedTestCaseLinks = await TestCaseRequirementModel.findAll({
    where: { workspaceId, requirementId: requirementIds },
    attributes: ['testCaseId'],
  });
  const testCaseIds = [...new Set(scopedTestCaseLinks.map((link) => link.testCaseId))];

  if (testCaseIds.length === 0) {
    return {
      workspaceId,
      requestedTaskId: requestedTask.id,
      featureTaskId: featureTask.id,
      executions: [],
    };
  }

  const [testCases, testRuns, revisions] = await Promise.all([
    TestCaseModel.findAll({
      where: { workspaceId, id: testCaseIds },
      include: testCaseIncludes,
      order: [['createdAt', 'ASC']],
    }),
    TestRunModel.findAll({
      where: { workspaceId, testCaseId: testCaseIds },
      include: testRunIncludes,
      order: [['startedAt', 'DESC']],
    }),
    TestCaseVersionModel.findAll({
      where: { workspaceId, testCaseId: testCaseIds },
      attributes: ['id', 'testCaseId', 'lifecycleStatus'],
      order: [['revision', 'DESC']],
    }),
  ]);

  const newestVersionByTestCase = new Map<string, TestCaseVersionModel>();
  const latestActiveVersionByTestCase = new Map<string, TestCaseVersionModel>();
  for (const version of revisions) {
    if (!newestVersionByTestCase.has(version.testCaseId)) {
      newestVersionByTestCase.set(version.testCaseId, version);
    }
    if (
      version.lifecycleStatus === 'active' &&
      !latestActiveVersionByTestCase.has(version.testCaseId)
    ) {
      latestActiveVersionByTestCase.set(version.testCaseId, version);
    }
  }

  // A Test Case sent back to draft keeps its old active revision, so only an active one may use it.
  const versionInForceByTestCase = new Map<string, string>();
  for (const testCase of testCases) {
    const version =
      (testCase.status === 'active' ? latestActiveVersionByTestCase.get(testCase.id) : undefined) ??
      newestVersionByTestCase.get(testCase.id);
    if (version) versionInForceByTestCase.set(testCase.id, version.id);
  }
  const mappings = await TestCaseVersionAcceptanceCriterionModel.findAll({
    where: {
      workspaceId,
      testCaseVersionId: [...versionInForceByTestCase.values()],
      mappingStatus: 'mapped',
    },
    attributes: ['testCaseVersionId', 'acceptanceCriterionId'],
    order: [['mappedAt', 'ASC']],
  });
  const criterionIdsByVersion = new Map<string, string[]>();
  for (const mapping of mappings) {
    const ids = criterionIdsByVersion.get(mapping.testCaseVersionId) ?? [];
    ids.push(mapping.acceptanceCriterionId);
    criterionIdsByVersion.set(mapping.testCaseVersionId, ids);
  }

  const runsByTestCase = new Map<string, TestRun[]>();
  for (const run of testRuns) {
    const formattedRun = formatRun(run as TestRunWithResult);
    const existing = runsByTestCase.get(run.testCaseId) || [];
    existing.push(formattedRun);
    runsByTestCase.set(run.testCaseId, existing);
  }

  return {
    workspaceId,
    requestedTaskId: requestedTask.id,
    featureTaskId: featureTask.id,
    executions: testCases.map((testCase) => {
      const runs = runsByTestCase.get(testCase.id) || [];
      const latestRun = runs[0] || null;
      const latestVersion = latestActiveVersionByTestCase.get(testCase.id);
      const needsRetest = Boolean(
        latestRun && latestVersion && latestRun.testCaseVersionId !== latestVersion.id,
      );
      return {
        testCase: formatTestCase(testCase as TestCaseWithLinks),
        latestRun,
        testRuns: runs,
        latestVersionId: latestVersion?.id,
        needsRetest,
        acceptanceCriterionIds:
          criterionIdsByVersion.get(versionInForceByTestCase.get(testCase.id) ?? '') ?? [],
      };
    }),
  };
}

export async function listTestCases(
  workspaceId: string,
  actorId: string,
  query?: ListTestCasesQuery,
): Promise<TestCase[]> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanReadTestManagement(membership.role);

  const where: Record<string | symbol, unknown> = { workspaceId };
  if (query?.status) {
    where.status = query.status;
  }
  if (query?.criticalRisk !== undefined) {
    where.criticalRisk = query.criticalRisk;
  }
  if (query?.search) {
    where[Op.or] = [
      { title: { [Op.iLike]: `%${query.search}%` } },
      { externalReference: { [Op.iLike]: `%${query.search}%` } },
    ];
  }

  if (query?.requirementId) {
    const links = await TestCaseRequirementModel.findAll({
      where: { workspaceId, requirementId: query.requirementId },
      attributes: ['testCaseId'],
    });
    const caseIds = links.map((l) => l.testCaseId);
    where.id = { [Op.in]: caseIds };
  }

  const testCases = await TestCaseModel.findAll({
    where,
    include: testCaseIncludes,
    order: [['createdAt', 'ASC']],
  });
  const scope = await loadFeatureReadScope(workspaceId, actorId, membership.role);
  const readable = await readableTestCaseIds(workspaceId, testCases, scope, actorId);
  return testCases
    .filter((testCase) => readable.has(testCase.id))
    .map((testCase) => formatTestCase(testCase as TestCaseWithLinks));
}

export async function getTestCase(
  workspaceId: string,
  testCaseId: string,
  actorId: string,
): Promise<TestCase> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanReadTestManagement(membership.role);

  const testCase = await TestCaseModel.findOne({
    where: { id: testCaseId, workspaceId },
    include: testCaseIncludes,
  });
  if (!testCase) {
    throw new Error('NOT_FOUND: Test Case not found in this workspace.');
  }
  await assertTestCaseReadable(
    workspaceId,
    testCase,
    await loadFeatureReadScope(workspaceId, actorId, membership.role),
    actorId,
  );
  return formatTestCase(testCase as TestCaseWithLinks);
}

export async function createTestCase(
  actorId: string,
  input: CreateTestCaseInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<TestCase> {
  const requirementIds = [...new Set(input.requirementIds)];
  if (requirementIds.length !== input.requirementIds.length) {
    throw new Error('BAD_REQUEST: Requirement links must not contain duplicates.');
  }

  const result = await sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
    assertCanCreateTestCase(membership.role);

    // ADR-058: a new Test Case has no Acceptance Criterion yet, so it always starts as a draft.
    if (input.status && input.status !== 'draft') {
      throw new Error(
        'FORBIDDEN: Test Case baru selalu berstatus draf. Pilih Acceptance Criterion yang diuji, lalu aktifkan.',
      );
    }
    if (input.qaSubtaskId) {
      const scopeResult = await validateQaDirectScope({
        workspaceId: input.workspaceId,
        actorId,
        requirementIds,
        qaSubtaskId: input.qaSubtaskId,
        transaction,
      });
      if (!scopeResult.valid) {
        throw new Error(`UNPROCESSABLE_ENTITY: ${scopeResult.errors.join('; ')}`);
      }
    }

    const requirements = await RequirementModel.findAll({
      where: { workspaceId: input.workspaceId, id: requirementIds },
      transaction,
    });
    if (requirements.length !== requirementIds.length) {
      throw new Error('BAD_REQUEST: Every Requirement must belong to this workspace.');
    }

    if (input.externalReference) {
      const existingRef = await TestCaseModel.findOne({
        where: { workspaceId: input.workspaceId, externalReference: input.externalReference },
        transaction,
      });
      if (existingRef) {
        throw new Error(
          `CONFLICT: External reference "${input.externalReference}" already exists in this workspace.`,
        );
      }
    }

    const created = await TestCaseModel.create(
      {
        workspaceId: input.workspaceId,
        externalReference: input.externalReference || null,
        title: input.title,
        description: input.description || null,
        testType: input.testType,
        priority: input.priority || 'medium',
        status: 'draft',
        preconditions: input.preconditions || null,
        steps: input.steps,
        expectedResult: input.expectedResult || null,
        testData: input.testData || null,
        scenarioKind: input.scenarioKind || 'positive',
        criticalRisk: input.criticalRisk ?? false,
        source: input.source || 'native',
        createdBy: actorId,
      },
      { transaction },
    );

    await TestCaseRequirementModel.bulkCreate(
      requirementIds.map((requirementId) => ({
        workspaceId: input.workspaceId,
        testCaseId: created.id,
        requirementId,
        linkedBy: actorId,
      })),
      { transaction },
    );

    const version = await TestCaseVersionModel.create(
      {
        workspaceId: input.workspaceId,
        testCaseId: created.id,
        revision: 1,
        lifecycleStatus: 'draft',
        definitionSnapshot: snapshotTestCase(created, requirementIds),
        authoredBy: actorId,
        origin: 'native_revision',
      },
      { transaction },
    );

    await TestCaseActivityModel.create(
      {
        workspaceId: input.workspaceId,
        testCaseId: created.id,
        testCaseVersionId: version.id,
        actorId,
        action: 'test_case_revision_created',
        metadata: {
          requirementIds,
          status: created.status,
          priority: created.priority,
          criticalRisk: created.criticalRisk,
          externalReference: created.externalReference,
          ...(options?.auditMetadata ?? {}),
        },
      },
      { transaction },
    );

    return created;
  });

  return getTestCase(input.workspaceId, result.id, actorId);
}

export async function updateTestCase(
  actorId: string,
  input: UpdateTestCaseInput,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<TestCase> {
  const { outboxIds } = await sequelize.transaction((transaction) =>
    applyTestCaseUpdate(actorId, input, transaction, options),
  );

  void reliableNotificationOutboxService.dispatch(outboxIds);

  return getTestCase(input.workspaceId, input.testCaseId, actorId);
}

/**
 * One Test Case change inside the caller's transaction: authorization, revision rules, criterion
 * mappings, and activity. The edit endpoint and spreadsheet update import share it (ADR-058).
 */
export async function applyTestCaseUpdate(
  actorId: string,
  input: UpdateTestCaseInput,
  transaction: Transaction,
  options?: { auditMetadata?: Record<string, unknown> },
): Promise<{ outboxIds: string[] }> {
  const membership = await requireActiveMember(input.workspaceId, actorId, transaction);
  const testCase = await TestCaseModel.findOne({
    where: { id: input.testCaseId, workspaceId: input.workspaceId },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!testCase) {
    throw new Error('NOT_FOUND: Test Case not found in this workspace.');
  }

  const previousStatus = testCase.status;
  const definitionChanges = hasDefinitionChanges(input);

  if (definitionChanges && input.status !== undefined && input.status !== previousStatus) {
    throw new Error(
      'BAD_REQUEST: Create or update a draft revision before submitting a separate lifecycle transition.',
    );
  }

  if (input.externalReference && input.externalReference !== testCase.externalReference) {
    const existingRef = await TestCaseModel.findOne({
      where: {
        workspaceId: input.workspaceId,
        externalReference: input.externalReference,
        id: { [Op.ne]: input.testCaseId },
      },
      transaction,
    });
    if (existingRef) {
      throw new Error(
        `CONFLICT: External reference "${input.externalReference}" already exists in this workspace.`,
      );
    }
  }

  const updates: Partial<TestCaseModel> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.description !== undefined) updates.description = input.description || null;
  if (input.testType !== undefined) updates.testType = input.testType;
  if (input.priority !== undefined) updates.priority = input.priority;
  if (input.status !== undefined) updates.status = input.status;
  if (input.preconditions !== undefined) updates.preconditions = input.preconditions || null;
  if (input.steps !== undefined) updates.steps = input.steps;
  if (input.expectedResult !== undefined) updates.expectedResult = input.expectedResult || null;
  if (input.testData !== undefined) updates.testData = input.testData || null;
  if (input.scenarioKind !== undefined) updates.scenarioKind = input.scenarioKind;
  if (input.criticalRisk !== undefined) updates.criticalRisk = input.criticalRisk;
  if (input.externalReference !== undefined)
    updates.externalReference = input.externalReference || null;

  const currentRequirementLinks = await TestCaseRequirementModel.findAll({
    where: { workspaceId: input.workspaceId, testCaseId: input.testCaseId },
    attributes: ['requirementId'],
    transaction,
  });
  let requirementIds = currentRequirementLinks.map((link) => link.requirementId);
  if (membership.role === 'qa' && previousStatus === 'draft') {
    await assertQaOwnsDraft(
      input.workspaceId,
      { createdBy: testCase.createdBy, requirementIds },
      actorId,
      transaction,
    );
  }

  let latestVersion = await TestCaseVersionModel.findOne({
    where: { workspaceId: input.workspaceId, testCaseId: input.testCaseId },
    order: [['revision', 'DESC']],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!latestVersion) {
    // DATA-005: Deterministically heal unversioned Test Cases (e.g. from intake or legacy persistence)
    latestVersion = await TestCaseVersionModel.create(
      {
        workspaceId: input.workspaceId,
        testCaseId: testCase.id,
        revision: 1,
        lifecycleStatus: testCase.status,
        definitionSnapshot: snapshotTestCase(testCase, requirementIds),
        authoredBy: testCase.createdBy || actorId,
        publishedBy: testCase.status === 'active' ? testCase.createdBy || actorId : null,
        publishedAt: testCase.status === 'active' ? testCase.createdAt || new Date() : null,
        origin: 'legacy_backfill',
      },
      { transaction },
    );
  }

  if (input.requirementIds) {
    const uniqueReqIds = [...new Set(input.requirementIds)];
    const reqs = await RequirementModel.findAll({
      where: { workspaceId: input.workspaceId, id: uniqueReqIds },
      transaction,
    });
    if (reqs.length !== uniqueReqIds.length) {
      throw new Error('BAD_REQUEST: Every Requirement must belong to this workspace.');
    }

    await TestCaseRequirementModel.destroy({
      where: { workspaceId: input.workspaceId, testCaseId: input.testCaseId },
      transaction,
    });

    await TestCaseRequirementModel.bulkCreate(
      uniqueReqIds.map((reqId) => ({
        workspaceId: input.workspaceId,
        testCaseId: input.testCaseId,
        requirementId: reqId,
        linkedBy: actorId,
      })),
      { transaction },
    );
    requirementIds = uniqueReqIds;
  }

  let qaActivationSubtask: TaskModel | null = null;
  const requiresQaScopeValidation =
    membership.role === 'qa' &&
    ((previousStatus === 'draft' && input.status === 'active') ||
      (previousStatus === 'active' && definitionChanges));

  if (requiresQaScopeValidation) {
    if (input.qaSubtaskId) {
      const scopeResult = await validateQaDirectScope({
        workspaceId: input.workspaceId,
        actorId,
        requirementIds,
        qaSubtaskId: input.qaSubtaskId,
        transaction,
      });
      if (!scopeResult.valid) {
        throw new Error(`UNPROCESSABLE_ENTITY: ${scopeResult.errors.join('; ')}`);
      }
      qaActivationSubtask = scopeResult.qaSubtask;
    } else if (previousStatus === 'draft' && input.status === 'active') {
      // Direct activation without explicit qaSubtaskId attempts single-feature scope discovery
      const scopeResult = await validateQaDirectScope({
        workspaceId: input.workspaceId,
        actorId,
        requirementIds,
        transaction,
      });
      if (!scopeResult.valid) {
        throw new Error(`UNPROCESSABLE_ENTITY: ${scopeResult.errors.join('; ')}`);
      }
      qaActivationSubtask = scopeResult.qaSubtask;
    }
  }
  assertCanUpdateTestCase(
    membership.role,
    previousStatus,
    input.status,
    definitionChanges,
    Boolean(qaActivationSubtask),
  );

  // ADR-057: once a revision is active its AC mapping is frozen, so an unmapped Test Case could
  // never count as coverage. Applies to every role that may activate.
  if (input.status === 'active' && previousStatus !== 'active') {
    const mappedCriteria = await TestCaseVersionAcceptanceCriterionModel.count({
      where: {
        workspaceId: input.workspaceId,
        testCaseVersionId: latestVersion.id,
        mappingStatus: 'mapped',
      },
      transaction,
    });
    if (mappedCriteria === 0) {
      throw new Error(
        'UNPROCESSABLE_ENTITY: Pilih minimal satu Acceptance Criterion yang diuji sebelum mengaktifkan Test Case.',
      );
    }
  }

  await testCase.update(updates, { transaction });

  let activityAction:
    'test_case_updated' | 'test_case_revision_created' | 'test_case_revision_status_changed';
  let activityVersionId: string;

  if (definitionChanges) {
    if (previousStatus === 'active') {
      const runCount = await TestRunModel.count({
        where: { workspaceId: input.workspaceId, testCaseId: input.testCaseId },
        transaction,
      });

      if (runCount === 0) {
        // Belum pernah dijalankan → ubah langsung revisi aktif.
        // Hanya definitionSnapshot yang berubah: authoredBy/publishedBy/publishedAt tetap
        // milik revisi asli (dijaga trigger validate_test_case_version_update). Editor
        // dicatat lewat TestCaseActivity (actorId) di bawah.
        await latestVersion.update(
          { definitionSnapshot: snapshotTestCase(testCase, requirementIds) },
          { transaction },
        );
        activityAction = 'test_case_updated';
        activityVersionId = latestVersion.id;
      } else {
        // Sudah pernah dijalankan → buat revisi baru (revision+1, active, publishedBy=QA), salin mapping AC, revisi lama tidak diubah
        const revision = await createRevisionWithCopiedMappings({
          workspaceId: input.workspaceId,
          testCase,
          requirementIds,
          latestVersion,
          lifecycleStatus: 'active',
          actorId,
          transaction,
        });
        activityAction = 'test_case_revision_created';
        activityVersionId = revision.id;
      }
    } else {
      // previousStatus === 'draft' -> creates new draft revision
      const revision = await createRevisionWithCopiedMappings({
        workspaceId: input.workspaceId,
        testCase,
        requirementIds,
        latestVersion,
        lifecycleStatus: 'draft',
        actorId,
        transaction,
      });
      activityAction = 'test_case_revision_created';
      activityVersionId = revision.id;
    }
  } else {
    const requestedStatus = input.status || previousStatus;
    if (requestedStatus === previousStatus) {
      throw new Error('BAD_REQUEST: No Test Case definition or lifecycle change was provided.');
    }

    const requiresImmutableLifecycleRevision =
      (previousStatus === 'draft' && requestedStatus === 'active') ||
      (previousStatus === 'active' && requestedStatus === 'draft');
    if (requiresImmutableLifecycleRevision) {
      const revision = await createRevisionWithCopiedMappings({
        workspaceId: input.workspaceId,
        testCase,
        requirementIds,
        latestVersion,
        lifecycleStatus: requestedStatus,
        actorId,
        transaction,
      });
      activityVersionId = revision.id;
    } else {
      await latestVersion.update(
        requestedStatus === 'active'
          ? { lifecycleStatus: 'active', publishedBy: actorId, publishedAt: new Date() }
          : requestedStatus === 'draft'
            ? { lifecycleStatus: 'draft', publishedBy: null, publishedAt: null }
            : { lifecycleStatus: requestedStatus },
        { transaction },
      );
      activityVersionId = latestVersion.id;
    }
    activityAction = 'test_case_revision_status_changed';
  }

  await TestCaseActivityModel.create(
    {
      workspaceId: input.workspaceId,
      testCaseId: input.testCaseId,
      testCaseVersionId: activityVersionId,
      actorId,
      action: activityAction,
      metadata: {
        previousStatus,
        newStatus: input.status || previousStatus,
        updatedFields: Object.keys(updates),
        revisionId: activityVersionId,
        ...(options?.auditMetadata ?? {}),
      },
    },
    { transaction },
  );

  if (!qaActivationSubtask || previousStatus !== 'draft' || input.status !== 'active') {
    return { outboxIds: [] };
  }
  if (!qaActivationSubtask.parentTaskId) {
    throw new Error('CONFLICT: Assigned QA Subtask must belong to a root Feature.');
  }
  const featureTaskId = qaActivationSubtask.parentTaskId;

  const poMembers = await WorkspaceMemberModel.findAll({
    where: { workspaceId: input.workspaceId, role: 'po' },
    attributes: ['userId'],
    transaction,
  });
  const outboxIds = await reliableNotificationOutboxService.enqueue(
    `test-case-activated:${testCase.id}:${activityVersionId}`,
    poMembers
      .map((member) => member.userId)
      .filter((userId) => userId !== actorId)
      .map((userId) => ({
        userId,
        workspaceId: input.workspaceId,
        taskId: featureTaskId,
        actorId,
        type: 'status_change' as const,
        title: 'Test Case siap dijalankan',
        message: `QA mengaktifkan Test Case "${testCase.title}" untuk pengujian Feature ini.`,
        payload: {
          testCaseId: testCase.id,
          featureTaskId,
          action: 'test_case_activated',
        },
      })),
    transaction,
  );
  return { outboxIds };
}

export async function validateTestCaseScope(
  workspaceId: string,
  actorId: string,
  input: ValidateTestCaseScopeInput,
): Promise<TestCaseScopeValidationResult> {
  const membership = await requireActiveMember(workspaceId, actorId);
  assertCanCreateTestCase(membership.role);
  const result = await validateQaDirectScope({
    workspaceId,
    actorId,
    requirementIds: input.requirementIds,
    qaSubtaskId: input.qaSubtaskId,
  });
  return {
    valid: result.valid,
    errors: result.errors,
    missingRequirementIds: result.missingRequirementIds,
    featureTaskId: result.featureTaskId,
  };
}

export async function deleteTestCase(
  workspaceId: string,
  testCaseId: string,
  actorId: string,
): Promise<void> {
  return sequelize.transaction(async (transaction) => {
    const membership = await requireActiveMember(workspaceId, actorId, transaction);
    const testCase = await TestCaseModel.findOne({
      where: { id: testCaseId, workspaceId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!testCase) {
      throw new Error('NOT_FOUND: Test Case not found in this workspace.');
    }

    assertCanDeleteTestCase(membership.role, actorId, testCase.createdBy);

    const [testRunCount, qrisCount] = await Promise.all([
      TestRunModel.count({ where: { workspaceId, testCaseId }, transaction }),
      QrisSandboxTransactionModel.count({ where: { workspaceId, testCaseId }, transaction }),
    ]);

    if (testRunCount > 0 || qrisCount > 0) {
      throw new Error(
        'CONFLICT: Test Case tidak dapat dihapus karena sudah memiliki riwayat eksekusi pengujian.',
      );
    }

    const followedUpBugs = await BugModel.count({
      where: { workspaceId, followUpTestCaseId: testCaseId },
      transaction,
    });
    if (followedUpBugs > 0) {
      throw new Error(
        `CONFLICT: Test Case tidak dapat dihapus karena dipakai sebagai tindak lanjut Bug production (${followedUpBugs} Bug). Ganti dulu Test Case tindak lanjut di Bug itu.`,
      );
    }

    const versions = await TestCaseVersionModel.findAll({
      where: { workspaceId, testCaseId },
      attributes: ['id'],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const versionIds = versions.map((v) => v.id);

    const reqLinks = await TestCaseRequirementModel.findAll({
      where: { workspaceId, testCaseId },
      attributes: ['requirementId'],
      transaction,
    });
    const requirementIds = reqLinks.map((l) => l.requirementId);

    let featureTaskIds: string[] = [];
    if (requirementIds.length > 0) {
      const taskReqs = await TaskRequirementModel.findAll({
        where: { workspaceId, requirementId: requirementIds },
        attributes: ['taskId'],
        transaction,
      });
      const taskIds = [...new Set(taskReqs.map((r) => r.taskId))];
      if (taskIds.length > 0) {
        const tasks = await TaskModel.findAll({
          where: { workspaceId, id: taskIds },
          attributes: ['id', 'parentTaskId'],
          transaction,
        });
        featureTaskIds = [...new Set(tasks.map((t) => t.parentTaskId || t.id))];
      }
    }

    if (versionIds.length > 0) {
      await TestCaseVersionAcceptanceCriterionModel.destroy({
        where: { workspaceId, testCaseVersionId: versionIds },
        transaction,
      });
    }

    await TestCaseActivityModel.destroy({
      where: { workspaceId, testCaseId },
      transaction,
    });

    await TestCaseVersionModel.destroy({
      where: { workspaceId, testCaseId },
      transaction,
    });

    await TestCaseRequirementModel.destroy({
      where: { workspaceId, testCaseId },
      transaction,
    });

    await TestCaseImportRowModel.update(
      { testCaseId: null },
      { where: { testCaseId }, transaction },
    );

    await sequelize.query(
      `DELETE FROM legacy_requirement_test_case_migrations WHERE workspace_id = :workspaceId AND test_case_id = :testCaseId`,
      { replacements: { workspaceId, testCaseId }, transaction },
    );

    for (const featureTaskId of featureTaskIds) {
      await TaskActivityModel.create(
        {
          workspaceId,
          taskId: featureTaskId,
          actorId,
          action: 'test_case_deleted',
          metadataJson: {
            testCaseId: testCase.id,
            title: testCase.title,
            externalReference: testCase.externalReference || null,
            revisionCount: versions.length,
            deletedBy: actorId,
          },
        },
        { transaction },
      );
    }

    await testCase.destroy({ transaction });
  });
}
