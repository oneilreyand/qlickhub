import { Op } from 'sequelize';
import {
  RequirementModel,
  AcceptanceCriterionModel,
  RequirementTestCaseModel,
  TaskModel,
  TaskRequirementModel,
  QaDocumentModel,
  TaskDocumentModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestRunModel,
  TestResultModel,
} from '../../db/models/index.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { readableFeatureIdsForActor } from '../tasks/internal/taskAccess.js';
import { iso } from '../../utils/dateUtils.js';
import { formatDocument } from '../qaDocuments/qaDocumentService.js';
import {
  formatAcceptanceCriterion,
  formatRequirement,
} from '../requirements/requirementService.js';
import {
  RequirementTestCase,
  CreateRequirementTestCaseInput,
  WorkspaceTraceabilitySummary,
  TraceabilityMatrixNode,
  TraceabilityCoverageStatus,
  Task,
  ParentTaskDeliveryTrace,
  DeliveryTraceStructuralStatus,
  DeliveryTraceExecutionStatus,
  DeliveryTraceSummaryData,
  FeatureDeliveryTraceSummaryItem,
  WorkspaceDeliveryTraceSummaries,
  TestCaseStatus,
} from '@qlick/contracts';

type TestCaseLike =
  | RequirementTestCaseModel
  | (Pick<
      RequirementTestCaseModel,
      'id' | 'workspaceId' | 'requirementId' | 'title' | 'testType' | 'status' | 'createdBy'
    > & {
      executionDetails?: string | null;
      createdAt?: Date | string | null;
      updatedAt?: Date | string | null;
    });

function formatTestCase(tc: TestCaseLike): RequirementTestCase {
  const json: Omit<TestCaseLike, 'toJSON'> =
    'toJSON' in tc && typeof tc.toJSON === 'function' ? tc.toJSON() : tc;
  return {
    id: json.id,
    workspaceId: json.workspaceId,
    requirementId: json.requirementId,
    title: json.title,
    testType: json.testType,
    status: json.status,
    executionDetails: json.executionDetails || null,
    createdBy: json.createdBy,
    createdAt: iso(json.createdAt),
    updatedAt: iso(json.updatedAt),
  };
}

function toDeliveryTraceTestStatus(result: TestResultModel | undefined): TestCaseStatus {
  if (!result) return 'pending';
  if (result.status === 'blocked') return 'failed';
  return result.status;
}

function computeDeliveryTraceCounts(params: {
  activeRequirementIds: string[];
  totalFeatureSubtasks: number;
  linkedImplementingSubtaskCount: number;
  implementingSubtaskCountByRequirement: Map<string, number>;
  testCaseStatusesByRequirement: Map<string, TestCaseStatus[]>;
  totalTestCasesCount: number;
}): DeliveryTraceSummaryData {
  const {
    activeRequirementIds,
    totalFeatureSubtasks,
    linkedImplementingSubtaskCount,
    implementingSubtaskCountByRequirement,
    testCaseStatusesByRequirement,
    totalTestCasesCount,
  } = params;

  let requirementsWithImplementingSubtasks = 0;
  let requirementsWithTestCases = 0;
  let fullyCoveredRequirements = 0;
  let passedTestCases = 0;
  let failedTestCases = 0;
  let pendingTestCases = 0;
  let skippedTestCases = 0;

  for (const requirementId of activeRequirementIds) {
    const implCount = implementingSubtaskCountByRequirement.get(requirementId) ?? 0;
    const statuses = testCaseStatusesByRequirement.get(requirementId) ?? [];
    if (implCount > 0) requirementsWithImplementingSubtasks += 1;
    if (statuses.length > 0) requirementsWithTestCases += 1;
    if (implCount > 0 && statuses.length > 0) fullyCoveredRequirements += 1;
    for (const status of statuses) {
      if (status === 'passed') passedTestCases += 1;
      else if (status === 'failed') failedTestCases += 1;
      else if (status === 'pending') pendingTestCases += 1;
      else if (status === 'skipped') skippedTestCases += 1;
    }
  }

  const totalRequirements = activeRequirementIds.length;
  const executedTestCases = passedTestCases + failedTestCases;

  return {
    structural: {
      totalRequirements,
      totalFeatureSubtasks,
      linkedImplementingSubtasks: linkedImplementingSubtaskCount,
      unlinkedSubtasks: totalFeatureSubtasks - linkedImplementingSubtaskCount,
      requirementsWithImplementingSubtasks,
      requirementsWithTestCases,
      fullyCoveredRequirements,
      missingImplementationRequirements: totalRequirements - requirementsWithImplementingSubtasks,
      missingTestCaseRequirements: totalRequirements - requirementsWithTestCases,
      coveragePercent: percentage(fullyCoveredRequirements, totalRequirements),
    },
    execution: {
      totalTestCases: totalTestCasesCount,
      executedTestCases,
      passedTestCases,
      failedTestCases,
      pendingTestCases,
      skippedTestCases,
      passRatePercent: percentage(passedTestCases, executedTestCases),
    },
  };
}

