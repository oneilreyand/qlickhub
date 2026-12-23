import { fromJsonSchema, type CallToolResult, type McpServer } from '@modelcontextprotocol/server';
import { UUID_PROP } from './mcpValidation.js';
import {
  BUG_SEVERITY_KPI_LABELS,
  BugEnvironmentSchema,
  BugScopeFilterSchema,
  BugSeveritySchema,
  BugSourceSchema,
  BugStatusSchema,
  DeliveryAreaSchema,
  LEADER_PIPELINE_WEEKS,
  LEADER_TEAM_REPORT_PERIODS,
  LEADER_WORKLOAD_WEEK_COUNTS,
  LeaderMetricsTimeframeSchema,
  NotificationTypeSchema,
  ReleaseEnvironmentSchema,
  ReleaseStatusSchema,
  TaskDatePresetSchema,
  TaskPrioritySchema,
  TaskStatusSchema,
  TicketChannelSchema,
  TicketStatusSchema,
  WORK_PUNCTUALITIES,
  WorkspaceActivityEntityTypeSchema,
  type McpRoleCapabilities,
} from '@qlick/contracts';
import {
  getAcceptanceChecksMcp,
  getBugMcp,
  getBugRetestHistoryMcp,
  getBugTriageOptionsMcp,
  getDeliveryTraceMcp,
  getDeveloperReadinessMcp,
  getEffortBaselineMcp,
  getFeatureHandoffsMcp,
  getFeatureMcp,
  getFeatureReadinessMcp,
  getLeaderBlockersMcp,
  getLeaderDigestMcp,
  getLeaderFeatureMcp,
  getLeaderFlowMcp,
  getLeaderPipelineMcp,
  getLeaderQualityBoardMcp,
  getLeaderQualityMcp,
  getLeaderTeamReportMcp,
  getLeaderTimelineMcp,
  getLeaderWorkloadMcp,
  getMyCapacityMcp,
  getMyWorkReportMcp,
  getProductBriefMcp,
  getQaAssuranceRolloutMcp,
  getQaDocumentMcp,
  getQaWorkflowSummaryMcp,
  getReleaseMcp,
  getRequirementMcp,
  getRequirementsWithAcMcp,
  getSubtaskMcp,
  getTaskActivityMcp,
  getTaskTestExecutionsMcp,
  getTestCaseActivityMcp,
  getTestCaseMcp,
  getTestCaseVersionAcMcp,
  getTicketMcp,
  getWorkCalendarMcp,
  getWorkspaceMcp,
  getWorkspaceTraceabilityMcp,
  listAcceptanceCriteriaMcp,
  listBlockersMcp,
  listBugActivityMcp,
  listBugsMcp,
  listCommentsMcp,
  listFeatureSpecsMcp,
  listMyBugsMcp,
  listNotificationsMcp,
  listQaDocumentsMcp,
  listQaTestCyclesMcp,
  listReadinessFindingsMcp,
  listReleasesMcp,
  listRequirementTestCasesMcp,
  listRequirementsMcp,
  listSpecQuestionsMcp,
  listSubtasksMcp,
  listTaskAttachmentsMcp,
  listTaskLinksMcp,
  listTaskRelationsMcp,
  listTasksMcp,
  listTestCasesMcp,
  listTestCaseVersionsMcp,
  listTestRunsMcp,
  listTicketsMcp,
  listWorkspaceActivitiesMcp,
  validateTestScopeMcp,
} from './mcpReadService.js';

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

type JsonSchema = Record<string, unknown>;
type GuardedRunner = (run: () => Promise<unknown>) => Promise<CallToolResult>;

interface ReadToolSpec {
  name: string;
  title: string;
  description: string;
  schema: JsonSchema;
  run: (userId: string, args: Record<string, unknown>) => Promise<unknown>;
}

const WORKSPACE_AND_TASK_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    workspaceId: UUID_PROP('Target Workspace id'),
    taskId: UUID_PROP('Feature or Subtask id'),
  },
  required: ['workspaceId', 'taskId'],
  additionalProperties: false,
};

const WORKSPACE_ONLY_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    workspaceId: UUID_PROP('Target Workspace id'),
  },
  required: ['workspaceId'],
  additionalProperties: false,
};

const WORKSPACE_AND_FEATURE_SCHEMA: JsonSchema = {
  type: 'object',
  properties: {
    workspaceId: UUID_PROP('Target Workspace id'),
    featureTaskId: UUID_PROP('Root Feature task id'),
  },
  required: ['workspaceId', 'featureTaskId'],
  additionalProperties: false,
};

const WORKSPACE_IDS_PROP: JsonSchema = {
  type: 'array',
  items: { type: 'string', format: 'uuid' },
  description: 'Optional led Workspace ids (defaults to all active Workspaces you lead)',
};

