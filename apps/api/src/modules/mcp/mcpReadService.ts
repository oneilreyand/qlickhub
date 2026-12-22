import { Op } from 'sequelize';
import {
  McpGetAcceptanceChecksInputSchema,
  McpGetBugInputSchema,
  McpGetBugRetestHistoryInputSchema,
  McpGetBugTriageOptionsInputSchema,
  McpGetDeliveryTraceInputSchema,
  McpGetDeveloperReadinessInputSchema,
  McpGetEffortBaselineInputSchema,
  McpGetFeatureHandoffsInputSchema,
  McpGetFeatureInputSchema,
  McpGetFeatureReadinessInputSchema,
  McpGetLeaderBlockersInputSchema,
  McpGetLeaderDigestInputSchema,
  McpGetLeaderFeatureInputSchema,
  McpGetLeaderFlowInputSchema,
  McpGetLeaderPipelineInputSchema,
  McpGetLeaderQualityBoardInputSchema,
  McpGetLeaderQualityInputSchema,
  McpGetLeaderTeamReportInputSchema,
  McpGetLeaderTimelineInputSchema,
  McpGetLeaderWorkloadInputSchema,
  McpGetMyCapacityInputSchema,
  McpGetMyWorkReportInputSchema,
  McpGetProductBriefInputSchema,
  McpGetQaAssuranceRolloutInputSchema,
  McpGetQaDocumentInputSchema,
  McpGetQaWorkflowSummaryInputSchema,
  McpGetReleaseInputSchema,
  McpGetRequirementInputSchema,
  McpGetRequirementsWithAcInputSchema,
  McpGetSubtaskInputSchema,
  McpGetTaskActivityInputSchema,
  McpGetTaskTestExecutionsInputSchema,
  McpGetTestCaseActivityInputSchema,
  McpGetTestCaseInputSchema,
  McpGetTestCaseVersionAcInputSchema,
  McpGetTicketInputSchema,
  McpGetWorkCalendarInputSchema,
  McpGetWorkspaceInputSchema,
  McpGetWorkspaceTraceabilityInputSchema,
  McpListAcceptanceCriteriaInputSchema,
  McpListBlockersInputSchema,
  McpListBugActivityInputSchema,
  McpListBugsInputSchema,
  McpListCommentsInputSchema,
  McpListFeatureSpecsInputSchema,
  McpListMyBugsInputSchema,
  McpListNotificationsInputSchema,
  McpListQaDocumentsInputSchema,
  McpListQaTestCyclesInputSchema,
  McpListReadinessFindingsInputSchema,
  McpListReleasesInputSchema,
  McpListRequirementTestCasesInputSchema,
  McpListRequirementsInputSchema,
  McpListSpecQuestionsInputSchema,
  McpListSubtasksInputSchema,
  McpListTaskAttachmentsInputSchema,
  McpListTaskLinksInputSchema,
  McpListTaskRelationsInputSchema,
  McpListTasksInputSchema,
  McpListTestCasesInputSchema,
  McpListTestCaseVersionsInputSchema,
  McpListTestRunsInputSchema,
  McpListTicketsInputSchema,
  McpListWorkspaceActivitiesInputSchema,
  McpValidateTestScopeInputSchema,
  type BugRetestHistory,
  type BugTriageOptions,
  type BugWithContext,
  type EffortBaseline,
  type FeatureHandoffPage,
  type FeatureReadinessState,
  type LeaderBlockerBoard,
  type LeaderFeatureDetail,
  type LeaderFlowMetrics,
  type LeaderPipelineSummary,
  type LeaderQualityBoard,
  type LeaderQualityMetricsResponse,
  type LeaderReportDigestResponse,
  type LeaderTeamReport,
  type LeaderTimelineResponse,
  type LeaderWorkload,
  type ListNotificationsResponse,
  type ListReleasesResponse,
  type McpGetDeveloperReadinessResult,
  type McpGetQaDocumentResult,
  type McpGetRequirementsWithAcResult,
  type McpGetTestCaseActivityResult,
  type McpGetTestCaseVersionAcResult,
  type McpListAcceptanceCriteriaResult,
  type McpListBlockersResult,
  type McpListBugActivityResult,
  type McpListBugsResult,
  type McpListFeatureSpecsResult,
  type McpListQaDocumentsResult,
  type McpListQaTestCyclesResult,
  type McpListRequirementTestCasesResult,
  type McpListRequirementsResult,
  type McpListSpecQuestionsResult,
  type McpListTaskLinksResult,
  type McpListTaskRelationsResult,
  type McpListTestCasesResult,
  type McpListTestCaseVersionsResult,
  type McpListTestRunsResult,
  type McpValidateTestScopeResult,
  type MyBugsResponse,
  type MyWorkReport,
  type ParentTaskDeliveryTrace,
  type ProductBriefResponse,
  type QaAssuranceRolloutSettings,
  type QaWorkflowSummary,
  type ReleaseDetail,
  type RequirementDetailResponse,
  type RequirementFindingState,
  type SubtaskAcceptanceChecksResponse,
  type Task,
  type TaskActivityListResponse,
  type TaskAttachmentListResponse,
  type TaskCommentListResponse,
  type TaskListResponse,
  type TaskTestExecutionWorkspace,
  type TestCase,
  type TicketDetail,
  type TicketListResponse,
  type UserCapacity,
  type WorkCalendar,
  type WorkspaceActivityListResponse,
  type WorkspaceTraceabilitySummary,
  type WorkspaceWithRole,
} from '@qlick/contracts';
import { WorkspaceMemberModel, WorkspaceModel } from '../../db/models/index.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { attachmentService } from '../attachments/attachmentService.js';
import { bugService } from '../bugs/bugService.js';
import { getPersonalCapacity } from '../capacity/internal/personalCapacity.js';
import { featureReadinessService } from '../featureReadiness/featureReadinessService.js';
import { requirementFindingService } from '../featureReadiness/requirementFindingService.js';
import { featureSpecAiService } from '../featureSpecs/featureSpecAiService.js';
import { featureSpecService } from '../featureSpecs/featureSpecService.js';
import { getLeaderBlockerBoard } from '../leader/blockerBoard.js';
import { getLeaderFeatureDetail } from '../leader/featureDetail.js';
import { getLeaderFlowMetrics } from '../leader/flowMetrics.js';
import { getLeaderPipelineSummary } from '../leader/leaderPipeline.js';
import { leaderService } from '../leader/leaderService.js';
import { getLeaderQualityBoard } from '../leader/qualityBoard.js';
import { getLeaderTeamReport } from '../leader/teamReport.js';
import { getLeaderWorkload } from '../leader/workload.js';
import { getEffortBaseline } from '../myWork/fairness.js';
import { getMyWorkReport } from '../myWork/workReport.js';
import { notificationService } from '../notifications/notificationService.js';
import { qaDocumentService } from '../qaDocuments/qaDocumentService.js';
import { requirementService } from '../requirements/requirementService.js';
import { listTaskBlockers } from '../tasks/internal/taskBlockers.js';
import { listTaskRelations } from '../tasks/internal/taskRelations.js';
import { taskAcceptanceCheckService } from '../tasks/taskAcceptanceCheckService.js';
import { taskDiscussionService } from '../tasks/taskDiscussionService.js';
import { taskLinkService } from '../tasks/taskLinkService.js';
import { taskService } from '../tasks/taskService.js';
import { developerReadinessForOne } from '../testManagement/developerReadiness.js';
import { testManagementService } from '../testManagement/testManagementService.js';
import { ticketService } from '../tickets/ticketService.js';
import { releaseService } from '../releases/releaseService.js';
import { traceabilityService } from '../traceability/traceabilityService.js';
import { featureHandoffService } from '../workQueue/featureHandoffService.js';
import { getWorkCalendar } from '../workspaces/internal/workCalendar.js';
import { workspaceService } from '../workspaces/workspaceService.js';
import { assertHasNonSupportActiveMembership, assertTaskReadable } from './mcpGuards.js';
import { ADMIN_ROLES, isPlanner } from '../../policies/shared.js';
import { parseOrBadRequest } from './mcpValidation.js';