/**
 * Versioned QA Desk test cases (test_case_requirements) linked to the given Requirements, mapped to the
 * delivery-trace test-case shape. Status comes from the latest completed run for this Feature:
 * passed / failed (blocked counts as failed) / skipped, or pending when no result exists yet.
 * Draft and archived test cases are excluded: only active cases count as coverage.
 */
async function loadVersionedRequirementTestCases(
  workspaceId: string,
  featureTaskId: string,
  requirementIds: string[],
): Promise<RequirementTestCase[]> {
  if (requirementIds.length === 0) return [];
  const links = await TestCaseRequirementModel.findAll({
    where: { workspaceId, requirementId: { [Op.in]: requirementIds } },
  });
  if (links.length === 0) return [];

  const testCaseIds = [...new Set(links.map((link) => link.testCaseId))];
  const [cases, runs] = await Promise.all([
    TestCaseModel.findAll({
      where: { workspaceId, id: { [Op.in]: testCaseIds }, status: 'active' },
    }),
    TestRunModel.findAll({
      where: {
        workspaceId,
        featureTaskId,
        testCaseId: { [Op.in]: testCaseIds },
        status: 'completed',
      },
      order: [
        ['completedAt', 'DESC'],
        ['createdAt', 'DESC'],
      ],
    }),
  ]);
  const caseById = new Map(cases.map((testCase) => [testCase.id, testCase]));

  const latestRunByCase = new Map<string, TestRunModel>();
  for (const run of runs) {
    if (!latestRunByCase.has(run.testCaseId)) latestRunByCase.set(run.testCaseId, run);
  }
  const latestRunIds = [...latestRunByCase.values()].map((run) => run.id);
  const results =
    latestRunIds.length > 0
      ? await TestResultModel.findAll({
          where: { workspaceId, testRunId: { [Op.in]: latestRunIds } },
        })
      : [];
  const resultByRun = new Map(results.map((result) => [result.testRunId, result]));

  const statusFor = (testCaseId: string): RequirementTestCase['status'] => {
    const run = latestRunByCase.get(testCaseId);
    return toDeliveryTraceTestStatus(run ? resultByRun.get(run.id) : undefined);
  };

  const mapped: RequirementTestCase[] = [];
  for (const link of links) {
    const testCase = caseById.get(link.testCaseId);
    if (!testCase) continue;
    mapped.push(
      formatTestCase({
        id: testCase.id,
        workspaceId,
        requirementId: link.requirementId,
        title: testCase.title,
        testType: testCase.testType,
        status: statusFor(testCase.id),
        executionDetails: null,
        createdBy: testCase.createdBy,
        createdAt: testCase.createdAt,
        updatedAt: testCase.updatedAt,
      }),
    );
  }
  return mapped;
}

