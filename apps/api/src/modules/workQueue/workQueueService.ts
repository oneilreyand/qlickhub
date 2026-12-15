import { Op, type Transaction } from 'sequelize';
import type {
  RoleAwareWorkQueue,
  TaskCommentHandoffKind,
  WorkQueueBucket,
  WorkQueueBucketCode,
  WorkQueueItem,
  WorkQueueNextActionCode,
  WorkQueueRole,
  WorkspaceRole,
} from '@qlick/contracts';
import { RoleAwareWorkQueueSchema } from '@qlick/contracts';
import { sequelize } from '../../db/sequelize.js';
import {
  QaDocumentModel,
  TaskDocumentModel,
  BugModel,
  QaTestCycleModel,
  QaSignOffCancellationModel,
  QaSignOffModel,
  ReleaseDecisionCancellationModel,
  ReleaseDecisionModel,
  RequirementModel,
  TaskCommentModel,
  TaskModel,
  TaskRequirementModel,
  UserModel,
} from '../../db/models/index.js';
import {
  listMemberSpecialties,
  requireActiveMember,
} from '../../db/repositories/workspaceMemberRepository.js';
import type { WorkspaceMemberModel } from '../../db/models/index.js';
import { claimableDeliveryAreas } from '../../policies/taskPolicy.js';
import { developerReadinessFor, describeReadiness } from '../testManagement/developerReadiness.js';
import { bugService } from '../bugs/bugService.js';
import { evaluateQaCompletionGate } from '../releaseDecisions/qaEvidenceCompletionGate.js';
import { iso } from '../../utils/dateUtils.js';
import {
  areaLabel,
  bugSeverityLabel,
  bugStatusLabel,
  describeQaGates,
  signOffLabel,
  taskStatusLabel,
} from './workQueueCopy.js';

const BUCKET_LIMIT = 100;
const priorityRank = { urgent: 0, high: 1, medium: 2, low: 3 } as const;

function queueRoleFor(role: WorkspaceRole): WorkQueueRole {
  if (role === 'dev') return 'developer';
  if (role === 'qa') return 'qa';
  return 'planner';
}

function itemId(
  bucketCode: WorkQueueBucketCode,
  subjectType: WorkQueueItem['subjectType'],
  subjectId: string,
) {
  return `${bucketCode}:${subjectType}:${subjectId}`;
}

function nextAction(code: WorkQueueNextActionCode, label: string): WorkQueueItem['nextAction'] {
  return { code, label };
}

function boundedReason(value: string): string {
  return value.length <= 500 ? value : `${value.slice(0, 497)}...`;
}

function sortItems(items: WorkQueueItem[]): WorkQueueItem[] {
  return [...items].sort((left, right) => {
    const leftDue = left.dueDate || '9999-12-31';
    const rightDue = right.dueDate || '9999-12-31';
    if (leftDue !== rightDue) return leftDue.localeCompare(rightDue);
    const leftPriority = left.priority ? priorityRank[left.priority] : 4;
    const rightPriority = right.priority ? priorityRank[right.priority] : 4;
    if (leftPriority !== rightPriority) return leftPriority - rightPriority;
    return left.title.localeCompare(right.title) || left.subjectId.localeCompare(right.subjectId);
  });
}

const WAITING_BUCKET_LABEL = 'Menunggu orang lain';

/**
 * Item the actor is waiting on someone else for (P4b, AC-4.3): read-only, no work action,
 * with a label naming who holds it. Never an authorization grant.
 */
function waitingItem(input: {
  subjectType: WorkQueueItem['subjectType'];
  subjectId: string;
  featureTaskId: string;
  title: string;
  reason: string;
  status: string;
  priority: WorkQueueItem['priority'];
  dueDate: string | null;
  sourceUpdatedAt: string;
  waitingOn: NonNullable<WorkQueueItem['waitingOn']>;
}): WorkQueueItem {
  return {
    id: itemId('waiting_on_others', input.subjectType, input.subjectId),
    bucketCode: 'waiting_on_others',
    subjectType: input.subjectType,
    subjectId: input.subjectId,
    featureTaskId: input.featureTaskId,
    title: input.title,
    reason: boundedReason(input.reason),
    nextAction: nextAction('view_context', 'Lihat konteks'),
    status: input.status,
    workState: 'read_only',
    priority: input.priority,
    dueDate: input.dueDate,
    sourceUpdatedAt: input.sourceUpdatedAt,
    waitingOn: input.waitingOn,
  };
}

function bucket(code: WorkQueueBucketCode, label: string, items: WorkQueueItem[]): WorkQueueBucket {
  const sorted = sortItems(items);
  return { code, label, total: sorted.length, items: sorted.slice(0, BUCKET_LIMIT) };
}

const AVAILABLE_BUCKET_LABEL = 'Tersedia untuk diambil';