/**
 * Resolves and enforces active non-archived `owner` / `admin` Workspaces for Leader tools
 * (`AC-7.1`). Non-leaders and cross-Workspace targets are always rejected with `FORBIDDEN:`.
 */
async function requireLeaderScope(
  actorId: string,
  requestedWorkspaceIds?: readonly string[],
): Promise<string[]> {
  const rows = await WorkspaceMemberModel.findAll({
    where: { userId: actorId, role: { [Op.in]: ADMIN_ROLES } },
    include: [
      {
        model: WorkspaceModel,
        as: 'workspace',
        where: { archivedAt: null },
        attributes: ['id'],
        required: true,
      },
    ],
    attributes: ['workspaceId'],
  });

  const ledIds = new Set(rows.map((row) => row.workspaceId));
  if (ledIds.size === 0) {
    throw new Error('FORBIDDEN: Leader Hub hanya untuk Owner atau Admin sebuah Workspace.');
  }

  if (requestedWorkspaceIds && requestedWorkspaceIds.length > 0) {
    const unauthorized = requestedWorkspaceIds.filter((id) => !ledIds.has(id));
    if (unauthorized.length > 0) {
      throw new Error(
        'FORBIDDEN: Anda bukan Owner atau Admin di salah satu Workspace yang diminta.',
      );
    }
    return [...new Set(requestedWorkspaceIds)];
  }

  return [...ledIds];
}