function percentage(numerator: number, denominator: number): number | null {
  if (denominator === 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function structuralStatus(
  implementingSubtasks: number,
  testCases: number,
): DeliveryTraceStructuralStatus {
  if (implementingSubtasks > 0 && testCases > 0) return 'complete';
  if (implementingSubtasks === 0 && testCases > 0) return 'missing_implementation';
  if (implementingSubtasks > 0 && testCases === 0) return 'missing_tests';
  return 'missing_implementation_and_tests';
}

function executionStatus(
  passed: number,
  failed: number,
  pending: number,
  skipped: number,
): DeliveryTraceExecutionStatus {
  if (failed > 0) return 'failing';
  if (passed === 0) return 'not_run';
  if (pending > 0 || skipped > 0) return 'incomplete';
  return 'passing';
}

function formatTask(t: TaskModel | Record<string, unknown>): Task {
  const raw = t as Record<string, unknown> & { toJSON?: () => Record<string, unknown> };
  const json = typeof raw.toJSON === 'function' ? raw.toJSON() : raw;
  return {
    id: json.id as string,
    workspaceId: json.workspaceId as string,
    folderId: (json.folderId as string | null | undefined) || null,
    parentTaskId: (json.parentTaskId as string | null | undefined) || null,
    deliveryArea: (json.deliveryArea as Task['deliveryArea'] | undefined) || null,
    title: json.title as string,
    description: (json.description as string | null | undefined) || null,
    status: json.status as Task['status'],
    priority: json.priority as Task['priority'],
    position: (json.position as number | undefined) ?? 0,
    assigneeId: (json.assigneeId as string | null | undefined) || null,
    reporterId: json.reporterId as string,
    startDate: (json.startDate as string | null | undefined) || null,
    dueDate: (json.dueDate as string | null | undefined) || null,
    completedAt: json.completedAt ? iso(json.completedAt as Date | string) : null,
    createdAt: iso(json.createdAt as Date | string | null | undefined),
    updatedAt: iso(json.updatedAt as Date | string | null | undefined),
  };
}

export class TraceabilityService {
  async getParentTaskDeliveryTrace(
    workspaceId: string,
    requestedTaskId: string,
    actorId: string,
  ): Promise<ParentTaskDeliveryTrace> {
    await requireActiveMember(workspaceId, actorId);

    const requestedTask = await TaskModel.findOne({
      where: { id: requestedTaskId, workspaceId },
    });
    if (!requestedTask) {
      throw new Error('NOT_FOUND: Task not found in this workspace.');
    }

    let featureTask = requestedTask;
    if (requestedTask.parentTaskId) {
      const parentTask = await TaskModel.findOne({
        where: { id: requestedTask.parentTaskId, workspaceId },
      });
      if (!parentTask) {
        throw new Error('NOT_FOUND: Parent Feature / Story was not found in this workspace.');
      }
      featureTask = parentTask;
    }

    const featureSubtasks = await TaskModel.findAll({
      where: { workspaceId, parentTaskId: featureTask.id },
      order: [['createdAt', 'ASC']],
    });
    const featureTaskIds = [featureTask.id, ...featureSubtasks.map((task) => task.id)];
    const requirementLinks = await TaskRequirementModel.findAll({
      where: {
        workspaceId,
        taskId: { [Op.in]: featureTaskIds },
      },
      order: [['createdAt', 'ASC']],
    });
    const requirementIds = [...new Set(requirementLinks.map((link) => link.requirementId))];

    const [requirements, acceptanceCriteria, testCases] =
      requirementIds.length > 0
        ? await Promise.all([
            RequirementModel.findAll({
              where: { workspaceId, id: { [Op.in]: requirementIds } },
              order: [['code', 'ASC']],
            }),
            AcceptanceCriterionModel.findAll({
              where: { workspaceId, requirementId: { [Op.in]: requirementIds } },
              order: [
                ['requirementId', 'ASC'],
                ['sequence', 'ASC'],
              ],
            }),
            RequirementTestCaseModel.findAll({
              where: { workspaceId, requirementId: { [Op.in]: requirementIds } },
              order: [['createdAt', 'ASC']],
            }),
          ])
        : [[], [], []];
    // Legacy requirement test cases plus the versioned QA Desk test cases. Without the versioned
    // source the trace reported "no test results" for Features tested through the QA Desk.
    const versionedTestCases = await loadVersionedRequirementTestCases(
      workspaceId,
      featureTask.id,
      requirementIds,
    );

    const featureSubtaskById = new Map(featureSubtasks.map((task) => [task.id, task]));
    const linkedFeatureSubtaskIds = new Set<string>();
    const requirementSubtasks = new Map<string, TaskModel[]>();
    for (const link of requirementLinks) {
      const subtask = featureSubtaskById.get(link.taskId);
      if (!subtask) continue;
      linkedFeatureSubtaskIds.add(subtask.id);
      const linkedSubtasks = requirementSubtasks.get(link.requirementId) || [];
      linkedSubtasks.push(subtask);
      requirementSubtasks.set(link.requirementId, linkedSubtasks);
    }

    const criteriaByRequirement = new Map<string, AcceptanceCriterionModel[]>();
    for (const criterion of acceptanceCriteria) {
      const criteria = criteriaByRequirement.get(criterion.requirementId) || [];
      criteria.push(criterion);
      criteriaByRequirement.set(criterion.requirementId, criteria);
    }

    const allTestCases: RequirementTestCase[] = [
      ...testCases.map(formatTestCase),
      ...versionedTestCases,
    ];
    const testCasesByRequirement = new Map<string, RequirementTestCase[]>();
    for (const testCase of allTestCases) {
      const linkedTestCases = testCasesByRequirement.get(testCase.requirementId) || [];
      linkedTestCases.push(testCase);
      testCasesByRequirement.set(testCase.requirementId, linkedTestCases);
    }

    const requirementNodes = requirements.map((requirement) => {
      const implementingSubtasks = requirementSubtasks.get(requirement.id) || [];
      const criteria = criteriaByRequirement.get(requirement.id) || [];
      const linkedTestCases = testCasesByRequirement.get(requirement.id) || [];
      const passed = linkedTestCases.filter((testCase) => testCase.status === 'passed').length;
      const failed = linkedTestCases.filter((testCase) => testCase.status === 'failed').length;
      const pending = linkedTestCases.filter((testCase) => testCase.status === 'pending').length;
      const skipped = linkedTestCases.filter((testCase) => testCase.status === 'skipped').length;

      return {
        requirement: formatRequirement(requirement),
        acceptanceCriteria: criteria.map(formatAcceptanceCriterion),
        implementingSubtasks: implementingSubtasks.map(formatTask),
        testCases: linkedTestCases,
        testCaseLinkBasis: 'legacy_requirement' as const,
        acceptanceCriterionCoverageAvailable: false as const,
        structuralStatus: structuralStatus(implementingSubtasks.length, linkedTestCases.length),
        executionStatus: executionStatus(passed, failed, pending, skipped),
        totalAcceptanceCriteria: criteria.length,
        totalImplementingSubtasks: implementingSubtasks.length,
        totalTestCases: linkedTestCases.length,
        executedTestCases: passed + failed,
        passedTestCases: passed,
        failedTestCases: failed,
        pendingTestCases: pending,
        skippedTestCases: skipped,
      };
    });

    const unlinkedSubtasks = featureSubtasks.filter(
      (task) => !linkedFeatureSubtaskIds.has(task.id),
    );

    return {
      workspaceId,
      requestedTaskId,
      featureTask: formatTask(featureTask),
      featureSubtasks: featureSubtasks.map(formatTask),
      unlinkedSubtasks: unlinkedSubtasks.map(formatTask),
      testCaseLinkBasis: 'legacy_requirement',
      acceptanceCriterionCoverageAvailable: false,
      ...computeDeliveryTraceCounts({
        activeRequirementIds: requirements.map((requirement) => requirement.id),
        totalFeatureSubtasks: featureSubtasks.length,
        linkedImplementingSubtaskCount: linkedFeatureSubtaskIds.size,
        implementingSubtaskCountByRequirement: new Map(
          [...requirementSubtasks.entries()].map(([id, tasks]) => [id, tasks.length]),
        ),
        testCaseStatusesByRequirement: new Map(
          [...testCasesByRequirement.entries()].map(([id, cases]) => [
            id,
            cases.map((tc) => tc.status),
          ]),
        ),
        totalTestCasesCount: allTestCases.length,
      }),
      requirements: requirementNodes,
    };
  }

  /**
   * Batched delivery-trace summaries for Task Hub (BATCH-DELIVERY-TRACE, PERF-001).
   * Runs a bounded constant set of queries regardless of how many Features are requested (1..100)
   * and enforces AUTH-013 per Feature: Developer/QA receive `status: 'forbidden'` with null counts
   * for any Feature outside their readable scope (without disclosing existence).
   */
  async listWorkspaceDeliveryTraceSummaries(
    workspaceId: string,
    requestedFeatureTaskIds: string[],
    actorId: string,
  ): Promise<WorkspaceDeliveryTraceSummaries> {
    const member = await requireActiveMember(workspaceId, actorId);
    const uniqueFeatureTaskIds = [...new Set(requestedFeatureTaskIds)];
    if (uniqueFeatureTaskIds.length === 0) {
      return { workspaceId, items: [] };
    }

    const isRestrictedActor = member.role === 'dev' || member.role === 'qa';
    const readableFeatureIdSet = isRestrictedActor
      ? new Set(await readableFeatureIdsForActor(workspaceId, actorId))
      : null;

    const candidateIds = readableFeatureIdSet
      ? uniqueFeatureTaskIds.filter((id) => readableFeatureIdSet.has(id))
      : uniqueFeatureTaskIds;

    if (candidateIds.length === 0) {
      return {
        workspaceId,
        items: uniqueFeatureTaskIds.map((featureTaskId) => ({
          featureTaskId,
          status: 'forbidden',
          structural: null,
          execution: null,
        })),
      };
    }

    const existingRoots = await TaskModel.findAll({
      where: {
        workspaceId,
        id: { [Op.in]: candidateIds },
        parentTaskId: null,
      },
      attributes: ['id'],
    });
    const existingRootIdSet = new Set(existingRoots.map((task) => task.id));
    const existingFeatureIds = candidateIds.filter((id) => existingRootIdSet.has(id));

    if (existingFeatureIds.length === 0) {
      return {
        workspaceId,
        items: uniqueFeatureTaskIds.map((featureTaskId) => ({
          featureTaskId,
          status: isRestrictedActor ? 'forbidden' : 'not_found',
          structural: null,
          execution: null,
        })),
      };
    }

    const subtasks = await TaskModel.findAll({
      where: { workspaceId, parentTaskId: { [Op.in]: existingFeatureIds } },
      attributes: ['id', 'parentTaskId'],
    });
    const subtaskIdsByFeature = new Map<string, Set<string>>(
      existingFeatureIds.map((id) => [id, new Set<string>()]),
    );
    const featureIdByTaskId = new Map<string, string>(existingFeatureIds.map((id) => [id, id]));
    for (const subtask of subtasks) {
      if (!subtask.parentTaskId) continue;
      featureIdByTaskId.set(subtask.id, subtask.parentTaskId);
      subtaskIdsByFeature.get(subtask.parentTaskId)?.add(subtask.id);
    }

    const allRequirementLinks = await TaskRequirementModel.findAll({
      where: { workspaceId, taskId: { [Op.in]: [...featureIdByTaskId.keys()] } },
      attributes: ['taskId', 'requirementId'],
    });
    const requirementIdsByFeature = new Map<string, Set<string>>(
      existingFeatureIds.map((id) => [id, new Set<string>()]),
    );
    const linkedSubtaskIdsByFeature = new Map<string, Set<string>>(
      existingFeatureIds.map((id) => [id, new Set<string>()]),
    );
    const implCountByFeatureAndReq = new Map<string, Map<string, number>>();
    const allRequirementIds = new Set<string>();

    for (const link of allRequirementLinks) {
      const featureId = featureIdByTaskId.get(link.taskId);
      if (!featureId) continue;
      requirementIdsByFeature.get(featureId)?.add(link.requirementId);
      allRequirementIds.add(link.requirementId);

      if (subtaskIdsByFeature.get(featureId)?.has(link.taskId)) {
        linkedSubtaskIdsByFeature.get(featureId)?.add(link.taskId);
        let reqMap = implCountByFeatureAndReq.get(featureId);
        if (!reqMap) {
          reqMap = new Map<string, number>();
          implCountByFeatureAndReq.set(featureId, reqMap);
        }
        reqMap.set(link.requirementId, (reqMap.get(link.requirementId) ?? 0) + 1);
      }
    }

    const reqIdList = [...allRequirementIds];
    const [activeRequirements, legacyTestCases, versionedLinks] =
      reqIdList.length > 0
        ? await Promise.all([
            RequirementModel.findAll({
              where: { workspaceId, id: { [Op.in]: reqIdList } },
              attributes: ['id'],
            }),
            RequirementTestCaseModel.findAll({
              where: { workspaceId, requirementId: { [Op.in]: reqIdList } },
              attributes: ['requirementId', 'status'],
            }),
            TestCaseRequirementModel.findAll({
              where: { workspaceId, requirementId: { [Op.in]: reqIdList } },
              attributes: ['testCaseId', 'requirementId'],
            }),
          ])
        : [[], [], []];

    const activeRequirementIdSet = new Set(activeRequirements.map((req) => req.id));
    const legacyStatusesByReq = new Map<string, TestCaseStatus[]>();
    for (const tc of legacyTestCases) {
      const list = legacyStatusesByReq.get(tc.requirementId) ?? [];
      list.push(tc.status);
      legacyStatusesByReq.set(tc.requirementId, list);
    }

    const versionedTestCaseIds = [...new Set(versionedLinks.map((link) => link.testCaseId))];
    const [activeVersionedCases, completedRuns] =
      versionedTestCaseIds.length > 0
        ? await Promise.all([
            TestCaseModel.findAll({
              where: { workspaceId, id: { [Op.in]: versionedTestCaseIds }, status: 'active' },
              attributes: ['id'],
            }),
            TestRunModel.findAll({
              where: {
                workspaceId,
                featureTaskId: { [Op.in]: existingFeatureIds },
                testCaseId: { [Op.in]: versionedTestCaseIds },
                status: 'completed',
              },
              attributes: ['id', 'featureTaskId', 'testCaseId', 'completedAt', 'createdAt'],
              order: [
                ['completedAt', 'DESC'],
                ['createdAt', 'DESC'],
              ],
            }),
          ])
        : [[], []];

    const activeVersionedCaseIdSet = new Set(activeVersionedCases.map((tc) => tc.id));
    const versionedCaseIdsByReq = new Map<string, string[]>();
    for (const link of versionedLinks) {
      if (!activeVersionedCaseIdSet.has(link.testCaseId)) continue;
      const list = versionedCaseIdsByReq.get(link.requirementId) ?? [];
      list.push(link.testCaseId);
      versionedCaseIdsByReq.set(link.requirementId, list);
    }

    const latestRunByFeatureAndCase = new Map<string, string>();
    for (const run of completedRuns) {
      const key = `${run.featureTaskId}:${run.testCaseId}`;
      if (!latestRunByFeatureAndCase.has(key)) {
        latestRunByFeatureAndCase.set(key, run.id);
      }
    }
    const latestRunIds = [...latestRunByFeatureAndCase.values()];
    const results =
      latestRunIds.length > 0
        ? await TestResultModel.findAll({
            where: { workspaceId, testRunId: { [Op.in]: latestRunIds } },
            attributes: ['testRunId', 'status'],
          })
        : [];
    const resultByRunId = new Map(results.map((result) => [result.testRunId, result]));

    const items: FeatureDeliveryTraceSummaryItem[] = uniqueFeatureTaskIds.map((featureTaskId) => {
      if (readableFeatureIdSet && !readableFeatureIdSet.has(featureTaskId)) {
        return {
          featureTaskId,
          status: 'forbidden',
          structural: null,
          execution: null,
        };
      }
      if (!existingRootIdSet.has(featureTaskId)) {
        return {
          featureTaskId,
          status: isRestrictedActor ? 'forbidden' : 'not_found',
          structural: null,
          execution: null,
        };
      }

      const featureReqIds = [...(requirementIdsByFeature.get(featureTaskId) ?? [])];
      const activeFeatureReqIds = featureReqIds.filter((id) => activeRequirementIdSet.has(id));
      const testCaseStatusesByRequirement = new Map<string, TestCaseStatus[]>();
      let totalTestCasesCount = 0;

      for (const requirementId of featureReqIds) {
        const legacyStatuses = legacyStatusesByReq.get(requirementId) ?? [];
        const versionedIds = versionedCaseIdsByReq.get(requirementId) ?? [];
        const versionedStatuses = versionedIds.map((testCaseId) => {
          const runId = latestRunByFeatureAndCase.get(`${featureTaskId}:${testCaseId}`);
          return toDeliveryTraceTestStatus(runId ? resultByRunId.get(runId) : undefined);
        });
        const combined = [...legacyStatuses, ...versionedStatuses];
        totalTestCasesCount += combined.length;
        testCaseStatusesByRequirement.set(requirementId, combined);
      }

      const summary = computeDeliveryTraceCounts({
        activeRequirementIds: activeFeatureReqIds,
        totalFeatureSubtasks: subtaskIdsByFeature.get(featureTaskId)?.size ?? 0,
        linkedImplementingSubtaskCount: linkedSubtaskIdsByFeature.get(featureTaskId)?.size ?? 0,
        implementingSubtaskCountByRequirement:
          implCountByFeatureAndReq.get(featureTaskId) ?? new Map<string, number>(),
        testCaseStatusesByRequirement,
        totalTestCasesCount,
      });

      return {
        featureTaskId,
        status: 'ok',
        structural: summary.structural,
        execution: summary.execution,
      };
    });

    return { workspaceId, items };
  }

  async listRequirementTestCases(
    workspaceId: string,
    requirementId: string,
    actorId: string,
  ): Promise<RequirementTestCase[]> {
    await requireActiveMember(workspaceId, actorId);

    const testCases = await RequirementTestCaseModel.findAll({
      where: { workspaceId, requirementId },
      order: [['createdAt', 'ASC']],
    });

    return testCases.map(formatTestCase);
  }

  async createRequirementTestCase(
    workspaceId: string,
    actorId: string,
    input: Omit<CreateRequirementTestCaseInput, 'workspaceId'>,
  ): Promise<RequirementTestCase> {
    const member = await requireActiveMember(workspaceId, actorId);
    if (!['owner', 'admin', 'po', 'qa'].includes(member.role)) {
      throw new Error(
        'FORBIDDEN: Only Product Owner, Admin, Owner, or QA members can create test cases.',
      );
    }

    const requirement = await RequirementModel.findOne({
      where: { id: input.requirementId, workspaceId },
    });

    if (!requirement) {
      throw new Error('NOT_FOUND: Requirement not found in this workspace.');
    }

    const tc = await RequirementTestCaseModel.create({
      workspaceId,
      requirementId: input.requirementId,
      title: input.title.trim(),
      testType: input.testType || 'manual',
      status: input.status || 'pending',
      executionDetails: input.executionDetails || null,
      createdBy: actorId,
    });

    return formatTestCase(tc);
  }

  async updateTestCaseStatus(
    workspaceId: string,
    testCaseId: string,
    actorId: string,
    status: 'passed' | 'failed' | 'pending' | 'skipped',
    executionDetails?: string | null,
  ): Promise<RequirementTestCase> {
    const member = await requireActiveMember(workspaceId, actorId);
    if (!['owner', 'admin', 'po', 'qa'].includes(member.role)) {
      throw new Error(
        'FORBIDDEN: Only Product Owner, Admin, Owner, or QA members can update test case status.',
      );
    }

    const tc = await RequirementTestCaseModel.findOne({
      where: { id: testCaseId, workspaceId },
    });

    if (!tc) {
      throw new Error('NOT_FOUND: Test case not found in this workspace.');
    }

    tc.status = status;
    if (executionDetails !== undefined) {
      tc.executionDetails = executionDetails;
    }
    await tc.save();

    return formatTestCase(tc);
  }

  async getWorkspaceTraceabilityMatrix(
    workspaceId: string,
    actorId: string,
  ): Promise<WorkspaceTraceabilitySummary> {
    await requireActiveMember(workspaceId, actorId);

    // Fetch requirements with their test cases
    const requirements = await RequirementModel.findAll({
      where: { workspaceId },
      include: [{ model: RequirementTestCaseModel, as: 'testCases' }],
      order: [['code', 'ASC']],
    });

    // Fetch task-requirement links with tasks
    const taskReqLinks = await TaskRequirementModel.findAll({
      where: { workspaceId },
      include: [{ model: TaskModel, as: 'task' }],
    });

    // Fetch task-document links with documents
    const taskDocLinks = await TaskDocumentModel.findAll({
      where: { workspaceId },
      include: [{ model: QaDocumentModel, as: 'document' }],
    });

    // Map tasks to requirements
    const reqTasksMap = new Map<string, TaskModel[]>();
    taskReqLinks.forEach((link) => {
      if (link.task) {
        const list = reqTasksMap.get(link.requirementId) || [];
        list.push(link.task);
        reqTasksMap.set(link.requirementId, list);
      }
    });

    // Map QA documents to tasks
    const taskDocsMap = new Map<string, QaDocumentModel[]>();
    taskDocLinks.forEach((link) => {
      if (link.document) {
        const list = taskDocsMap.get(link.taskId) || [];
        list.push(link.document);
        taskDocsMap.set(link.taskId, list);
      }
    });

    let coveredReqsCount = 0;
    let totalTestCaseCount = 0;
    let totalPassedTestCaseCount = 0;

    const matrix: TraceabilityMatrixNode[] = requirements.map((req) => {
      const tasks = reqTasksMap.get(req.id) || [];
      const testCases = req.testCases || [];

      // Collect documents linked via tasks
      const docSet = new Map<string, QaDocumentModel>();
      tasks.forEach((t) => {
        const docs = taskDocsMap.get(t.id) || [];
        docs.forEach((d) => docSet.set(d.id, d));
      });
      const qaDocuments = Array.from(docSet.values());

      const passedCount = testCases.filter((tc) => tc.status === 'passed').length;
      const failedCount = testCases.filter((tc) => tc.status === 'failed').length;
      const pendingCount = testCases.filter(
        (tc) => tc.status === 'pending' || tc.status === 'skipped',
      ).length;

      totalTestCaseCount += testCases.length;
      totalPassedTestCaseCount += passedCount;

      let coverageStatus: TraceabilityCoverageStatus = 'no_coverage';
      if (failedCount > 0) {
        coverageStatus = 'failing';
      } else if (testCases.length > 0 && passedCount === testCases.length && tasks.length > 0) {
        coverageStatus = 'full_coverage';
      } else if (testCases.length > 0 || tasks.length > 0) {
        coverageStatus = 'partial_coverage';
      }

      if (
        coverageStatus === 'full_coverage' ||
        coverageStatus === 'partial_coverage' ||
        coverageStatus === 'failing'
      ) {
        coveredReqsCount++;
      }

      return {
        requirement: formatRequirement(req),
        tasks: tasks.map(formatTask),
        qaDocuments: qaDocuments.map(formatDocument),
        testCases: testCases.map(formatTestCase),
        coverageStatus,
        totalLinkedTasks: tasks.length,
        totalPassedTests: passedCount,
        totalFailedTests: failedCount,
        totalPendingTests: pendingCount,
      };
    });

    const totalTasks = await TaskModel.count({ where: { workspaceId } });
    const passRatePercent =
      totalTestCaseCount > 0
        ? Math.round((totalPassedTestCaseCount / totalTestCaseCount) * 1000) / 10
        : 0;

    return {
      totalRequirements: requirements.length,
      coveredRequirements: coveredReqsCount,
      uncoveredRequirements: requirements.length - coveredReqsCount,
      totalTasks,
      totalTestCases: totalTestCaseCount,
      passRatePercent,
      matrix,
    };
  }
}

export const traceabilityService = new TraceabilityService();