const SHARED_READ_TOOLS: readonly ReadToolSpec[] = [
  {
    name: 'get_my_work_report',
    title: 'My work report',
    description:
      'Return the signed-in user personal work report (punctuality, time fairness, load, and redacted cross-Workspace conflicts) across active Workspaces.',
    schema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Start date (YYYY-MM-DD)' },
        to: { type: 'string', description: 'End date (YYYY-MM-DD, max 92 days from from)' },
        workspaceId: UUID_PROP('Optional Workspace id filter'),
        punctuality: {
          type: 'string',
          enum: [...WORK_PUNCTUALITIES],
          description: 'Optional punctuality classification filter',
        },
      },
      required: ['from', 'to'],
      additionalProperties: false,
    },
    run: getMyWorkReportMcp,
  },
  {
    name: 'get_feature',
    title: 'Get Feature',
    description:
      'Read one root Feature in a Workspace (enforces ADR-043 task read access for Developer/QA).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureId: UUID_PROP('Root Feature id'),
      },
      required: ['workspaceId', 'featureId'],
      additionalProperties: false,
    },
    run: getFeatureMcp,
  },
  {
    name: 'list_subtasks',
    title: 'List Feature Subtasks',
    description:
      'List paginated direct Subtasks of one root Feature (enforces ADR-043 task read access for Developer/QA).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureId: UUID_PROP('Root Feature id'),
        page: { type: 'integer', minimum: 1, description: 'Page number (default 1)' },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Page size (default 50)' },
      },
      required: ['workspaceId', 'featureId'],
      additionalProperties: false,
    },
    run: listSubtasksMcp,
  },
  {
    name: 'get_subtask',
    title: 'Get Subtask',
    description:
      'Read one Subtask in a Workspace (enforces ADR-043 task read access for Developer/QA).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        subtaskId: UUID_PROP('Subtask id'),
      },
      required: ['workspaceId', 'subtaskId'],
      additionalProperties: false,
    },
    run: getSubtaskMcp,
  },
  {
    name: 'get_task_activity',
    title: 'Get Task Activity',
    description:
      'List paginated audit activity for one Feature or Subtask (enforces ADR-043 task read access).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
        aggregateSubtasks: {
          type: 'boolean',
          description:
            'Include direct Subtasks activity when taskId is a root Feature (default true)',
        },
        page: { type: 'integer', minimum: 1, description: 'Page number (default 1)' },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Page size (default 50)' },
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: getTaskActivityMcp,
  },
  {
    name: 'list_task_relations',
    title: 'List Task Relations',
    description:
      'List outgoing and incoming relations for one Task (enforces ADR-043 and AUTH-011 cross-Workspace redaction).',
    schema: WORKSPACE_AND_TASK_SCHEMA,
    run: listTaskRelationsMcp,
  },
  {
    name: 'get_requirements_with_ac',
    title: 'Get Task Requirements & Acceptance Criteria',
    description:
      'List Requirements linked to a Feature or Subtask along with their Acceptance Criteria (enforces ADR-043).',
    schema: WORKSPACE_AND_TASK_SCHEMA,
    run: getRequirementsWithAcMcp,
  },
  {
    name: 'list_comments',
    title: 'List Task Comments',
    description:
      'List paginated Discussion comments and replies on a Feature or Subtask (enforces ADR-043).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
        page: { type: 'integer', minimum: 1, description: 'Page number (default 1)' },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Page size (default 50)' },
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: listCommentsMcp,
  },
  {
    name: 'list_blockers',
    title: 'List Task Blockers',
    description:
      'List blockers recorded on a Feature or Subtask (ADR-045; enforces ADR-043 task read access).',
    schema: WORKSPACE_AND_TASK_SCHEMA,
    run: listBlockersMcp,
  },
  {
    name: 'list_tasks',
    title: 'List Workspace Tasks',
    description:
      'List Features or Subtasks in a Workspace with folder, hierarchy, status, priority, schedule, search, and pagination filters (enforces AUTH-013 / ADR-043 for Developer/QA).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        folderId: UUID_PROP('Optional Work Folder id filter'),
        parentTaskId: UUID_PROP(
          'Optional parent Feature id filter (enforces ADR-043 for non-Planners)',
        ),
        deliveryArea: {
          type: 'string',
          enum: [...DeliveryAreaSchema.options],
          description: 'Optional delivery area filter',
        },
        rootOnly: { type: 'boolean', description: 'List root Features only (default false)' },
        myTasksOnly: {
          type: 'boolean',
          description: 'Filter to tasks created by or assigned to the caller (default false)',
        },
        includeSubtasks: {
          type: 'boolean',
          description: 'Include nested subtasks array on returned tasks (default false)',
        },
        includeSubtaskSummary: {
          type: 'boolean',
          description: 'Include subtask breakdown counts on returned Features (default false)',
        },
        includeDescendants: {
          type: 'boolean',
          description: 'Include descendant Work Folders when folderId is set (default false)',
        },
        unfiledOnly: {
          type: 'boolean',
          description: 'List unfiled tasks without a Work Folder',
        },
        status: {
          anyOf: [
            { type: 'string', enum: [...TaskStatusSchema.options] },
            { type: 'array', items: { type: 'string', enum: [...TaskStatusSchema.options] } },
          ],
          description: 'Optional task status or array of statuses',
        },
        priority: {
          anyOf: [
            { type: 'string', enum: [...TaskPrioritySchema.options] },
            { type: 'array', items: { type: 'string', enum: [...TaskPrioritySchema.options] } },
          ],
          description: 'Optional priority or array of priorities',
        },
        assigneeId: UUID_PROP(
          'Optional assignee user id (Planners only unless filtering own id or inside a readable parentTaskId)',
        ),
        datePreset: {
          type: 'string',
          enum: [...TaskDatePresetSchema.options],
          description:
            'Optional schedule preset filter (mutually exclusive with startDate/endDate)',
        },
        startDate: {
          type: 'string',
          pattern: '^\\d{4}-\\d{2}-\\d{2}$',
          description: 'Optional schedule range start (YYYY-MM-DD)',
        },
        endDate: {
          type: 'string',
          pattern: '^\\d{4}-\\d{2}-\\d{2}$',
          description: 'Optional schedule range end (YYYY-MM-DD)',
        },
        search: {
          type: 'string',
          maxLength: 100,
          description: 'Optional search text across title, description, and task id',
        },
        page: { type: 'integer', minimum: 1, description: 'Page number (default 1)' },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Page size (default 50)' },
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listTasksMcp,
  },
  {
    name: 'get_acceptance_checks',
    title: 'Get Subtask Acceptance Checks',
    description:
      'List Acceptance Criterion check records persisted on a Subtask (enforces ADR-043 task read access).',
    schema: WORKSPACE_AND_TASK_SCHEMA,
    run: getAcceptanceChecksMcp,
  },
  {
    name: 'list_task_links',
    title: 'List Feature Reference Links',
    description:
      'List Figma, PRD, API spec, or other reference links attached to a Feature or Subtask (enforces ADR-043).',
    schema: WORKSPACE_AND_TASK_SCHEMA,
    run: listTaskLinksMcp,
  },
  {
    name: 'get_feature_readiness',
    title: 'Get Feature Readiness State',
    description:
      'Read pre-implementation Feature Readiness checks, Dev/QA reviews, and active Baseline status (enforces ADR-043).',
    schema: WORKSPACE_AND_FEATURE_SCHEMA,
    run: getFeatureReadinessMcp,
  },
  {
    name: 'list_readiness_findings',
    title: 'List Readiness Findings',
    description:
      'List Requirement readiness findings, clarifications, triage positions, and resolution state for one Feature (enforces ADR-043).',
    schema: WORKSPACE_AND_FEATURE_SCHEMA,
    run: listReadinessFindingsMcp,
  },
  {
    name: 'get_feature_handoffs',
    title: 'Get Feature Handoff History',
    description:
      'List paginated chronological handoff comments across a Feature and its Subtasks (enforces ADR-043).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Root Feature task id'),
        page: { type: 'integer', minimum: 1, description: 'Page number (default 1)' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Page size (default 20)' },
      },
      required: ['workspaceId', 'featureTaskId'],
      additionalProperties: false,
    },
    run: getFeatureHandoffsMcp,
  },
  {
    name: 'list_my_bugs',
    title: 'List My Bugs Across Workspaces',
    description:
      'List Bug Hub items across active Workspaces for the signed-in user (enforces AUTH-013 for Developers, excludes Support-only and archived Workspaces).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Optional Workspace id filter'),
        featureTaskId: UUID_PROP('Optional Feature task id filter'),
        status: { type: 'string', enum: [...BugStatusSchema.options], description: 'Bug status' },
        source: { type: 'string', enum: [...BugSourceSchema.options], description: 'Bug source' },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: `Severity (${BugSeveritySchema.options.map((v) => `${v}=${BUG_SEVERITY_KPI_LABELS[v]}`).join(', ')})`,
        },
        scope: {
          type: 'string',
          enum: [...BugScopeFilterSchema.options],
          description: 'Release scope filter (in_scope, out_of_scope, or unset)',
        },
        environment: {
          type: 'string',
          enum: [...BugEnvironmentSchema.options],
          description: 'Environment filter',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 500,
          description: 'Maximum bugs to return (default 200)',
        },
      },
      additionalProperties: false,
    },
    run: listMyBugsMcp,
  },
  {
    name: 'list_bugs',
    title: 'List Workspace Bugs',
    description:
      'List Bugs in one Workspace with optional filters/queues (enforces AUTH-013 for Developers, assigned_work=Dev only, retest=QA only).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Optional root Feature task id'),
        requirementId: UUID_PROP('Optional Requirement id'),
        testResultId: UUID_PROP('Optional Test Result id'),
        assigneeId: UUID_PROP('Optional Developer assignee id'),
        status: { type: 'string', enum: [...BugStatusSchema.options], description: 'Bug status' },
        environment: {
          type: 'string',
          enum: [...BugEnvironmentSchema.options],
          description: 'Environment filter',
        },
        source: { type: 'string', enum: [...BugSourceSchema.options], description: 'Bug source' },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: `Severity (${BugSeveritySchema.options.map((v) => `${v}=${BUG_SEVERITY_KPI_LABELS[v]}`).join(', ')})`,
        },
        scope: {
          type: 'string',
          enum: [...BugScopeFilterSchema.options],
          description: 'Release scope filter (in_scope, out_of_scope, or unset)',
        },
        queue: {
          type: 'string',
          enum: ['assigned_work', 'retest'],
          description: 'Actionable queue filter (assigned_work for Dev; retest for QA)',
        },
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listBugsMcp,
  },
  {
    name: 'get_bug',
    title: 'Get Bug Detail',
    description:
      'Read one Bug with originating Feature/Requirement/Test Context, evidence links, and PII-redacted linked tickets (enforces AUTH-013).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Bug id'),
      },
      required: ['workspaceId', 'bugId'],
      additionalProperties: false,
    },
    run: getBugMcp,
  },
  {
    name: 'get_bug_retest_history',
    title: 'Get Bug Retest History',
    description:
      'Read chronological Developer resolution events, evidence links, and QA retest cycles for one Bug (enforces AUTH-013).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Bug id'),
      },
      required: ['workspaceId', 'bugId'],
      additionalProperties: false,
    },
    run: getBugRetestHistoryMcp,
  },
  {
    name: 'list_bug_activity',
    title: 'List Bug Activity',
    description:
      'List chronological audit activity entries for one Bug (enforces AUTH-013 for Developers).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Bug id'),
      },
      required: ['workspaceId', 'bugId'],
      additionalProperties: false,
    },
    run: listBugActivityMcp,
  },
  {
    name: 'list_feature_specs',
    title: 'List Workspace Feature Specs',
    description:
      'List Feature Specs in a Workspace with optional featureTaskId filter (Plan/PRD/Tasks sections, completeness, and recent versions).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Optional root Feature task id filter'),
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listFeatureSpecsMcp,
  },
  {
    name: 'list_spec_questions',
    title: 'List Feature Spec Questions',
    description:
      'List clarifying questions and recorded answers on a Feature Spec in an active Workspace.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        specId: UUID_PROP('Feature Spec id'),
      },
      required: ['workspaceId', 'specId'],
      additionalProperties: false,
    },
    run: listSpecQuestionsMcp,
  },
  {
    name: 'list_requirements',
    title: 'List Workspace Requirements',
    description: 'List all Requirements defined inside an active Workspace ordered by code.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listRequirementsMcp,
  },
  {
    name: 'get_requirement',
    title: 'Get Requirement Detail',
    description:
      'Read one Workspace Requirement together with its Acceptance Criteria and linked Tasks.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        requirementId: UUID_PROP('Requirement id'),
      },
      required: ['workspaceId', 'requirementId'],
      additionalProperties: false,
    },
    run: getRequirementMcp,
  },
  {
    name: 'list_acceptance_criteria',
    title: 'List Requirement Acceptance Criteria',
    description: 'List all Acceptance Criteria (AC-1..AC-n) for one Workspace Requirement.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        requirementId: UUID_PROP('Requirement id'),
      },
      required: ['workspaceId', 'requirementId'],
      additionalProperties: false,
    },
    run: listAcceptanceCriteriaMcp,
  },
  {
    name: 'get_product_brief',
    title: 'Get Task Product Brief',
    description:
      'Read the linked Product Brief and current version for a Feature or Task (enforces ADR-043 / AUTH-013).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Task id'),
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: getProductBriefMcp,
  },
  {
    name: 'list_qa_documents',
    title: 'List Workspace QA Documents',
    description: 'List QA Documents in an active Workspace with optional folderId filter.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        folderId: UUID_PROP('Optional Work Folder id filter'),
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listQaDocumentsMcp,
  },
  {
    name: 'get_qa_document',
    title: 'Get QA Document with Versions',
    description: 'Read one QA Document together with its current and historical versions.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        documentId: UUID_PROP('QA Document id'),
      },
      required: ['workspaceId', 'documentId'],
      additionalProperties: false,
    },
    run: getQaDocumentMcp,
  },
  {
    name: 'get_workspace_traceability',
    title: 'Get Workspace Traceability Matrix',
    description:
      'Read the Workspace traceability summary mapping Requirements, Tasks, QA Documents, and Test Cases.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: getWorkspaceTraceabilityMcp,
  },
  {
    name: 'get_delivery_trace',
    title: 'Get Feature Delivery Trace',
    description:
      'Read structural and execution traceability across Requirements, AC, implementing Subtasks, and Test Cases for a Feature/Task (enforces ADR-043 / AUTH-013).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Feature or Subtask id'),
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: getDeliveryTraceMcp,
  },
  {
    name: 'list_requirement_test_cases',
    title: 'List Requirement Test Cases',
    description:
      'List active QA Test Cases linked to one Workspace Requirement with the latest run status (read-only). QA creates Test Cases with create_test_case.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        requirementId: UUID_PROP('Requirement id'),
      },
      required: ['workspaceId', 'requirementId'],
      additionalProperties: false,
    },
    run: listRequirementTestCasesMcp,
  },
  {
    name: 'get_effort_baseline',
    title: 'Get Workspace Effort Baseline',
    description:
      'Return median working days and sample counts per effort size over the last 90 days in a Workspace.',
    schema: WORKSPACE_ONLY_SCHEMA,
    run: getEffortBaselineMcp,
  },
  {
    name: 'get_workspace',
    title: 'Get Workspace Details',
    description:
      'Read metadata, settings, allowQaTaskCreation flag, archive state, and caller role for one Workspace.',
    schema: WORKSPACE_ONLY_SCHEMA,
    run: getWorkspaceMcp,
  },
  {
    name: 'list_workspace_activities',
    title: 'List Workspace Activities',
    description:
      'Read the paginated Workspace audit activity feed across tasks, bugs, test cases, folders, and memberships.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        entityType: {
          type: 'string',
          enum: [...WorkspaceActivityEntityTypeSchema.options],
          description: 'Optional activity entity type filter',
        },
        actorId: UUID_PROP('Optional actor user id filter'),
        startDate: { type: 'string', description: 'Optional start date (YYYY-MM-DD)' },
        endDate: { type: 'string', description: 'Optional end date (YYYY-MM-DD)' },
        page: { type: 'integer', minimum: 1, description: 'Page number (default 1)' },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Page size (default 50)' },
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listWorkspaceActivitiesMcp,
  },
  {
    name: 'get_qa_assurance_rollout',
    title: 'Get QA Assurance Rollout Settings',
    description: 'Read current Workspace QA assurance enforcement rollout mode.',
    schema: WORKSPACE_ONLY_SCHEMA,
    run: getQaAssuranceRolloutMcp,
  },
  {
    name: 'get_work_calendar',
    title: 'Get Workspace Work Calendar',
    description:
      'Read Workspace timezone, working days, default weekly capacity points, and holidays.',
    schema: WORKSPACE_ONLY_SCHEMA,
    run: getWorkCalendarMcp,
  },
  {
    name: 'list_task_attachments',
    title: 'List Task Attachment Metadata',
    description:
      'List attachment metadata (without binary download) for one Feature or Subtask (enforces ADR-043 / AUTH-013).',
    schema: WORKSPACE_AND_TASK_SCHEMA,
    run: listTaskAttachmentsMcp,
  },
  {
    name: 'get_my_capacity',
    title: 'My Weekly Capacity & Time Off',
    description:
      'Read the signed-in caller personal weekly effort capacity and upcoming time off ranges (own account only).',
    schema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    run: getMyCapacityMcp,
  },
  {
    name: 'list_notifications',
    title: 'List My Notifications',
    description: 'List in-app notifications, unread counts, and filters for the signed-in user.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Optional Workspace id filter'),
        unreadOnly: { type: 'boolean', description: 'Filter unread notifications only' },
        type: {
          type: 'string',
          enum: [...NotificationTypeSchema.options],
          description: 'Optional notification type filter',
        },
        limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Page size (default 20)' },
        offset: { type: 'integer', minimum: 0, description: 'Offset (default 0)' },
      },
      additionalProperties: false,
    },
    run: listNotificationsMcp,
  },
  {
    name: 'list_releases',
    title: 'List Product Releases',
    description:
      'List product-level Releases in a Workspace with server-computed Q3 gate (gateOk), Feature count, and production Bug counts. Read-only (AI-021): never accepts KPI or gate inputs.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        status: {
          type: 'string',
          enum: [...ReleaseStatusSchema.options],
          description: 'Optional Release status filter',
        },
        environment: {
          type: 'string',
          enum: [...ReleaseEnvironmentSchema.options],
          description: 'Optional target environment filter',
        },
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listReleasesMcp,
  },
  {
    name: 'get_release',
    title: 'Get Product Release Detail',
    description:
      'Return one product-level Release with included Features, QA Go/No-Go, PO approval, actual release timestamp, server-computed Q3 gate (gateOk), and production Bugs within 30 days (filtered by AUTH-013). Read-only (AI-021).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        releaseId: UUID_PROP('Release id'),
      },
      required: ['workspaceId', 'releaseId'],
      additionalProperties: false,
    },
    run: getReleaseMcp,
  },
];