// ---------------------------------------------------------------------------
// Shared tools (all non-support roles)
// ---------------------------------------------------------------------------

export async function getMyWorkReportMcp(
  actorId: string,
  rawInput: unknown,
): Promise<MyWorkReport> {
  const input = parseOrBadRequest(McpGetMyWorkReportInputSchema, rawInput);
  if (input.workspaceId) {
    await requireActiveMember(input.workspaceId, actorId);
  }
  return getMyWorkReport(actorId, input);
}

export async function getFeatureMcp(actorId: string, rawInput: unknown): Promise<Task> {
  const input = parseOrBadRequest(McpGetFeatureInputSchema, rawInput);
  const membership = await requireActiveMember(input.workspaceId, actorId);
  const task = await taskService.getTask(
    input.workspaceId,
    input.featureId,
    actorId,
    membership.role,
  );
  if (task.parentTaskId) {
    throw new Error('BAD_REQUEST: Task is a subtask; use get_subtask.');
  }
  return task;
}

export async function listSubtasksMcp(
  actorId: string,
  rawInput: unknown,
): Promise<TaskListResponse> {
  const input = parseOrBadRequest(McpListSubtasksInputSchema, rawInput);
  const membership = await requireActiveMember(input.workspaceId, actorId);
  const parent = await taskService.getTask(
    input.workspaceId,
    input.featureId,
    actorId,
    membership.role,
  );
  if (parent.parentTaskId) {
    throw new Error('BAD_REQUEST: Task is a subtask; pass a root Feature id.');
  }
  return taskService.listSubtasks(
    input.workspaceId,
    input.featureId,
    input.page,
    input.limit,
    actorId,
    membership.role,
  );
}

export async function getSubtaskMcp(actorId: string, rawInput: unknown): Promise<Task> {
  const input = parseOrBadRequest(McpGetSubtaskInputSchema, rawInput);
  const membership = await requireActiveMember(input.workspaceId, actorId);
  const task = await taskService.getTask(
    input.workspaceId,
    input.subtaskId,
    actorId,
    membership.role,
  );
  if (!task.parentTaskId) {
    throw new Error('BAD_REQUEST: Task is a root Feature; use get_feature.');
  }
  return task;
}