/**
 * P5g-2 (ADR-038, AC-5.10): open subtasks whose delivery area matches the actor's role and
 * persisted specialty, using the same matcher as the claim mutation. Cards expose only the
 * subtask summary needed to decide; they grant no other read access before the claim.
 */
async function availableToClaimBucket(
  membership: WorkspaceMemberModel,
  transaction: Transaction,
): Promise<WorkQueueBucket> {
  const areas = claimableDeliveryAreas(
    membership.role,
    await listMemberSpecialties(membership, transaction),
  );
  if (areas.length === 0) {
    return { code: 'available_to_claim', label: AVAILABLE_BUCKET_LABEL, total: 0, items: [] };
  }
  const { rows, count } = await TaskModel.findAndCountAll({
    where: {
      workspaceId: membership.workspaceId,
      assignmentMode: 'open',
      assigneeId: null,
      parentTaskId: { [Op.ne]: null },
      deliveryArea: { [Op.in]: areas },
      status: { [Op.notIn]: ['done', 'canceled'] },
    },
    order: [
      ['dueDate', 'ASC NULLS LAST'],
      ['id', 'ASC'],
    ],
    limit: BUCKET_LIMIT,
    transaction,
  });
  const items = rows.map<WorkQueueItem>((task) => ({
    id: itemId('available_to_claim', 'subtask', task.id),
    bucketCode: 'available_to_claim',
    subjectType: 'subtask',
    subjectId: task.id,
    featureTaskId: task.parentTaskId!,
    title: task.title,
    reason: `Subtask ${areaLabel(task.deliveryArea)} terbuka ini sesuai peran Anda dan bisa diambil.`,
    nextAction: nextAction('claim_subtask', 'Claim'),
    status: task.status,
    workState: 'actionable',
    priority: task.priority,
    dueDate: task.dueDate,
    sourceUpdatedAt: iso(task.updatedAt),
  }));
  return {
    code: 'available_to_claim',
    label: AVAILABLE_BUCKET_LABEL,
    total: count,
    items: sortItems(items),
  };
}