const BUG_TRIAGE_READ_TOOLS: readonly ReadToolSpec[] = [
  {
    name: 'get_bug_triage_options',
    title: 'Get Bug Triage Requirement Options',
    description:
      'List Feature-scoped Requirement code/title options available to QA, Owner, or Admin when accepting a needs_triage Bug (QA-011; zero Feature task content leak).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        bugId: UUID_PROP('Bug id'),
      },
      required: ['workspaceId', 'bugId'],
      additionalProperties: false,
    },
    run: getBugTriageOptionsMcp,
  },
];

const DEVELOPER_READ_TOOLS: readonly ReadToolSpec[] = [
  {
    name: 'get_developer_readiness',
    title: 'Get Developer Readiness for QA Subtask',
    description:
      'Return whether Developer subtasks implementing the QA subtask Requirements are in review or done (ADR-041).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('QA Subtask id'),
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: getDeveloperReadinessMcp,
  },
];

const QA_READ_TOOLS: readonly ReadToolSpec[] = [
  {
    name: 'get_qa_workflow_summary',
    title: 'Get QA Workflow Summary',
    description:
      'Return active QA Test Cycle, gate blockers, baseline status, and next action for an assigned QA Subtask.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        taskId: UUID_PROP('Assigned QA Subtask id'),
      },
      required: ['workspaceId', 'taskId'],
      additionalProperties: false,
    },
    run: getQaWorkflowSummaryMcp,
  },
  {
    name: 'list_test_cases',
    title: 'List Workspace Test Cases',
    description:
      'List native/imported Test Cases in a Workspace with optional status/requirement/search filters.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        status: {
          type: 'string',
          enum: ['draft', 'in_review', 'active', 'archived'],
          description: 'Optional lifecycle status filter',
        },
        requirementId: UUID_PROP('Optional Requirement id filter'),
        search: { type: 'string', maxLength: 200, description: 'Optional title/reference search' },
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listTestCasesMcp,
  },
  {
    name: 'get_test_case',
    title: 'Get Test Case',
    description: 'Read one Test Case definition and its linked Requirements in a Workspace.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Test Case id'),
      },
      required: ['workspaceId', 'testCaseId'],
      additionalProperties: false,
    },
    run: getTestCaseMcp,
  },
  {
    name: 'list_test_runs',
    title: 'List Test Case Runs',
    description: 'List execution Test Runs and immutable Test Results for one Test Case.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Test Case id'),
      },
      required: ['workspaceId', 'testCaseId'],
      additionalProperties: false,
    },
    run: listTestRunsMcp,
  },
  {
    name: 'get_task_test_executions',
    title: 'Get Task Test Executions',
    description:
      'List Test Cases, latest active testCaseVersionId, latest Test Runs, and retest flags scoped to a Feature or QA Subtask (enforces ADR-043).',
    schema: WORKSPACE_AND_TASK_SCHEMA,
    run: getTaskTestExecutionsMcp,
  },
  {
    name: 'list_test_case_versions',
    title: 'List Test Case Revisions',
    description:
      'List Test Case version revisions (testCaseVersionId), lifecycle status, and Acceptance Criteria mapping counts.',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Test Case id'),
      },
      required: ['workspaceId', 'testCaseId'],
      additionalProperties: false,
    },
    run: listTestCaseVersionsMcp,
  },
  {
    name: 'list_qa_test_cycles',
    title: 'List QA Test Cycles',
    description:
      'List QA Test Cycles for a Feature Task (optionally filtered to one QA Subtask) in an active Workspace (QA only).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        featureTaskId: UUID_PROP('Feature Task id'),
        qaSubtaskId: UUID_PROP('Optional QA Subtask id filter'),
      },
      required: ['workspaceId', 'featureTaskId'],
      additionalProperties: false,
    },
    run: listQaTestCyclesMcp,
  },
  {
    name: 'get_test_case_version_ac',
    title: 'Get Test Case Version AC Mappings',
    description:
      'List Acceptance Criterion mappings and exclusion reasons for a specific Test Case version (QA only).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Target Test Case id'),
        testCaseVersionId: UUID_PROP('Target Test Case version id'),
      },
      required: ['workspaceId', 'testCaseId', 'testCaseVersionId'],
      additionalProperties: false,
    },
    run: getTestCaseVersionAcMcp,
  },
  {
    name: 'get_test_case_activity',
    title: 'Get Test Case Activity',
    description: 'Read chronological audit activity for a canonical Test Case (QA only).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        testCaseId: UUID_PROP('Target Test Case id'),
      },
      required: ['workspaceId', 'testCaseId'],
      additionalProperties: false,
    },
    run: getTestCaseActivityMcp,
  },
  {
    name: 'validate_test_scope',
    title: 'Validate Test Case Scope',
    description:
      'Dry-run validation of Requirement IDs and optional QA Subtask scope before creating or scoping a canonical Test Case (QA only, read-only).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Target Workspace id'),
        requirementIds: {
          type: 'array',
          items: UUID_PROP('Requirement id in Feature scope'),
          minItems: 1,
          maxItems: 50,
          description: 'Requirement ids to validate for Test Case scope',
        },
        qaSubtaskId: UUID_PROP('Optional QA Subtask id to verify Feature scope binding'),
      },
      required: ['workspaceId', 'requirementIds'],
      additionalProperties: false,
    },
    run: validateTestScopeMcp,
  },
];