export async function getTaskActivityMcp(
  actorId: string,
  rawInput: unknown,
): Promise<TaskActivityListResponse> {
  const input = parseOrBadRequest(McpGetTaskActivityInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  return taskService.listTaskActivity(actorId, input.workspaceId, input.taskId, {
    workspaceId: input.workspaceId,
    taskId: input.taskId,
    aggregateSubtasks: input.aggregateSubtasks,
    page: input.page,
    limit: input.limit,
  });
}

export async function listTaskRelationsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListTaskRelationsResult> {
  const input = parseOrBadRequest(McpListTaskRelationsInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  const relations = await listTaskRelations(input.workspaceId, input.taskId, actorId);
  return { workspaceId: input.workspaceId, taskId: input.taskId, relations };
}

export async function getRequirementsWithAcMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpGetRequirementsWithAcResult> {
  const input = parseOrBadRequest(McpGetRequirementsWithAcInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  const requirements = await requirementService.listTaskRequirementsWithCriteria(
    input.workspaceId,
    input.taskId,
    actorId,
  );
  return { workspaceId: input.workspaceId, taskId: input.taskId, requirements };
}

export async function listCommentsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<TaskCommentListResponse> {
  const input = parseOrBadRequest(McpListCommentsInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  return taskDiscussionService.listTaskComments(actorId, input.workspaceId, input.taskId, {
    workspaceId: input.workspaceId,
    taskId: input.taskId,
    page: input.page,
    limit: input.limit,
  });
}

export async function listBlockersMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListBlockersResult> {
  const input = parseOrBadRequest(McpListBlockersInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  const blockers = await listTaskBlockers(input.workspaceId, input.taskId);
  return { workspaceId: input.workspaceId, taskId: input.taskId, blockers };
}

// ---------------------------------------------------------------------------
// Bug reads (P11 / Wave 2 S2: AUTH-013 + QA/Leader triage-options)
// ---------------------------------------------------------------------------

export async function listMyBugsMcp(actorId: string, rawInput: unknown): Promise<MyBugsResponse> {
  const input = parseOrBadRequest(McpListMyBugsInputSchema, rawInput);
  if (input.workspaceId) {
    await requireActiveMember(input.workspaceId, actorId);
  }
  return bugService.listMyBugs(actorId, input);
}

export async function listBugsMcp(actorId: string, rawInput: unknown): Promise<McpListBugsResult> {
  const input = parseOrBadRequest(McpListBugsInputSchema, rawInput);
  const { workspaceId, ...query } = input;
  const bugs = await bugService.listBugs(workspaceId, actorId, query);
  return { workspaceId, bugs };
}

export async function getBugMcp(actorId: string, rawInput: unknown): Promise<BugWithContext> {
  const input = parseOrBadRequest(McpGetBugInputSchema, rawInput);
  return bugService.getBug(input.workspaceId, input.bugId, actorId);
}

export async function getBugTriageOptionsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<BugTriageOptions> {
  const input = parseOrBadRequest(McpGetBugTriageOptionsInputSchema, rawInput);
  return bugService.getTriageOptions(actorId, input.workspaceId, input.bugId);
}

export async function getBugRetestHistoryMcp(
  actorId: string,
  rawInput: unknown,
): Promise<BugRetestHistory> {
  const input = parseOrBadRequest(McpGetBugRetestHistoryInputSchema, rawInput);
  return bugService.getRetestHistory(input.workspaceId, input.bugId, actorId);
}

export async function listBugActivityMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListBugActivityResult> {
  const input = parseOrBadRequest(McpListBugActivityInputSchema, rawInput);
  const activity = await bugService.listBugActivity(input.workspaceId, input.bugId, actorId);
  return { workspaceId: input.workspaceId, bugId: input.bugId, activity };
}

// ---------------------------------------------------------------------------
// Developer tools
// ---------------------------------------------------------------------------

export async function getDeveloperReadinessMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpGetDeveloperReadinessResult> {
  const input = parseOrBadRequest(McpGetDeveloperReadinessInputSchema, rawInput);
  const membership = await requireActiveMember(input.workspaceId, actorId);
  const task = await taskService.getTask(input.workspaceId, input.taskId, actorId, membership.role);
  if (!task.parentTaskId || task.deliveryArea !== 'qa') {
    throw new Error('BAD_REQUEST: Developer readiness is only available for a QA subtask.');
  }
  const readiness = await developerReadinessForOne(input.workspaceId, {
    id: task.id,
    parentTaskId: task.parentTaskId,
  });
  return {
    workspaceId: input.workspaceId,
    taskId: task.id,
    featureId: task.parentTaskId,
    readiness,
  };
}

// ---------------------------------------------------------------------------
// QA tools
// ---------------------------------------------------------------------------

export async function getQaWorkflowSummaryMcp(
  actorId: string,
  rawInput: unknown,
): Promise<QaWorkflowSummary> {
  const input = parseOrBadRequest(McpGetQaWorkflowSummaryInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  return testManagementService.getQaWorkflowSummary(input.workspaceId, input.taskId, actorId);
}

export async function listTestCasesMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListTestCasesResult> {
  const input = parseOrBadRequest(McpListTestCasesInputSchema, rawInput);
  const testCases = await testManagementService.listTestCases(input.workspaceId, actorId, {
    status: input.status,
    requirementId: input.requirementId,
    search: input.search,
  });
  return { workspaceId: input.workspaceId, testCases };
}

export async function getTestCaseMcp(actorId: string, rawInput: unknown): Promise<TestCase> {
  const input = parseOrBadRequest(McpGetTestCaseInputSchema, rawInput);
  return testManagementService.getTestCase(input.workspaceId, input.testCaseId, actorId);
}

export async function listTestRunsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListTestRunsResult> {
  const input = parseOrBadRequest(McpListTestRunsInputSchema, rawInput);
  const testRuns = await testManagementService.listTestRuns(
    input.workspaceId,
    input.testCaseId,
    actorId,
  );
  return { workspaceId: input.workspaceId, testCaseId: input.testCaseId, testRuns };
}

export async function getTaskTestExecutionsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<TaskTestExecutionWorkspace> {
  const input = parseOrBadRequest(McpGetTaskTestExecutionsInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  return testManagementService.getTaskTestExecutions(input.workspaceId, input.taskId, actorId);
}

export async function listTestCaseVersionsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListTestCaseVersionsResult> {
  const input = parseOrBadRequest(McpListTestCaseVersionsInputSchema, rawInput);
  const versions = await testManagementService.listTestCaseVersionCoverage(
    input.workspaceId,
    input.testCaseId,
    actorId,
  );
  return { workspaceId: input.workspaceId, testCaseId: input.testCaseId, versions };
}

// ---------------------------------------------------------------------------
// Leader tools (Owner / Admin)
// ---------------------------------------------------------------------------

export async function getLeaderPipelineMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderPipelineSummary> {
  const input = parseOrBadRequest(McpGetLeaderPipelineInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return getLeaderPipelineSummary(actorId, workspaceIds, new Date(), input.week);
}

export async function getLeaderTimelineMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderTimelineResponse> {
  const input = parseOrBadRequest(McpGetLeaderTimelineInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return leaderService.getLeaderTimeline(actorId, {
    workspaceIds,
    startDate: input.startDate,
    endDate: input.endDate,
    specialty: input.specialty,
    assigneeId: input.assigneeId,
  });
}

export async function getLeaderQualityMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderQualityMetricsResponse> {
  const input = parseOrBadRequest(McpGetLeaderQualityInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return leaderService.getLeaderQualityMetrics(actorId, {
    workspaceIds,
    timeframe: input.timeframe,
  });
}

export async function getLeaderDigestMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderReportDigestResponse> {
  const input = parseOrBadRequest(McpGetLeaderDigestInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return leaderService.getLeaderReportDigest(actorId, {
    workspaceIds,
    type: input.type,
  });
}

export async function listTasksMcp(actorId: string, rawInput: unknown): Promise<TaskListResponse> {
  const input = parseOrBadRequest(McpListTasksInputSchema, rawInput);
  const membership = await requireActiveMember(input.workspaceId, actorId);
  if (membership.role === 'support') {
    throw new Error('FORBIDDEN: Support role cannot list workspace tasks.');
  }
  if (!isPlanner(membership.role)) {
    if (input.parentTaskId) {
      await assertTaskReadable(input.workspaceId, input.parentTaskId, actorId);
    } else if (input.assigneeId && input.assigneeId !== actorId) {
      throw new Error(
        'FORBIDDEN: Only Workspace Planner roles may filter tasks assigned to another member.',
      );
    }
  }
  return taskService.listTasks(input.workspaceId, input, actorId, membership.role);
}

export async function getAcceptanceChecksMcp(
  actorId: string,
  rawInput: unknown,
): Promise<SubtaskAcceptanceChecksResponse> {
  const input = parseOrBadRequest(McpGetAcceptanceChecksInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  return taskAcceptanceCheckService.list(actorId, input.workspaceId, input.taskId);
}

export async function listTaskLinksMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListTaskLinksResult> {
  const input = parseOrBadRequest(McpListTaskLinksInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  const links = await taskLinkService.listTaskLinks(input.workspaceId, input.taskId);
  return { workspaceId: input.workspaceId, taskId: input.taskId, links };
}

export async function getFeatureReadinessMcp(
  actorId: string,
  rawInput: unknown,
): Promise<FeatureReadinessState> {
  const input = parseOrBadRequest(McpGetFeatureReadinessInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.featureTaskId, actorId);
  return featureReadinessService.getState(input.workspaceId, input.featureTaskId, actorId);
}

export async function listReadinessFindingsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<RequirementFindingState> {
  const input = parseOrBadRequest(McpListReadinessFindingsInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.featureTaskId, actorId);
  return requirementFindingService.getState(input.workspaceId, input.featureTaskId, actorId);
}

export async function getFeatureHandoffsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<FeatureHandoffPage> {
  const input = parseOrBadRequest(McpGetFeatureHandoffsInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.featureTaskId, actorId);
  return featureHandoffService.list(input.workspaceId, input.featureTaskId, actorId, {
    page: input.page,
    limit: input.limit,
  });
}

async function assertNonSupportWorkspaceMember(
  workspaceId: string,
  actorId: string,
  resourceLabel: string,
): Promise<void> {
  const membership = await requireActiveMember(workspaceId, actorId);
  if (membership.role === 'support') {
    throw new Error(`FORBIDDEN: Support role cannot access Workspace ${resourceLabel}.`);
  }
}

export async function listFeatureSpecsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListFeatureSpecsResult> {
  const input = parseOrBadRequest(McpListFeatureSpecsInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'feature specs');
  const featureSpecs = await featureSpecService.list(input.workspaceId, actorId, {
    featureTaskId: input.featureTaskId,
  });
  return { workspaceId: input.workspaceId, featureSpecs };
}

export async function listSpecQuestionsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListSpecQuestionsResult> {
  const input = parseOrBadRequest(McpListSpecQuestionsInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'feature spec questions');
  const questions = await featureSpecAiService.listQuestions(
    input.workspaceId,
    input.specId,
    actorId,
  );
  return { workspaceId: input.workspaceId, specId: input.specId, questions };
}

export async function listRequirementsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListRequirementsResult> {
  const input = parseOrBadRequest(McpListRequirementsInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'requirements');
  const requirements = await requirementService.listWorkspaceRequirements(
    input.workspaceId,
    actorId,
  );
  return { workspaceId: input.workspaceId, requirements };
}

export async function getRequirementMcp(
  actorId: string,
  rawInput: unknown,
): Promise<RequirementDetailResponse> {
  const input = parseOrBadRequest(McpGetRequirementInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'requirements');
  return requirementService.getRequirementDetail(input.workspaceId, input.requirementId, actorId);
}

export async function listAcceptanceCriteriaMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListAcceptanceCriteriaResult> {
  const input = parseOrBadRequest(McpListAcceptanceCriteriaInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'acceptance criteria');
  const acceptanceCriteria = await requirementService.listAcceptanceCriteria(
    input.workspaceId,
    input.requirementId,
    actorId,
  );
  return {
    workspaceId: input.workspaceId,
    requirementId: input.requirementId,
    acceptanceCriteria,
  };
}

export async function getProductBriefMcp(
  actorId: string,
  rawInput: unknown,
): Promise<ProductBriefResponse> {
  const input = parseOrBadRequest(McpGetProductBriefInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  const brief = await qaDocumentService.getProductBrief(input.workspaceId, input.taskId, actorId);
  return { brief };
}

export async function listQaDocumentsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListQaDocumentsResult> {
  const input = parseOrBadRequest(McpListQaDocumentsInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'QA documents');
  const documents = await qaDocumentService.listWorkspaceDocuments(
    input.workspaceId,
    input.folderId,
    actorId,
  );
  return { workspaceId: input.workspaceId, documents };
}

export async function getQaDocumentMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpGetQaDocumentResult> {
  const input = parseOrBadRequest(McpGetQaDocumentInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'QA documents');
  return qaDocumentService.getDocumentWithVersions(input.workspaceId, input.documentId, actorId);
}

export async function getWorkspaceTraceabilityMcp(
  actorId: string,
  rawInput: unknown,
): Promise<WorkspaceTraceabilitySummary> {
  const input = parseOrBadRequest(McpGetWorkspaceTraceabilityInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'traceability matrix');
  return traceabilityService.getWorkspaceTraceabilityMatrix(input.workspaceId, actorId);
}

export async function getDeliveryTraceMcp(
  actorId: string,
  rawInput: unknown,
): Promise<ParentTaskDeliveryTrace> {
  const input = parseOrBadRequest(McpGetDeliveryTraceInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  return traceabilityService.getParentTaskDeliveryTrace(input.workspaceId, input.taskId, actorId);
}

export async function listRequirementTestCasesMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListRequirementTestCasesResult> {
  const input = parseOrBadRequest(McpListRequirementTestCasesInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'requirement test cases');
  const testCases = await traceabilityService.listRequirementTestCases(
    input.workspaceId,
    input.requirementId,
    actorId,
  );
  return {
    workspaceId: input.workspaceId,
    requirementId: input.requirementId,
    testCases,
  };
}

export async function listQaTestCyclesMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpListQaTestCyclesResult> {
  const input = parseOrBadRequest(McpListQaTestCyclesInputSchema, rawInput);
  const membership = await requireActiveMember(input.workspaceId, actorId);
  if (membership.role !== 'qa') {
    throw new Error('FORBIDDEN: Only QA Engineer members may list QA test cycles via MCP.');
  }
  await assertTaskReadable(input.workspaceId, input.featureTaskId, actorId);
  const testCycles = await testManagementService.listQaTestCycles(input.workspaceId, actorId, {
    featureTaskId: input.featureTaskId,
    ...(input.qaSubtaskId ? { qaSubtaskId: input.qaSubtaskId } : {}),
  });
  return {
    workspaceId: input.workspaceId,
    testCycles,
  };
}

export async function getTestCaseVersionAcMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpGetTestCaseVersionAcResult> {
  const input = parseOrBadRequest(McpGetTestCaseVersionAcInputSchema, rawInput);
  const membership = await requireActiveMember(input.workspaceId, actorId);
  if (membership.role !== 'qa') {
    throw new Error(
      'FORBIDDEN: Only QA Engineer members may inspect Test Case version Acceptance Criteria mappings via MCP.',
    );
  }
  const acceptanceCriterionMappings =
    await testManagementService.listTestCaseVersionAcceptanceCriteria(
      input.workspaceId,
      input.testCaseId,
      input.testCaseVersionId,
      actorId,
    );
  return { acceptanceCriterionMappings };
}

export async function getTestCaseActivityMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpGetTestCaseActivityResult> {
  const input = parseOrBadRequest(McpGetTestCaseActivityInputSchema, rawInput);
  const membership = await requireActiveMember(input.workspaceId, actorId);
  if (membership.role !== 'qa') {
    throw new Error('FORBIDDEN: Only QA Engineer members may read Test Case activity via MCP.');
  }
  const activity = await testManagementService.listTestCaseActivity(
    input.workspaceId,
    input.testCaseId,
    actorId,
  );
  return {
    workspaceId: input.workspaceId,
    testCaseId: input.testCaseId,
    activity,
  };
}

export async function validateTestScopeMcp(
  actorId: string,
  rawInput: unknown,
): Promise<McpValidateTestScopeResult> {
  const input = parseOrBadRequest(McpValidateTestScopeInputSchema, rawInput);
  const validation = await testManagementService.validateTestCaseScope(
    input.workspaceId,
    actorId,
    input,
  );
  return {
    workspaceId: input.workspaceId,
    validation,
  };
}

// ---------------------------------------------------------------------------
// Leader Hub Full & Workspace / Personal Operational reads (P15 / Wave 2 S6)
// ---------------------------------------------------------------------------

export async function getLeaderFlowMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderFlowMetrics> {
  const input = parseOrBadRequest(McpGetLeaderFlowInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return getLeaderFlowMetrics(workspaceIds, input.timeframe);
}

export async function getLeaderQualityBoardMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderQualityBoard> {
  const input = parseOrBadRequest(McpGetLeaderQualityBoardInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return getLeaderQualityBoard(actorId, workspaceIds, input.timeframe);
}

export async function getLeaderWorkloadMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderWorkload> {
  const input = parseOrBadRequest(McpGetLeaderWorkloadInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return getLeaderWorkload(workspaceIds, input.weeks);
}

export async function getLeaderBlockersMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderBlockerBoard> {
  const input = parseOrBadRequest(McpGetLeaderBlockersInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return getLeaderBlockerBoard(actorId, workspaceIds);
}

export async function getLeaderFeatureMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderFeatureDetail> {
  const input = parseOrBadRequest(McpGetLeaderFeatureInputSchema, rawInput);
  return getLeaderFeatureDetail(actorId, input.featureId);
}

export async function getLeaderTeamReportMcp(
  actorId: string,
  rawInput: unknown,
): Promise<LeaderTeamReport> {
  const input = parseOrBadRequest(McpGetLeaderTeamReportInputSchema, rawInput);
  const workspaceIds = await requireLeaderScope(actorId, input.workspaceIds);
  return getLeaderTeamReport(actorId, workspaceIds, input.period, input.date);
}

export async function getEffortBaselineMcp(
  actorId: string,
  rawInput: unknown,
): Promise<EffortBaseline> {
  const input = parseOrBadRequest(McpGetEffortBaselineInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'effort baseline');
  return getEffortBaseline(input.workspaceId);
}

export async function getWorkspaceMcp(
  actorId: string,
  rawInput: unknown,
): Promise<WorkspaceWithRole> {
  const input = parseOrBadRequest(McpGetWorkspaceInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'details');
  const workspace = await workspaceService.getWorkspaceById(input.workspaceId, actorId);
  return {
    ...workspace,
    createdAt:
      workspace.createdAt instanceof Date
        ? workspace.createdAt.toISOString()
        : String(workspace.createdAt ?? ''),
    updatedAt:
      workspace.updatedAt instanceof Date
        ? workspace.updatedAt.toISOString()
        : String(workspace.updatedAt ?? ''),
  } as WorkspaceWithRole;
}

export async function listWorkspaceActivitiesMcp(
  actorId: string,
  rawInput: unknown,
): Promise<WorkspaceActivityListResponse> {
  const input = parseOrBadRequest(McpListWorkspaceActivitiesInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'activities');
  return workspaceService.listWorkspaceActivities(
    input.workspaceId,
    {
      entityType: input.entityType,
      actorId: input.actorId,
      startDate: input.startDate,
      endDate: input.endDate,
      page: input.page,
      limit: input.limit,
    },
    actorId,
  );
}

export async function getQaAssuranceRolloutMcp(
  actorId: string,
  rawInput: unknown,
): Promise<QaAssuranceRolloutSettings> {
  const input = parseOrBadRequest(McpGetQaAssuranceRolloutInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'QA assurance rollout settings');
  return workspaceService.getQaAssuranceRollout(input.workspaceId, actorId);
}

export async function getWorkCalendarMcp(
  actorId: string,
  rawInput: unknown,
): Promise<WorkCalendar> {
  const input = parseOrBadRequest(McpGetWorkCalendarInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'work calendar');
  return getWorkCalendar(input.workspaceId);
}

export async function listTaskAttachmentsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<TaskAttachmentListResponse> {
  const input = parseOrBadRequest(McpListTaskAttachmentsInputSchema, rawInput);
  await assertTaskReadable(input.workspaceId, input.taskId, actorId);
  const attachments = await attachmentService.listTaskAttachments(
    input.workspaceId,
    input.taskId,
    actorId,
  );
  return { attachments };
}

export async function getMyCapacityMcp(actorId: string, rawInput: unknown): Promise<UserCapacity> {
  parseOrBadRequest(McpGetMyCapacityInputSchema, rawInput);
  await assertHasNonSupportActiveMembership(actorId);
  return getPersonalCapacity(actorId, actorId);
}

export async function listNotificationsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<ListNotificationsResponse> {
  const input = parseOrBadRequest(McpListNotificationsInputSchema, rawInput);
  await assertHasNonSupportActiveMembership(actorId);
  if (input.workspaceId) {
    await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'notifications');
  }
  return notificationService.listUserNotifications(actorId, {
    workspaceId: input.workspaceId,
    unreadOnly: input.unreadOnly ?? false,
    type: input.type,
    limit: input.limit,
    offset: input.offset,
  });
}

export async function listTicketsMcp(
  actorId: string,
  rawInput: unknown,
): Promise<TicketListResponse> {
  const input = parseOrBadRequest(McpListTicketsInputSchema, rawInput);
  return ticketService.listTickets(actorId, input.workspaceId, {
    view: input.view,
    status: input.status,
    severity: input.severity,
    channel: input.channel,
    q: input.q,
  });
}

export async function getTicketMcp(actorId: string, rawInput: unknown): Promise<TicketDetail> {
  const input = parseOrBadRequest(McpGetTicketInputSchema, rawInput);
  return ticketService.getTicket(actorId, input.workspaceId, input.number);
}

export async function listReleasesMcp(
  actorId: string,
  rawInput: unknown,
): Promise<ListReleasesResponse> {
  const input = parseOrBadRequest(McpListReleasesInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'releases');
  return releaseService.listReleases(input.workspaceId, actorId, {
    ...(input.status ? { status: input.status } : {}),
    ...(input.environment ? { environment: input.environment } : {}),
  });
}

export async function getReleaseMcp(actorId: string, rawInput: unknown): Promise<ReleaseDetail> {
  const input = parseOrBadRequest(McpGetReleaseInputSchema, rawInput);
  await assertNonSupportWorkspaceMember(input.workspaceId, actorId, 'releases');
  const { release } = await releaseService.getRelease(input.workspaceId, actorId, input.releaseId);
  return release;
}