async function plannerBuckets(
  workspaceId: string,
  transaction: Transaction,
): Promise<WorkQueueBucket[]> {
  const features = await TaskModel.findAll({
    where: {
      workspaceId,
      parentTaskId: null,
      status: { [Op.notIn]: ['done', 'canceled'] },
    },
    transaction,
  });
  const featureIds = features.map((feature) => feature.id);
  if (featureIds.length === 0) {
    return [
      bucket('po_requirement_work', 'Requirement work', []),
      bucket('po_release_decision', 'Release decisions', []),
      bucket('po_timeline_work', 'Timeline work', []),
      bucket('waiting_on_others', WAITING_BUCKET_LABEL, []),
    ];
  }

  const familyTasks = await TaskModel.findAll({
    where: {
      workspaceId,
      [Op.or]: [{ id: { [Op.in]: featureIds } }, { parentTaskId: { [Op.in]: featureIds } }],
    },
    attributes: ['id', 'parentTaskId'],
    transaction,
  });
  const featureIdByTaskId = new Map(
    familyTasks.map((task) => [task.id, task.parentTaskId || task.id]),
  );
  const links = await TaskRequirementModel.findAll({
    where: { workspaceId, taskId: { [Op.in]: [...featureIdByTaskId.keys()] } },
    transaction,
  });
  const requirementIds = [...new Set(links.map((link) => link.requirementId))];
  const requirements =
    requirementIds.length > 0
      ? await RequirementModel.findAll({
          where: { workspaceId, id: { [Op.in]: requirementIds } },
          transaction,
        })
      : [];
  const requirementById = new Map(requirements.map((requirement) => [requirement.id, requirement]));
  const requirementIdsByFeatureId = new Map<string, Set<string>>();
  for (const link of links) {
    const featureTaskId = featureIdByTaskId.get(link.taskId);
    if (!featureTaskId) continue;
    const current = requirementIdsByFeatureId.get(featureTaskId) || new Set<string>();
    current.add(link.requirementId);
    requirementIdsByFeatureId.set(featureTaskId, current);
  }

  const signOffs = await QaSignOffModel.findAll({
    where: { workspaceId, featureTaskId: { [Op.in]: featureIds } },
    include: [{ model: QaSignOffCancellationModel, as: 'cancellation', required: false }],
    order: [
      ['signedAt', 'DESC'],
      ['id', 'DESC'],
    ],
    transaction,
  });
  const latestSignOffByFeatureId = new Map<string, QaSignOffModel>();
  for (const signOff of signOffs) {
    if (!signOff.cancellation && !latestSignOffByFeatureId.has(signOff.featureTaskId)) {
      latestSignOffByFeatureId.set(signOff.featureTaskId, signOff);
    }
  }
  const latestSignOffIds = [...latestSignOffByFeatureId.values()].map((signOff) => signOff.id);
  const decidedSignOffIds =
    latestSignOffIds.length > 0
      ? new Set(
          (
            await ReleaseDecisionModel.findAll({
              where: { workspaceId, qaSignOffId: { [Op.in]: latestSignOffIds } },
              include: [
                { model: ReleaseDecisionCancellationModel, as: 'cancellation', required: false },
              ],
              transaction,
            })
          )
            .filter((decision) => !decision.cancellation)
            .map((decision) => decision.qaSignOffId),
        )
      : new Set<string>();

  // E2E-SDLC-FLOW P7: a Feature with Requirements but an unapproved Product Brief blocks QA.
  const briefLinks = await TaskDocumentModel.findAll({
    where: { workspaceId, taskId: { [Op.in]: featureIds }, linkType: 'primary_prd' },
    include: [{ model: QaDocumentModel, as: 'document', attributes: ['status', 'docType'] }],
    transaction,
  });
  const unapprovedBriefFeatureIds = new Set(
    briefLinks
      .filter((link) => {
        const document = (link as TaskDocumentModel & { document?: QaDocumentModel }).document;
        return document?.docType === 'product_brief' && document.status !== 'approved';
      })
      .map((link) => link.taskId),
  );

  const requirementItems: WorkQueueItem[] = [];
  const releaseItems: WorkQueueItem[] = [];
  const timelineItems: WorkQueueItem[] = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const feature of features) {
    const linkedIds = [...(requirementIdsByFeatureId.get(feature.id) || [])];
    const nonActive = linkedIds
      .map((id) => requirementById.get(id))
      .filter((requirement) => requirement && requirement.status !== 'active');
    if (linkedIds.length === 0 || nonActive.length > 0) {
      const noRequirements = linkedIds.length === 0;
      requirementItems.push({
        id: itemId('po_requirement_work', 'feature', feature.id),
        bucketCode: 'po_requirement_work',
        subjectType: 'feature',
        subjectId: feature.id,
        featureTaskId: feature.id,
        title: feature.title,
        reason: noRequirements
          ? 'Belum ada Requirement yang tertaut ke Feature atau subtask-nya.'
          : `${nonActive.length} Requirement tertaut belum aktif.`,
        nextAction: noRequirements
          ? nextAction('add_requirement', 'Add Requirement')
          : nextAction('complete_requirement', 'Complete Requirement'),
        status: feature.status,
        workState: 'actionable',
        priority: feature.priority,
        dueDate: feature.dueDate,
        sourceUpdatedAt: iso(feature.updatedAt),
      });
    } else if (unapprovedBriefFeatureIds.has(feature.id)) {
      requirementItems.push({
        id: itemId('po_requirement_work', 'feature', feature.id),
        bucketCode: 'po_requirement_work',
        subjectType: 'feature',
        subjectId: feature.id,
        featureTaskId: feature.id,
        title: feature.title,
        reason: 'Brief Produk belum disetujui; QA belum bisa memulai siklus uji.',
        nextAction: nextAction('approve_product_brief', 'Setujui Brief'),
        status: feature.status,
        workState: 'actionable',
        priority: feature.priority,
        dueDate: feature.dueDate,
        sourceUpdatedAt: iso(feature.updatedAt),
      });
    }

    const latestSignOff = latestSignOffByFeatureId.get(feature.id);
    if (latestSignOff && !decidedSignOffIds.has(latestSignOff.id)) {
      releaseItems.push({
        id: itemId('po_release_decision', 'feature', feature.id),
        bucketCode: 'po_release_decision',
        subjectType: 'feature',
        subjectId: feature.id,
        featureTaskId: feature.id,
        title: feature.title,
        reason: `Persetujuan QA terbaru ${signOffLabel(latestSignOff.decision)} dan belum punya Keputusan Rilis.`,
        nextAction: nextAction('record_release_decision', 'Record Release Decision'),
        status: feature.status,
        workState: 'actionable',
        priority: feature.priority,
        dueDate: feature.dueDate,
        sourceUpdatedAt: iso(latestSignOff.signedAt),
      });
    }

    const missingStart = !feature.startDate;
    const missingDue = !feature.dueDate;
    const overdue = Boolean(feature.dueDate && feature.dueDate < today);
    if (missingStart || missingDue || overdue) {
      const missingParts = [missingStart ? 'tanggal mulai' : null, missingDue ? 'tenggat' : null]
        .filter(Boolean)
        .join(' dan ');
      timelineItems.push({
        id: itemId('po_timeline_work', 'feature', feature.id),
        bucketCode: 'po_timeline_work',
        subjectType: 'feature',
        subjectId: feature.id,
        featureTaskId: feature.id,
        title: feature.title,
        reason: missingParts
          ? `Feature belum punya ${missingParts}.`
          : `Tenggat Feature ${feature.dueDate} sudah lewat dan pekerjaannya masih terbuka.`,
        nextAction: missingParts
          ? nextAction('schedule_feature', 'Schedule Feature')
          : nextAction('review_timeline', 'Review Timeline'),
        status: feature.status,
        workState: 'actionable',
        priority: feature.priority,
        dueDate: feature.dueDate,
        sourceUpdatedAt: iso(feature.updatedAt),
      });
    }
  }

  // Menunggu orang lain (P4c-9, AC-4.3): Feature tanpa pekerjaan PO yang masih punya subtask
  // belum selesai berada di tangan Developer atau QA.
  const poWorkFeatureIds = new Set(
    [...requirementItems, ...releaseItems, ...timelineItems].map((item) => item.subjectId),
  );
  const idleFeatures = features.filter((feature) => !poWorkFeatureIds.has(feature.id));
  const waitingItems: WorkQueueItem[] = [];
  if (idleFeatures.length > 0) {
    const openSubtasks = await TaskModel.findAll({
      where: {
        workspaceId,
        parentTaskId: { [Op.in]: idleFeatures.map((feature) => feature.id) },
        status: { [Op.notIn]: ['done', 'canceled'] },
      },
      attributes: ['id', 'parentTaskId', 'deliveryArea'],
      transaction,
    });
    const openSubtasksByFeatureId = new Map<string, TaskModel[]>();
    for (const subtask of openSubtasks) {
      const current = openSubtasksByFeatureId.get(subtask.parentTaskId!) || [];
      current.push(subtask);
      openSubtasksByFeatureId.set(subtask.parentTaskId!, current);
    }
    for (const feature of idleFeatures) {
      const open = openSubtasksByFeatureId.get(feature.id);
      if (!open || open.length === 0) continue;
      const withDeveloper = open.some((subtask) => subtask.deliveryArea !== 'qa');
      waitingItems.push(
        waitingItem({
          subjectType: 'feature',
          subjectId: feature.id,
          featureTaskId: feature.id,
          title: feature.title,
          reason: `${open.length} subtask belum selesai di tangan ${withDeveloper ? 'Developer' : 'QA'}.`,
          status: feature.status,
          priority: feature.priority,
          dueDate: feature.dueDate,
          sourceUpdatedAt: iso(feature.updatedAt),
          waitingOn: withDeveloper
            ? { role: 'developer', label: 'Menunggu Developer' }
            : { role: 'qa', label: 'Menunggu QA' },
        }),
      );
    }
  }

  return [
    bucket('po_requirement_work', 'Requirement work', requirementItems),
    bucket('po_release_decision', 'Release decisions', releaseItems),
    bucket('po_timeline_work', 'Timeline work', timelineItems),
    bucket('waiting_on_others', WAITING_BUCKET_LABEL, waitingItems),
  ];
}