const LEADER_READ_TOOLS: readonly ReadToolSpec[] = [
  {
    name: 'get_leader_pipeline',
    title: 'Get Leader SDLC Pipeline',
    description:
      'Return SDLC pipeline stages, Feature health reasons, open blockers, and team effort load for Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
        week: {
          type: 'string',
          enum: [...LEADER_PIPELINE_WEEKS],
          description: 'Week offset for team load calculation (default current)',
        },
      },
      additionalProperties: false,
    },
    run: getLeaderPipelineMcp,
  },
  {
    name: 'get_leader_timeline',
    title: 'Get Leader Team Timeline',
    description:
      'Return active member subtask timeline, capacity status, and schedule conflicts for Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
        startDate: { type: 'string', description: 'Optional start date (YYYY-MM-DD)' },
        endDate: { type: 'string', description: 'Optional end date (YYYY-MM-DD)' },
        specialty: {
          type: 'string',
          enum: ['all', 'frontend', 'backend', 'mobile', 'fullstack', 'qa'],
          description: 'Optional member specialty filter',
        },
        assigneeId: UUID_PROP('Optional member user id filter'),
      },
      additionalProperties: false,
    },
    run: getLeaderTimelineMcp,
  },
  {
    name: 'get_leader_quality',
    title: 'Get Leader Quality Metrics',
    description:
      'Return staging vs production bug counts, defect escape rate, and reopen rates for Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
        timeframe: {
          type: 'string',
          enum: ['week', 'month', 'quarter', 'all'],
          description: 'Rolling bug timeframe (default month)',
        },
      },
      additionalProperties: false,
    },
    run: getLeaderQualityMcp,
  },
  {
    name: 'get_leader_digest',
    title: 'Get Leader Report Digest',
    description:
      'Return the weekly or monthly leadership summary digest across Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
        type: {
          type: 'string',
          enum: ['weekly', 'monthly'],
          description: 'Digest cadence (default weekly)',
        },
      },
      additionalProperties: false,
    },
    run: getLeaderDigestMcp,
  },
  {
    name: 'get_leader_flow',
    title: 'Get Leader Flow Metrics',
    description:
      'Return lead time, cycle time, stage durations, throughput, and on-time completion metrics for Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
        timeframe: {
          type: 'string',
          enum: [...LeaderMetricsTimeframeSchema.options],
          description: 'Rolling window (default month)',
        },
      },
      additionalProperties: false,
    },
    run: getLeaderFlowMcp,
  },
  {
    name: 'get_leader_quality_board',
    title: 'Get Leader Quality Board',
    description:
      'Return staging/production bug counts, defect escape rate, reopen rate, and first-pass rate across Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
        timeframe: {
          type: 'string',
          enum: [...LeaderMetricsTimeframeSchema.options],
          description: 'Rolling window (default month)',
        },
      },
      additionalProperties: false,
    },
    run: getLeaderQualityBoardMcp,
  },
  {
    name: 'get_leader_workload',
    title: 'Get Leader Team Workload',
    description:
      'Return who needs help this week and why, multi-week load percentages, fixes, reviews and retests waiting per member, and redacted cross-Workspace counts for Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
        weeks: {
          type: 'integer',
          enum: [...LEADER_WORKLOAD_WEEK_COUNTS],
          description: 'Number of weeks starting from current week (4 or 8; default 4)',
        },
      },
      additionalProperties: false,
    },
    run: getLeaderWorkloadMcp,
  },
  {
    name: 'get_leader_blockers',
    title: 'Get Leader Blocker Board',
    description:
      'Return open blockers, resolution statistics, and 30-day category patterns across Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
      },
      additionalProperties: false,
    },
    run: getLeaderBlockersMcp,
  },
  {
    name: 'get_leader_feature',
    title: 'Get Leader Feature Detail',
    description:
      'Return pipeline stages, health reasons, open blockers, and subtask notes for one Feature in an Owner/Admin Workspace (AUTH-011 fail-closed).',
    schema: {
      type: 'object',
      properties: {
        featureId: UUID_PROP('Feature task id'),
      },
      required: ['featureId'],
      additionalProperties: false,
    },
    run: getLeaderFeatureMcp,
  },
  {
    name: 'get_leader_team_report',
    title: 'Get Leader Team Report',
    description:
      'Return structured weekly or monthly team delivery report (releases, done subtasks, blocked features, critical/high bugs, next-week load) for Owner/Admin Workspaces.',
    schema: {
      type: 'object',
      properties: {
        workspaceIds: WORKSPACE_IDS_PROP,
        period: {
          type: 'string',
          enum: [...LEADER_TEAM_REPORT_PERIODS],
          description: 'Report period cadence (default weekly)',
        },
        date: {
          type: 'string',
          description: 'Optional target day inside the period (YYYY-MM-DD; defaults to today)',
        },
      },
      additionalProperties: false,
    },
    run: getLeaderTeamReportMcp,
  },
];

