import { sequelize } from '../../db/sequelize.js';
import {
  RequirementModel,
  AcceptanceCriterionModel,
  TaskRequirementModel,
  TaskModel,
  TaskActivityModel,
  RequirementTestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionAcceptanceCriterionModel,
  BugModel,
  FeatureReadinessBaselineRequirementModel,
  RequirementFindingModel,
} from '../../db/models/index.js';
import {
  assertCanReadRequirements,
  assertCanCreateRequirement,
  assertCanUpdateRequirement,
  assertCanLinkRequirement,
} from '../../policies/requirementPolicy.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { triggerAutoBaselineForRequirement } from '../featureReadiness/featureReadinessService.js';
import {
  Requirement,
  CreateRequirementInput,
  UpdateRequirementInput,
  RequirementDetailResponse,
  AcceptanceCriterion,
  CreateAcceptanceCriterionInput,
  UpdateAcceptanceCriterionInput,
  TaskRequirementLink,
  McpTaskRequirementWithAc,
  BulkCorrectTaskRequirementsInput,
  BulkCorrectTaskRequirementsResponse,
} from '@qlick/contracts';
import { Op } from 'sequelize';
import {
  contentForbidden,
  isFeatureReadable,
  loadFeatureReadScope,
  readableRequirementIds,
  type FeatureReadScope,
} from '../tasks/internal/featureContentAccess.js';
import { iso } from '../../utils/dateUtils.js';

function unwrapJson(
  record: Record<string, unknown> & { toJSON?: () => Record<string, unknown> },
): Record<string, unknown> {
  return typeof record.toJSON === 'function' ? record.toJSON() : record;
}

export function formatRequirement(
  r:
    | RequirementModel
    | (Pick<RequirementModel, 'id' | 'workspaceId' | 'code' | 'title' | 'status' | 'createdBy'> & {
        description?: string | null;
        url?: string | null;
        createdAt?: Date | string | null;
        updatedAt?: Date | string | null;
      }),
): Requirement {
  const json = unwrapJson(
    r as Record<string, unknown> & { toJSON?: () => Record<string, unknown> },
  );
  return {
    id: json.id as string,
    workspaceId: json.workspaceId as string,
    code: json.code as string,
    title: json.title as string,
    description: (json.description as string | null | undefined) || null,
    url: (json.url as string | null | undefined) || null,
    status: json.status as Requirement['status'],
    createdBy: json.createdBy as string,
    createdAt: iso(json.createdAt as Date | string | null | undefined),
    updatedAt: iso(json.updatedAt as Date | string | null | undefined),
  };
}

export function formatAcceptanceCriterion(
  criterion:
    | AcceptanceCriterionModel
    | (Pick<
        AcceptanceCriterionModel,
        'id' | 'workspaceId' | 'requirementId' | 'sequence' | 'text' | 'status' | 'createdBy'
      > & {
        createdAt?: Date | string | null;
        updatedAt?: Date | string | null;
      }),
): AcceptanceCriterion {
  const json = unwrapJson(
    criterion as Record<string, unknown> & { toJSON?: () => Record<string, unknown> },
  );
  return {
    id: json.id as string,
    workspaceId: json.workspaceId as string,
    requirementId: json.requirementId as string,
    sequence: json.sequence as number,
    code: `AC-${json.sequence}`,
    text: json.text as string,
    status: json.status as AcceptanceCriterion['status'],
    createdBy: json.createdBy as string,
    createdAt: iso(json.createdAt as Date | string | null | undefined),
    updatedAt: iso(json.updatedAt as Date | string | null | undefined),
  };
}

function formatLink(l: TaskRequirementModel): TaskRequirementLink {
  const json = l.toJSON() as TaskRequirementModel;
  const reqObj = l.requirement || json.requirement;
  return {
    id: json.id,
    workspaceId: json.workspaceId,
    taskId: json.taskId,
    requirementId: json.requirementId,
    linkedBy: json.linkedBy,
    createdAt: iso(json.createdAt),
    requirement: reqObj ? formatRequirement(reqObj) : undefined,
  };
}