async function developerBuckets(
  workspaceId: string,
  actorId: string,
  transaction: Transaction,
): Promise<WorkQueueBucket[]> {
  const tasks = await TaskModel.findAll({
    where: {
      workspaceId,
      assigneeId: actorId,
      parentTaskId: { [Op.ne]: null },
      status: { [Op.in]: ['todo', 'in_progress', 'changes_requested'] },
    },
    transaction,
  });
  const bugs = await BugModel.findAll({
    where: {
      workspaceId,
      assigneeId: actorId,
      status: { [Op.in]: ['open', 'in_progress', 'reopened'] },
    },
    transaction,
  });

  const assignedItems = tasks
    .filter((task) => task.status === 'todo' || task.status === 'in_progress')
    .map<WorkQueueItem>((task) => ({
      id: itemId('dev_assigned_work', 'subtask', task.id),
      bucketCode: 'dev_assigned_work',
      subjectType: 'subtask',
      subjectId: task.id,
      featureTaskId: task.parentTaskId!,
      title: task.title,
      reason: `Subtask ${areaLabel(task.deliveryArea)} ini ditugaskan kepada Anda dan ${taskStatusLabel(task.status)}.`,
      nextAction:
        task.status === 'todo'
          ? nextAction('start_subtask', 'Start Subtask')
          : nextAction('continue_subtask', 'Continue Subtask'),
      status: task.status,
      workState: 'actionable',
      priority: task.priority,
      dueDate: task.dueDate,
      sourceUpdatedAt: iso(task.updatedAt),
    }));
  const blockedItems = tasks
    .filter((task) => task.status === 'changes_requested')
    .map<WorkQueueItem>((task) => ({
      id: itemId('dev_blocked_work', 'subtask', task.id),
      bucketCode: 'dev_blocked_work',
      subjectType: 'subtask',
      subjectId: task.id,
      featureTaskId: task.parentTaskId!,
      title: task.title,
      reason: boundedReason(
        task.reviewNotes?.trim()
          ? `Perbaikan diminta: ${task.reviewNotes.trim()}`
          : 'Perbaikan diminta saat review.',
      ),
      nextAction: nextAction('address_review_feedback', 'Address Review Feedback'),
      status: task.status,
      workState: 'actionable',
      priority: task.priority,
      dueDate: task.dueDate,
      sourceUpdatedAt: iso(task.updatedAt),
    }));
  const bugItems = bugs.map<WorkQueueItem>((bug) => ({
    id: itemId('dev_bug_fix', 'bug', bug.id),
    bucketCode: 'dev_bug_fix',
    subjectType: 'bug',
    subjectId: bug.id,
    featureTaskId: bug.featureTaskId,
    title: bug.title,
    reason: `Bug tingkat ${bugSeverityLabel(bug.severity)} ditugaskan kepada Anda dan ${bugStatusLabel(bug.status)}.`,
    nextAction:
      bug.status === 'in_progress'
        ? nextAction('continue_bug_fix', 'Continue Bug Fix')
        : nextAction('start_bug_fix', 'Start Bug Fix'),
    status: bug.status,
    workState: 'actionable',
    priority: bug.severity === 'critical' ? 'urgent' : bug.severity,
    dueDate: null,
    sourceUpdatedAt: iso(bug.updatedAt),
  }));

  const [inReviewTasks, resolvedBugs] = await Promise.all([
    TaskModel.findAll({
      where: {
        workspaceId,
        assigneeId: actorId,
        parentTaskId: { [Op.ne]: null },
        status: 'in_review',
      },
      transaction,
    }),
    BugModel.findAll({
      where: { workspaceId, assigneeId: actorId, status: 'resolved' },
      transaction,
    }),
  ]);
  const waitingItems = [
    ...inReviewTasks.map((task) =>
      waitingItem({
        subjectType: 'subtask',
        subjectId: task.id,
        featureTaskId: task.parentTaskId!,
        title: task.title,
        reason: 'Subtask sudah dikirim ke QA dan sedang menunggu hasil review.',
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        sourceUpdatedAt: iso(task.updatedAt),
        waitingOn: { role: 'qa', label: 'Menunggu QA' },
      }),
    ),
    ...resolvedBugs.map((bug) =>
      waitingItem({
        subjectType: 'bug',
        subjectId: bug.id,
        featureTaskId: bug.featureTaskId,
        title: bug.title,
        reason: 'Perbaikan Bug sudah dikirim dan menunggu verifikasi ulang QA.',
        status: bug.status,
        priority: bug.severity === 'critical' ? 'urgent' : bug.severity,
        dueDate: null,
        sourceUpdatedAt: iso(bug.updatedAt),
        waitingOn: { role: 'qa', label: 'Menunggu verifikasi QA' },
      }),
    ),
  ];

  return [
    bucket('dev_assigned_work', 'Assigned work', assignedItems),
    bucket('dev_blocked_work', 'Review feedback', blockedItems),
    bucket('dev_bug_fix', 'Bug fixes', bugItems),
    bucket('waiting_on_others', WAITING_BUCKET_LABEL, waitingItems),
  ];
}