const TICKET_READ_TOOLS: readonly ReadToolSpec[] = [
  {
    name: 'list_tickets',
    title: 'List Support Tickets',
    description:
      'List end-user support tickets in a Workspace (Owner, Admin, QA, or Support only; Developers and PO are denied to keep reporter data scoped to USER-TICKETS, ADR-049).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Workspace id'),
        view: {
          type: 'string',
          enum: ['open', 'all'],
          description: 'Filter view (default open; oldest first when open without status filter)',
        },
        status: {
          type: 'string',
          enum: [...TicketStatusSchema.options],
          description: 'Optional ticket status filter',
        },
        severity: {
          type: 'string',
          enum: [...BugSeveritySchema.options],
          description: 'Optional ticket severity filter',
        },
        channel: {
          type: 'string',
          enum: [...TicketChannelSchema.options],
          description: 'Optional intake channel filter',
        },
        q: {
          type: 'string',
          maxLength: 200,
          description: 'Optional search by title, reporter name, or ticket number',
        },
      },
      required: ['workspaceId'],
      additionalProperties: false,
    },
    run: listTicketsMcp,
  },
  {
    name: 'get_ticket',
    title: 'Get Support Ticket',
    description:
      'Return one end-user support ticket with append-only events, allowed next statuses, linked Bugs, and resolve-blocked reason (Owner, Admin, QA, or Support only; ADR-049).',
    schema: {
      type: 'object',
      properties: {
        workspaceId: UUID_PROP('Workspace id'),
        number: {
          type: 'integer',
          minimum: 1,
          description: 'Sequential ticket number within the Workspace',
        },
      },
      required: ['workspaceId', 'number'],
      additionalProperties: false,
    },
    run: getTicketMcp,
  },
];