function generateAutoRequirementCode(url?: string | null): string {
  let prefix = 'REF';
  if (url) {
    const lower = url.toLowerCase();
    if (lower.includes('figma.com')) {
      prefix = 'FIGMA';
    } else if (
      lower.includes('sheets.google.com') ||
      lower.includes('docs.google.com/spreadsheets') ||
      lower.includes('.xlsx') ||
      lower.includes('.csv')
    ) {
      prefix = 'SHEET';
    } else if (
      lower.includes('docs.google.com/document') ||
      lower.includes('notion.so') ||
      lower.includes('confluence')
    ) {
      prefix = 'DOC';
    } else if (
      lower.includes('jira') ||
      lower.includes('linear.app') ||
      lower.includes('github.com')
    ) {
      prefix = 'ISSUE';
    }
  }
  const randomSuffix = Math.floor(100 + Math.random() * 900);
  const timeSuffix = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${timeSuffix}${randomSuffix}`;
}

/** AUTH-013 / ADR-062: a Requirement follows the Features that use it. */
export async function assertRequirementReadable(
  workspaceId: string,
  requirementId: string,
  scope: FeatureReadScope,
): Promise<void> {
  const readable = await readableRequirementIds(workspaceId, [requirementId], scope);
  if (!readable.has(requirementId)) throw contentForbidden();
}

class RequirementService {
  async listWorkspaceRequirements(workspaceId: string, actorId: string): Promise<Requirement[]> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanReadRequirements(member.role);

    const requirements = await RequirementModel.findAll({
      where: { workspaceId },
      order: [['code', 'ASC']],
    });

    const readable = await readableRequirementIds(
      workspaceId,
      requirements.map((requirement) => requirement.id),
      await loadFeatureReadScope(workspaceId, actorId, member.role),
    );
    return requirements
      .filter((requirement) => readable.has(requirement.id))
      .map(formatRequirement);
  }

  async getRequirementDetail(
    workspaceId: string,
    requirementId: string,
    actorId: string,
  ): Promise<RequirementDetailResponse> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanReadRequirements(member.role);

    const requirement = await RequirementModel.findOne({
      where: { id: requirementId, workspaceId },
    });

    if (!requirement) {
      throw new Error('NOT_FOUND: Requirement not found in this workspace.');
    }
    const scope = await loadFeatureReadScope(workspaceId, actorId, member.role);
    await assertRequirementReadable(workspaceId, requirementId, scope);

    const links = await TaskRequirementModel.findAll({
      where: { workspaceId, requirementId },
      include: [{ model: TaskModel, as: 'task' }],
      order: [['createdAt', 'ASC']],
    });

    const acceptanceCriteria = await AcceptanceCriterionModel.findAll({
      where: { workspaceId, requirementId },
      order: [['sequence', 'ASC']],
    });

    // A shared Requirement lists only the Features this reader may open.
    const readableLinks = links.filter(
      ({ task }) =>
        scope === null || (task && isFeatureReadable(scope, task.parentTaskId || task.id)),
    );
    const linkedTasks = readableLinks.map((l) => {
      const task = l.task;
      return {
        taskId: l.taskId,
        title: task?.title || '',
        status: task?.status || 'todo',
        deliveryArea: task?.deliveryArea || null,
      };
    });

    return {
      requirement: formatRequirement(requirement),
      linkedTasks,
      acceptanceCriteria: acceptanceCriteria.map(formatAcceptanceCriterion),
    };
  }

  async listAcceptanceCriteria(
    workspaceId: string,
    requirementId: string,
    actorId: string,
  ): Promise<AcceptanceCriterion[]> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanReadRequirements(member.role);

    const requirement = await RequirementModel.findOne({
      where: { id: requirementId, workspaceId },
    });
    if (!requirement) {
      throw new Error('NOT_FOUND: Requirement not found in this workspace.');
    }

    await assertRequirementReadable(
      workspaceId,
      requirementId,
      await loadFeatureReadScope(workspaceId, actorId, member.role),
    );

    const acceptanceCriteria = await AcceptanceCriterionModel.findAll({
      where: { workspaceId, requirementId },
      order: [['sequence', 'ASC']],
    });
    return acceptanceCriteria.map(formatAcceptanceCriterion);
  }

  async createAcceptanceCriterion(
    workspaceId: string,
    requirementId: string,
    actorId: string,
    input: Omit<CreateAcceptanceCriterionInput, 'workspaceId' | 'requirementId'>,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<AcceptanceCriterion> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanUpdateRequirement(member.role);

    return sequelize.transaction(async (transaction) => {
      const requirement = await RequirementModel.findOne({
        where: { id: requirementId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!requirement) {
        throw new Error('NOT_FOUND: Requirement not found in this workspace.');
      }

      const currentMaximum = await AcceptanceCriterionModel.max('sequence', {
        where: { workspaceId, requirementId },
        transaction,
      });
      const sequence = input.sequence ?? Number(currentMaximum || 0) + 1;
      const existingSequence = await AcceptanceCriterionModel.findOne({
        where: { workspaceId, requirementId, sequence },
        transaction,
      });
      if (existingSequence) {
        throw new Error(`BAD_REQUEST: AC-${sequence} already exists for this Requirement.`);
      }

      const criterion = await AcceptanceCriterionModel.create(
        {
          workspaceId,
          requirementId,
          sequence,
          text: input.text.trim(),
          status: 'active',
          createdBy: actorId,
        },
        { transaction },
      );

      const taskLinks = await TaskRequirementModel.findAll({
        where: { workspaceId, requirementId },
        transaction,
      });
      if (taskLinks.length > 0) {
        await TaskActivityModel.bulkCreate(
          taskLinks.map((link) => ({
            workspaceId,
            taskId: link.taskId,
            actorId,
            action: 'acceptance_criterion_created',
            metadataJson: {
              requirementId,
              acceptanceCriterionId: criterion.id,
              sequence,
              code: `AC-${sequence}`,
              ...(options?.auditMetadata ?? {}),
            },
          })),
          { transaction },
        );
      }

      await triggerAutoBaselineForRequirement(workspaceId, requirementId, actorId, { transaction });

      return formatAcceptanceCriterion(criterion);
    });
  }

  async updateAcceptanceCriterion(
    workspaceId: string,
    requirementId: string,
    criterionId: string,
    actorId: string,
    input: UpdateAcceptanceCriterionInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<AcceptanceCriterion> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanUpdateRequirement(member.role);

    return sequelize.transaction(async (transaction) => {
      const criterion = await AcceptanceCriterionModel.findOne({
        where: {
          id: criterionId,
          workspaceId,
          requirementId,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!criterion) {
        throw new Error('NOT_FOUND: Acceptance Criterion not found for this Requirement.');
      }

      if (input.sequence !== undefined && input.sequence !== criterion.sequence) {
        const existingSequence = await AcceptanceCriterionModel.findOne({
          where: { workspaceId, requirementId, sequence: input.sequence },
          transaction,
        });
        if (existingSequence) {
          throw new Error(`BAD_REQUEST: AC-${input.sequence} already exists for this Requirement.`);
        }
        criterion.sequence = input.sequence;
      }
      if (input.text !== undefined) criterion.text = input.text.trim();
      if (input.status !== undefined) criterion.status = input.status;
      await criterion.save({ transaction });

      const taskLinks = await TaskRequirementModel.findAll({
        where: { workspaceId, requirementId },
        transaction,
      });
      if (taskLinks.length > 0) {
        await TaskActivityModel.bulkCreate(
          taskLinks.map((link) => ({
            workspaceId,
            taskId: link.taskId,
            actorId,
            action: 'acceptance_criterion_updated',
            metadataJson: {
              requirementId,
              acceptanceCriterionId: criterion.id,
              sequence: criterion.sequence,
              code: `AC-${criterion.sequence}`,
              status: criterion.status,
              ...(options?.auditMetadata ?? {}),
            },
          })),
          { transaction },
        );
      }

      await triggerAutoBaselineForRequirement(workspaceId, requirementId, actorId, { transaction });

      return formatAcceptanceCriterion(criterion);
    });
  }

  async createRequirement(
    workspaceId: string,
    actorId: string,
    input: Omit<CreateRequirementInput, 'workspaceId'>,
  ): Promise<Requirement> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanCreateRequirement(member.role);

    let finalCode = input.code?.trim().toUpperCase();
    if (!finalCode) {
      // Auto-generate code if omitted
      let attempts = 0;
      while (attempts < 5) {
        const candidate = generateAutoRequirementCode(input.url);
        const existing = await RequirementModel.findOne({
          where: { workspaceId, code: candidate },
        });
        if (!existing) {
          finalCode = candidate;
          break;
        }
        attempts++;
      }
      if (!finalCode) {
        finalCode = `REF-${Date.now().toString(36).toUpperCase()}`;
      }
    } else {
      const existingCode = await RequirementModel.findOne({
        where: { workspaceId, code: finalCode },
      });
      if (existingCode) {
        throw new Error(
          `BAD_REQUEST: A requirement with code "${finalCode}" already exists in this workspace.`,
        );
      }
    }

    const requirement = await RequirementModel.create({
      workspaceId,
      code: finalCode,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      url: input.url?.trim() || null,
      status: 'active',
      createdBy: actorId,
    });

    return formatRequirement(requirement);
  }

  async updateRequirement(
    workspaceId: string,
    requirementId: string,
    actorId: string,
    input: UpdateRequirementInput,
  ): Promise<Requirement> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanUpdateRequirement(member.role);

    const requirement = await RequirementModel.findOne({
      where: { id: requirementId, workspaceId },
    });

    if (!requirement) {
      throw new Error('NOT_FOUND: Requirement not found in this workspace.');
    }

    if (input.code !== undefined) {
      const normalizedCode = input.code.trim().toUpperCase();
      if (normalizedCode !== requirement.code) {
        const existingCode = await RequirementModel.findOne({
          where: { workspaceId, code: normalizedCode },
        });
        if (existingCode && existingCode.id !== requirement.id) {
          throw new Error(
            `BAD_REQUEST: A requirement with code "${normalizedCode}" already exists in this workspace.`,
          );
        }
        requirement.code = normalizedCode;
      }
    }

    if (input.title !== undefined) {
      requirement.title = input.title.trim();
    }

    if (input.description !== undefined) {
      requirement.description = input.description ? input.description.trim() : null;
    }

    if (input.url !== undefined) {
      requirement.url = input.url ? input.url.trim() : null;
    }

    if (input.status !== undefined) {
      requirement.status = input.status;
    }

    await requirement.save();
    if (requirement.status === 'active') {
      await triggerAutoBaselineForRequirement(workspaceId, requirement.id, actorId);
    }
    return formatRequirement(requirement);
  }

  async listTaskRequirementLinks(
    workspaceId: string,
    taskId: string,
    actorId: string,
  ): Promise<TaskRequirementLink[]> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanReadRequirements(member.role);

    const task = await TaskModel.findOne({
      where: { id: taskId, workspaceId },
    });
    if (!task) {
      throw new Error('NOT_FOUND: Task not found in this workspace.');
    }

    const links = await TaskRequirementModel.findAll({
      where: { workspaceId, taskId },
      include: [{ model: RequirementModel, as: 'requirement' }],
      order: [['createdAt', 'ASC']],
    });

    return links.map(formatLink);
  }

  /**
   * Lists task-linked Requirements together with their Acceptance Criteria in one batched read
   * (used by MCP P7 `get_requirements_with_ac` after `assertTaskAccessForActor`).
   */
  async listTaskRequirementsWithCriteria(
    workspaceId: string,
    taskId: string,
    actorId: string,
  ): Promise<McpTaskRequirementWithAc[]> {
    const links = await this.listTaskRequirementLinks(workspaceId, taskId, actorId);
    const requirementIds = [...new Set(links.map((link) => link.requirementId))];
    if (requirementIds.length === 0) return [];

    const criteria = await AcceptanceCriterionModel.findAll({
      where: { workspaceId, requirementId: { [Op.in]: requirementIds } },
      order: [['sequence', 'ASC']],
    });
    const criteriaByReq = new Map<string, AcceptanceCriterion[]>();
    for (const row of criteria) {
      const formatted = formatAcceptanceCriterion(row);
      const list = criteriaByReq.get(formatted.requirementId) ?? [];
      list.push(formatted);
      criteriaByReq.set(formatted.requirementId, list);
    }

    return links.map((link) => ({
      linkId: link.id,
      requirementId: link.requirementId,
      linkedBy: link.linkedBy,
      linkedAt: link.createdAt,
      requirement: link.requirement ?? null,
      acceptanceCriteria: criteriaByReq.get(link.requirementId) ?? [],
    }));
  }

  async linkRequirementToTask(
    workspaceId: string,
    taskId: string,
    actorId: string,
    requirementId: string,
  ): Promise<TaskRequirementLink> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanLinkRequirement(member.role);

    const task = await TaskModel.findOne({
      where: { id: taskId, workspaceId },
    });
    if (!task) {
      throw new Error('NOT_FOUND: Task not found in this workspace.');
    }

    const requirement = await RequirementModel.findOne({
      where: { id: requirementId, workspaceId },
    });

    if (!requirement) {
      throw new Error('BAD_REQUEST: Requirement not found or belongs to a different workspace.');
    }

    const existingLink = await TaskRequirementModel.findOne({
      where: { taskId, requirementId },
    });
    if (existingLink) {
      throw new Error('BAD_REQUEST: Requirement is already linked to this task.');
    }

    return await sequelize.transaction(async (transaction) => {
      const link = await TaskRequirementModel.create(
        {
          workspaceId,
          taskId,
          requirementId,
          linkedBy: actorId,
        },
        { transaction },
      );

      // Record Activity audit log in transaction
      await TaskActivityModel.create(
        {
          workspaceId,
          taskId,
          actorId,
          action: 'requirement_linked',
          metadataJson: {
            requirementId: requirement.id,
            code: requirement.code,
            title: requirement.title,
            url: requirement.url || null,
          },
        },
        { transaction },
      );

      const loaded = await TaskRequirementModel.findByPk(link.id, {
        include: [{ model: RequirementModel, as: 'requirement' }],
        transaction,
      });

      await triggerAutoBaselineForRequirement(workspaceId, requirementId, actorId, { transaction });

      return formatLink(loaded!);
    });
  }

  async unlinkRequirementFromTask(
    workspaceId: string,
    taskId: string,
    actorId: string,
    requirementId: string,
  ): Promise<{ success: boolean }> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanLinkRequirement(member.role);

    const task = await TaskModel.findOne({
      where: { id: taskId, workspaceId },
    });
    if (!task) {
      throw new Error('NOT_FOUND: Task not found in this workspace.');
    }

    const link = await TaskRequirementModel.findOne({
      where: { taskId, requirementId, workspaceId },
      include: [{ model: RequirementModel, as: 'requirement' }],
    });

    if (!link) {
      throw new Error('NOT_FOUND: Requirement link not found.');
    }

    await sequelize.transaction(async (transaction) => {
      await link.destroy({ transaction });

      // Record Activity audit log in transaction
      await TaskActivityModel.create(
        {
          workspaceId,
          taskId,
          actorId,
          action: 'requirement_unlinked',
          metadataJson: {
            requirementId,
            code: link.requirement?.code || '',
            title: link.requirement?.title || '',
            url: link.requirement?.url || null,
          },
        },
        { transaction },
      );
    });

    return { success: true };
  }

  async bulkCorrectTaskRequirements(
    workspaceId: string,
    taskId: string,
    actorId: string,
    input: BulkCorrectTaskRequirementsInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<BulkCorrectTaskRequirementsResponse> {
    const member = await requireActiveMember(workspaceId, actorId);
    assertCanLinkRequirement(member.role);

    return sequelize.transaction(async (transaction) => {
      const task = await TaskModel.findOne({
        where: { id: taskId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!task) {
        throw new Error('NOT_FOUND: Task not found in this workspace.');
      }

      const links = await TaskRequirementModel.findAll({
        where: {
          taskId,
          requirementId: { [Op.in]: input.requirementIds },
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (links.length !== input.requirementIds.length) {
        throw new Error(
          'BAD_REQUEST: Every selected Requirement must still be linked to this task before a bulk correction can run.',
        );
      }

      const requirements = await RequirementModel.findAll({
        where: { id: { [Op.in]: input.requirementIds }, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (requirements.length !== input.requirementIds.length) {
        throw new Error('BAD_REQUEST: Every selected Requirement must belong to this workspace.');
      }

      const requirementById = new Map(
        requirements.map((requirement) => [requirement.id, requirement]),
      );
      const requirementSummaries = input.requirementIds.map((requirementId) => {
        const requirement = requirementById.get(requirementId)!;
        return {
          id: requirement.id,
          code: requirement.code,
          title: requirement.title,
        };
      });

      if (input.action === 'unlink') {
        await TaskRequirementModel.destroy({
          where: { id: { [Op.in]: links.map((link) => link.id) } },
          transaction,
        });
      } else if (input.action === 'deprecate') {
        await RequirementModel.update(
          { status: 'deprecated' },
          {
            where: { id: { [Op.in]: input.requirementIds }, workspaceId },
            transaction,
          },
        );
      } else {
        if (input.confirmation !== 'DELETE') {
          throw new Error('BAD_REQUEST: Type DELETE to confirm permanent Requirement deletion.');
        }

        const allTaskLinks = await TaskRequirementModel.count({
          where: {
            workspaceId,
            requirementId: { [Op.in]: input.requirementIds },
          },
          transaction,
        });
        if (allTaskLinks !== input.requirementIds.length) {
          throw new Error(
            'CONFLICT: Permanent deletion is allowed only when every selected Requirement is linked exclusively to this task. Unlink other Task or Subtask mappings, or mark the Requirement as deprecated.',
          );
        }

        const legacyTestCases = await RequirementTestCaseModel.count({
          where: { workspaceId, requirementId: { [Op.in]: input.requirementIds } },
          transaction,
        });
        const canonicalTestCases = await TestCaseRequirementModel.count({
          where: { workspaceId, requirementId: { [Op.in]: input.requirementIds } },
          transaction,
        });
        const bugs = await BugModel.count({
          where: { workspaceId, requirementId: { [Op.in]: input.requirementIds } },
          transaction,
        });
        const readinessBaselines = await FeatureReadinessBaselineRequirementModel.count({
          where: { workspaceId, requirementId: { [Op.in]: input.requirementIds } },
          transaction,
        });
        const requirementFindings = await RequirementFindingModel.count({
          where: { workspaceId, requirementId: { [Op.in]: input.requirementIds } },
          transaction,
        });

        const criteria = await AcceptanceCriterionModel.findAll({
          where: { workspaceId, requirementId: { [Op.in]: input.requirementIds } },
          attributes: ['id'],
          transaction,
        });
        const coveringTestCaseVersions = await TestCaseVersionAcceptanceCriterionModel.count({
          where: {
            workspaceId,
            acceptanceCriterionId: { [Op.in]: criteria.map((criterion) => criterion.id) },
          },
          distinct: true,
          col: 'testCaseVersionId',
          transaction,
        });

        if (
          coveringTestCaseVersions > 0 ||
          legacyTestCases > 0 ||
          canonicalTestCases > 0 ||
          bugs > 0 ||
          readinessBaselines > 0 ||
          requirementFindings > 0
        ) {
          throw new Error(
            `CONFLICT: Permanent deletion cannot remove Requirements used by delivery history (${legacyTestCases} legacy Test Case reference(s), ${canonicalTestCases} Test Case mapping(s), ${coveringTestCaseVersions} Test Case version(s) covering its Acceptance Criteria, ${bugs} Bug reference(s), ${readinessBaselines} readiness baseline reference(s), ${requirementFindings} Requirement finding(s)). Mark them as deprecated instead.`,
          );
        }

        await TaskRequirementModel.destroy({
          where: { id: { [Op.in]: links.map((link) => link.id) } },
          transaction,
        });
        await AcceptanceCriterionModel.destroy({
          where: { workspaceId, requirementId: { [Op.in]: input.requirementIds } },
          transaction,
        });
        await RequirementModel.destroy({
          where: { workspaceId, id: { [Op.in]: input.requirementIds } },
          transaction,
        });
      }

      await TaskActivityModel.create(
        {
          workspaceId,
          taskId,
          actorId,
          action:
            input.action === 'unlink'
              ? 'requirements_bulk_unlinked'
              : input.action === 'deprecate'
                ? 'requirements_bulk_deprecated'
                : 'requirements_bulk_deleted',
          metadataJson: {
            affectedCount: input.requirementIds.length,
            requirements: requirementSummaries,
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );

      return {
        action: input.action,
        affectedCount: input.requirementIds.length,
      };
    });
  }
}

export const requirementService = new RequirementService();