async function qaBuckets(
  workspaceId: string,
  actorId: string,
  transaction: Transaction,
): Promise<WorkQueueBucket[]> {
  // E2E-SDLC-FLOW P2 (K5): QA sees only its own QA subtasks. A Feature without a QA subtask
  // assigned to this QA never appears, so every card opens a page the QA may read.
  const tasks = await TaskModel.findAll({
    where: {
      workspaceId,
      parentTaskId: { [Op.ne]: null },
      assigneeId: actorId,
      deliveryArea: 'qa',
      status: { [Op.in]: ['todo', 'in_progress', 'changes_requested', 'in_review'] },
    },
    transaction,
  });
  const readinessByQaSubtask = await developerReadinessFor(workspaceId, tasks, transaction);
  // Keep the compact queue on the exact same persisted scope as the Bug endpoint.
  // The endpoint checks origin QA ownership, the latest Resolution Event, and final Attempts.
  const bugs = await bugService.listBugs(workspaceId, actorId, { queue: 'retest' }, transaction);
  const signOffCycles = await QaTestCycleModel.findAll({
    where: {
      workspaceId,
      ownerQaId: actorId,
      status: { [Op.in]: ['planned', 'in_progress'] },
    },
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
    transaction,
  });
  const featureIds = [...new Set(signOffCycles.map((cycle) => cycle.featureTaskId))];
  const features = featureIds.length
    ? await TaskModel.findAll({
        where: { workspaceId, id: { [Op.in]: featureIds }, parentTaskId: null },
        transaction,
      })
    : [];
  const featureById = new Map(features.map((feature) => [feature.id, feature]));
  const qaSubtasks = signOffCycles.length
    ? await TaskModel.findAll({
        where: {
          workspaceId,
          id: { [Op.in]: signOffCycles.map((cycle) => cycle.qaSubtaskId) },
          deliveryArea: 'qa',
          assigneeId: actorId,
        },
        transaction,
      })
    : [];
  const qaSubtaskById = new Map(qaSubtasks.map((subtask) => [subtask.id, subtask]));
  const signOffs = featureIds.length
    ? await QaSignOffModel.findAll({
        where: { workspaceId, featureTaskId: { [Op.in]: featureIds } },
        include: [{ model: QaSignOffCancellationModel, as: 'cancellation', required: false }],
        order: [
          ['signedAt', 'DESC'],
          ['id', 'DESC'],
        ],
        transaction,
      })
    : [];
  const latestSignOffByCycleId = new Map<string, QaSignOffModel>();
  for (const signOff of signOffs) {
    if (
      signOff.testCycleId &&
      !signOff.cancellation &&
      !latestSignOffByCycleId.has(signOff.testCycleId)
    ) {
      latestSignOffByCycleId.set(signOff.testCycleId, signOff);
    }
  }

  // One card per QA subtask, opening that subtask. The reason carries the Developer readiness
  // for the Requirements it covers (ADR-041), so no separate Feature card points elsewhere.
  const testItems = [
    ...tasks.map<WorkQueueItem>((task) => {
      const isReview = task.status === 'in_review';
      const action = isReview
        ? nextAction('review_subtask', 'Review Subtask')
        : task.status === 'changes_requested'
          ? nextAction('resume_qa_task', 'Resume QA Task')
          : nextAction('execute_qa_task', 'Execute QA Task');
      return {
        id: itemId('qa_test_work', 'subtask', task.id),
        bucketCode: 'qa_test_work',
        subjectType: 'subtask',
        subjectId: task.id,
        featureTaskId: task.parentTaskId!,
        title: task.title,
        reason: isReview
          ? 'Subtask QA menunggu review.'
          : describeReadiness(
              readinessByQaSubtask.get(task.id) ?? {
                scope: 'feature',
                total: 0,
                ready: 0,
                isReadyToTest: false,
                pending: [],
              },
            ),
        nextAction: action,
        status: task.status,
        workState: 'actionable',
        priority: task.priority,
        dueDate: task.dueDate,
        sourceUpdatedAt: iso(task.updatedAt),
      };
    }),
  ];
  const retestItems = bugs.map<WorkQueueItem>((bug) => ({
    id: itemId('qa_retest_work', 'bug', bug.id),
    bucketCode: 'qa_retest_work',
    subjectType: 'bug',
    subjectId: bug.id,
    featureTaskId: bug.featureTaskId,
    title: bug.title,
    reason: `Bug tingkat ${bugSeverityLabel(bug.severity)} sudah diperbaiki dan perlu diverifikasi ulang oleh QA.`,
    nextAction: nextAction('verify_bug_fix', 'Verify Bug Fix'),
    status: bug.status,
    priority: bug.severity === 'critical' ? 'urgent' : bug.severity,
    dueDate: null,
    sourceUpdatedAt: bug.updatedAt,
    workState: 'actionable',
  }));
  const signOffItems: WorkQueueItem[] = [];
  const queuedFeatureIds = new Set<string>();
  for (const cycle of signOffCycles) {
    const feature = featureById.get(cycle.featureTaskId);
    const qaSubtask = qaSubtaskById.get(cycle.qaSubtaskId);
    if (
      !feature ||
      !qaSubtask ||
      qaSubtask.parentTaskId !== feature.id ||
      queuedFeatureIds.has(feature.id)
    ) {
      continue;
    }
    queuedFeatureIds.add(feature.id);
    const latestSignOff = latestSignOffByCycleId.get(cycle.id);
    if (latestSignOff?.decision === 'approved') {
      signOffItems.push({
        id: itemId('qa_sign_off', 'feature', feature.id),
        bucketCode: 'qa_sign_off',
        subjectType: 'feature',
        subjectId: feature.id,
        featureTaskId: feature.id,
        title: feature.title,
        reason: 'Persetujuan QA untuk siklus Anda sudah tercatat. Evidence tetap dapat ditinjau.',
        nextAction: nextAction('view_context', 'View QA Sign-off context'),
        status: feature.status,
        workState: 'read_only',
        priority: feature.priority,
        dueDate: feature.dueDate,
        sourceUpdatedAt: iso(latestSignOff.signedAt),
      });
      continue;
    }

    // Selama QA Subtask belum selesai, pekerjaannya sudah tampil di bucket qa_test_work.
    // Kartu Persetujuan QA yang tertahan hanya menggandakan pekerjaan yang sama, jadi
    // baru dibuat setelah subtask selesai.
    if (qaSubtask.status !== 'done') continue;

    const gate = await evaluateQaCompletionGate(
      workspaceId,
      feature.id,
      qaSubtask.id,
      actorId,
      transaction,
      cycle.id,
    );
    const isActionable = gate.ready;
    signOffItems.push({
      id: itemId('qa_sign_off', 'feature', feature.id),
      bucketCode: 'qa_sign_off',
      subjectType: 'feature',
      subjectId: feature.id,
      featureTaskId: feature.id,
      title: feature.title,
      reason: isActionable
        ? latestSignOff
          ? 'Persetujuan QA sebelumnya ditolak; evidence pada siklus Anda kini siap untuk disertifikasi ulang.'
          : 'Evidence pada siklus QA Anda siap untuk dicatat sebagai Persetujuan QA.'
        : `Persetujuan QA belum siap: ${describeQaGates(gate.failedGateCodes)}.`,
      nextAction: nextAction(
        isActionable ? 'record_qa_sign_off' : 'view_context',
        isActionable ? 'Record QA Sign-off' : 'View QA Sign-off context',
      ),
      status: feature.status,
      workState: isActionable ? 'actionable' : 'blocked',
      priority: feature.priority,
      dueDate: feature.dueDate,
      sourceUpdatedAt: latestSignOff ? iso(latestSignOff.signedAt) : iso(cycle.updatedAt),
    });
  }

  const ownQaSubtasks = await TaskModel.findAll({
    where: {
      workspaceId,
      assigneeId: actorId,
      deliveryArea: 'qa',
      parentTaskId: { [Op.ne]: null },
    },
    attributes: ['parentTaskId'],
    transaction,
  });
  const ownFeatureIds = Array.from(new Set(ownQaSubtasks.map((task) => task.parentTaskId!)));
  const [reportedBugs, returnedTasks] = await Promise.all([
    BugModel.findAll({
      where: {
        workspaceId,
        createdBy: actorId,
        status: { [Op.in]: ['open', 'in_progress', 'reopened'] },
      },
      transaction,
    }),
    ownFeatureIds.length === 0
      ? Promise.resolve([] as TaskModel[])
      : TaskModel.findAll({
          where: {
            workspaceId,
            parentTaskId: { [Op.in]: ownFeatureIds },
            deliveryArea: { [Op.ne]: 'qa' },
            status: 'changes_requested',
          },
          transaction,
        }),
  ]);
  const waitingItems = [
    ...returnedTasks.map((task) =>
      waitingItem({
        subjectType: 'subtask',
        subjectId: task.id,
        featureTaskId: task.parentTaskId!,
        title: task.title,
        reason: 'Subtask dikembalikan ke Developer dan menunggu revisi.',
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        sourceUpdatedAt: iso(task.updatedAt),
        waitingOn: { role: 'developer', label: 'Menunggu Developer merevisi' },
      }),
    ),
    ...reportedBugs.map((bug) =>
      waitingItem({
        subjectType: 'bug',
        subjectId: bug.id,
        featureTaskId: bug.featureTaskId,
        title: bug.title,
        reason: 'Bug yang Anda laporkan sedang menunggu perbaikan Developer.',
        status: bug.status,
        priority: bug.severity === 'critical' ? 'urgent' : bug.severity,
        dueDate: null,
        sourceUpdatedAt: iso(bug.updatedAt),
        waitingOn: { role: 'developer', label: 'Menunggu Developer memperbaiki' },
      }),
    ),
  ];

  return [
    bucket('qa_test_work', 'Test and review work', testItems),
    bucket('qa_retest_work', 'Retest work', retestItems),
    bucket('qa_sign_off', 'QA Sign-off', signOffItems),
    bucket('waiting_on_others', WAITING_BUCKET_LABEL, waitingItems),
  ];
}