function registerGroup(
  server: McpServer,
  userId: string,
  guarded: GuardedRunner,
  tools: readonly ReadToolSpec[],
): void {
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: fromJsonSchema<Record<string, unknown>>(tool.schema),
        annotations: READ_ONLY,
      },
      (args) => guarded(() => tool.run(userId, args)),
    );
  }
}

/**
 * Registers P7 (`v2`) read-only tools according to K4 role filtering (`AC-6.1`–`AC-9.2`).
 * Never exposes `K6` governance, sign-off, release, delete, membership, or deployment tools.
 */
export function registerMcpV2ReadTools(
  server: McpServer,
  userId: string,
  capabilities: McpRoleCapabilities,
  guarded: GuardedRunner,
): void {
  if (!capabilities.hasOnlySupportMembership) {
    registerGroup(server, userId, guarded, SHARED_READ_TOOLS);
  }
  if (capabilities.isDeveloper) {
    registerGroup(server, userId, guarded, DEVELOPER_READ_TOOLS);
  }
  if (capabilities.isQa) {
    registerGroup(server, userId, guarded, QA_READ_TOOLS);
  }
  if (capabilities.isQa || capabilities.isLeader) {
    registerGroup(server, userId, guarded, BUG_TRIAGE_READ_TOOLS);
  }
  if (capabilities.isLeader) {
    registerGroup(server, userId, guarded, LEADER_READ_TOOLS);
  }
  if (capabilities.canReadSupportTickets) {
    registerGroup(server, userId, guarded, TICKET_READ_TOOLS);
  }
}