const DEVELOPER_VISIBLE_KINDS: TaskCommentHandoffKind[] = ['review_feedback', 'question', 'answer'];
const QA_VISIBLE_KINDS: TaskCommentHandoffKind[] = [
  'ready_for_qa',
  'fix_ready',
  'question',
  'answer',
];

/**
 * P4a (AC-4.2): adds the handoff sender and the latest handoff message to subtask items.
 * Three batched reads (comments, review notes, user names) regardless of the item count.
 */
async function attachHandoffMessages(
  workspaceId: string,
  queueRole: WorkQueueRole,
  buckets: WorkQueueBucket[],
  transaction: Transaction,
): Promise<void> {
  if (queueRole === 'planner') return;
  // Open work is not the actor's yet: no handoff messages before a claim (ADR-038).
  const items = buckets
    .filter((item) => item.code !== 'available_to_claim')
    .flatMap((item) => item.items)
    .filter((item) => item.subjectType === 'subtask');
  const taskIds = Array.from(new Set(items.map((item) => item.subjectId)));
  if (taskIds.length === 0) return;
  const visibleKinds = queueRole === 'developer' ? DEVELOPER_VISIBLE_KINDS : QA_VISIBLE_KINDS;

  const [comments, reviewTasks] = await Promise.all([
    TaskCommentModel.findAll({
      where: {
        workspaceId,
        taskId: { [Op.in]: taskIds },
        handoffKind: { [Op.in]: visibleKinds },
      },
      attributes: [
        'id',
        'taskId',
        'authorId',
        'parentCommentId',
        'handoffKind',
        'body',
        'createdAt',
      ],
      order: [['createdAt', 'DESC']],
      transaction,
    }),
    TaskModel.findAll({
      where: { workspaceId, id: { [Op.in]: taskIds }, status: 'changes_requested' },
      attributes: ['id', 'reviewNotes', 'reviewedBy', 'updatedAt'],
      transaction,
    }),
  ]);

  const latestByTask = new Map<string, TaskCommentModel>();
  for (const comment of comments) {
    if (!latestByTask.has(comment.taskId)) latestByTask.set(comment.taskId, comment);
  }
  const reviewByTask = new Map(reviewTasks.map((task) => [task.id, task]));

  // E2E-SDLC-FLOW P2: a QA card is the QA subtask, while "ready for QA" messages are written on
  // the Developer subtasks of the same Feature. Show the newest of those on the QA card, as a
  // fresh thread (replies go to the QA subtask, not to another task's thread).
  const siblingReadyByFeature = new Map<string, TaskCommentModel>();
  if (queueRole === 'qa') {
    const featureIds = Array.from(new Set(items.map((item) => item.featureTaskId).filter(Boolean)));
    const siblings = featureIds.length
      ? await TaskModel.findAll({
          where: {
            workspaceId,
            parentTaskId: { [Op.in]: featureIds as string[] },
            [Op.or]: [{ deliveryArea: { [Op.ne]: 'qa' } }, { deliveryArea: { [Op.is]: null } }],
          },
          attributes: ['id', 'parentTaskId'],
          transaction,
        })
      : [];
    const featureBySibling = new Map(siblings.map((task) => [task.id, task.parentTaskId!]));
    const siblingComments = siblings.length
      ? await TaskCommentModel.findAll({
          where: {
            workspaceId,
            taskId: { [Op.in]: siblings.map((task) => task.id) },
            handoffKind: 'ready_for_qa',
          },
          attributes: ['id', 'taskId', 'authorId', 'handoffKind', 'body', 'createdAt'],
          order: [['createdAt', 'DESC']],
          transaction,
        })
      : [];
    for (const comment of siblingComments) {
      const featureId = featureBySibling.get(comment.taskId);
      if (featureId && !siblingReadyByFeature.has(featureId)) {
        siblingReadyByFeature.set(featureId, comment);
      }
    }
  }

  const userIds = new Set<string>();
  for (const comment of latestByTask.values()) userIds.add(comment.authorId);
  for (const comment of siblingReadyByFeature.values()) userIds.add(comment.authorId);
  for (const task of reviewTasks) if (task.reviewedBy) userIds.add(task.reviewedBy);
  const users =
    userIds.size > 0
      ? await UserModel.findAll({
          where: { id: { [Op.in]: Array.from(userIds) } },
          attributes: ['id', 'name', 'email'],
          transaction,
        })
      : [];
  const nameById = new Map(users.map((user) => [user.id, user.name?.trim() || user.email]));

  for (const item of items) {
    const own = latestByTask.get(item.subjectId);
    const sibling = item.featureTaskId ? siblingReadyByFeature.get(item.featureTaskId) : undefined;
    if (sibling && (!own || sibling.createdAt > own.createdAt)) {
      item.sender = { id: sibling.authorId, name: nameById.get(sibling.authorId) || 'Anggota tim' };
      item.lastMessage = {
        id: sibling.id,
        threadRootId: null,
        body: sibling.body,
        kind: sibling.handoffKind,
        createdAt: iso(sibling.createdAt),
      };
      continue;
    }
    const comment = own;
    if (comment) {
      item.sender = {
        id: comment.authorId,
        name: nameById.get(comment.authorId) || 'Anggota tim',
      };
      item.lastMessage = {
        id: comment.id,
        threadRootId: comment.parentCommentId ?? comment.id,
        body: comment.body,
        kind: comment.handoffKind,
        createdAt: iso(comment.createdAt),
      };
      continue;
    }
    const review = reviewByTask.get(item.subjectId);
    const notes = review?.reviewNotes?.trim();
    if (review && notes) {
      if (review.reviewedBy) {
        item.sender = {
          id: review.reviewedBy,
          name: nameById.get(review.reviewedBy) || 'Anggota tim',
        };
      }
      item.lastMessage = {
        id: null,
        threadRootId: null,
        body: notes,
        kind: 'review_feedback',
        createdAt: iso(review.updatedAt),
      };
    }
  }
}

export class WorkQueueService {
  async getRoleAwareQueue(workspaceId: string, actorId: string): Promise<RoleAwareWorkQueue> {
    return sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      const queueRole = queueRoleFor(membership.role);
      const buckets =
        queueRole === 'planner'
          ? await plannerBuckets(workspaceId, transaction)
          : queueRole === 'developer'
            ? await developerBuckets(workspaceId, actorId, transaction)
            : await qaBuckets(workspaceId, actorId, transaction);
      if (queueRole !== 'planner') {
        buckets.push(await availableToClaimBucket(membership, transaction));
      }

      await attachHandoffMessages(workspaceId, queueRole, buckets, transaction);

      return RoleAwareWorkQueueSchema.parse({
        workspaceId,
        actorId,
        membershipRole: membership.role,
        queueRole,
        generatedAt: new Date().toISOString(),
        buckets,
      });
    });
  }
}

export const workQueueService = new WorkQueueService();
