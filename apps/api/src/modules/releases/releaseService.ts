import { Op, UniqueConstraintError, type Transaction } from 'sequelize';
import {
  computeReleaseGateOk,
  ESCAPE_CAUSES_REQUIRING_TEST_CASE,
  type AddReleaseFeatureInput,
  type CreateReleaseInput,
  type ListReleasesQuery,
  type ListReleasesResponse,
  type RecordReleaseQaDecisionInput,
  type RecordReleaseReleasedInput,
  type ReleaseDetail,
  type ReleaseDetailResponse,
  type ReleaseFeatureItem,
  type ReleaseProductionBug,
  type ReleaseSummary,
  type UpdateReleaseInput,
  type WorkspaceRole,
} from '@qlick/contracts';
import {
  BugModel,
  ReleaseDecisionCancellationModel,
  ReleaseDecisionModel,
  ReleaseFeatureModel,
  ReleaseModel,
  TaskModel,
  UserModel,
  WorkspaceMemberModel,
} from '../../db/models/index.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { sequelize } from '../../db/sequelize.js';
import { ADMIN_ROLES } from '../../policies/shared.js';
import { iso } from '../../utils/dateUtils.js';
import { readableFeatureIdsForActor } from '../tasks/internal/taskAccess.js';

const RELEASE_MANAGER_ROLES: readonly WorkspaceRole[] = ['owner', 'admin', 'qa'];
const RELEASE_PO_APPROVAL_ROLES: readonly WorkspaceRole[] = ['owner', 'admin', 'po'];
const MAX_PRODUCTION_BUG_WINDOW_DAYS = 30;
const MS_PER_DAY = 86_400_000;

function assertNonSupport(role: WorkspaceRole): void {
  if (role === 'support') {
    throw new Error('FORBIDDEN: Support role cannot access product Releases.');
  }
}

function assertReleaseManager(role: WorkspaceRole): void {
  if (!RELEASE_MANAGER_ROLES.includes(role)) {
    throw new Error('FORBIDDEN: Only Owner, Admin, or QA can manage product Releases.');
  }
}

function isUniqueError(error: unknown): boolean {
  return error instanceof UniqueConstraintError;
}

function bugNeedsFollowUp(bug: BugModel): boolean {
  if (bug.status === 'rejected') return false;
  if (!bug.escapeCause) return true;
  if (ESCAPE_CAUSES_REQUIRING_TEST_CASE.includes(bug.escapeCause) && !bug.followUpTestCaseId) {
    return true;
  }
  return false;
}

function extractReadinessPassed(decision: ReleaseDecisionModel): boolean | null {
  const snapshot = decision.readinessSnapshot as unknown as Record<string, unknown> | null;
  if (!snapshot || typeof snapshot !== 'object') return null;
  if (typeof snapshot.overallPassed === 'boolean') return snapshot.overallPassed;
  if (Array.isArray(snapshot.gates)) {
    const gates = snapshot.gates as Array<{ status?: string; required?: boolean }>;
    if (gates.length === 0) return null;
    return gates.every((gate) => gate.status === 'passed' || gate.status === 'waived');
  }
  return null;
}

async function assertQaCoordinator(
  workspaceId: string,
  userId: string,
  transaction?: Transaction,
): Promise<void> {
  const member = await WorkspaceMemberModel.findOne({
    where: { workspaceId, userId },
    attributes: ['role', 'expiresAt'],
    transaction,
  });
  if (!member || member.role !== 'qa') {
    throw new Error('BAD_REQUEST: Koordinator QA harus merupakan anggota QA aktif di Workspace ini.');
  }
  if (member.expiresAt && member.expiresAt.getTime() <= Date.now()) {
    throw new Error('BAD_REQUEST: Keanggotaan koordinator QA sudah kedaluwarsa.');
  }
}

async function loadUsersById(userIds: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const users = await UserModel.findAll({
    where: { id: unique },
    attributes: ['id', 'name', 'email'],
    paranoid: false,
  });
  return new Map(users.map((user) => [user.id, user.name || user.email || 'Anggota']));
}

async function findApprovedDecisionMap(
  workspaceId: string,
  featureTaskIds: string[],
  transaction?: Transaction,
): Promise<Map<string, ReleaseDecisionModel>> {
  const result = new Map<string, ReleaseDecisionModel>();
  if (featureTaskIds.length === 0) return result;
  const decisions = await ReleaseDecisionModel.findAll({
    where: {
      workspaceId,
      featureTaskId: featureTaskIds,
      decision: 'approved',
    },
    order: [['decidedAt', 'DESC']],
    transaction,
  });
  if (decisions.length === 0) return result;
  const cancellations = await ReleaseDecisionCancellationModel.findAll({
    where: {
      workspaceId,
      releaseDecisionId: decisions.map((decision) => decision.id),
    },
    attributes: ['releaseDecisionId'],
    transaction,
  });
  const cancelledIds = new Set(cancellations.map((row) => row.releaseDecisionId));
  for (const decision of decisions) {
    if (cancelledIds.has(decision.id)) continue;
    if (!result.has(decision.featureTaskId)) {
      result.set(decision.featureTaskId, decision);
    }
  }
  return result;
}

/**
 * Resolves `bugs.product_release_id` for a newly created Bug (`AC-6.6`, `D-P3-2`):
 * - Non-`production` source: rejects explicit `productReleaseId` (`400`), otherwise `null`.
 * - Explicit `productReleaseId`: verifies it belongs to the same Workspace and is `released`.
 * - Otherwise auto-fills if the Feature belongs to exactly 1 `released` Release, returns `null`
 *   if 0, and rejects (`400`) if more than 1 so the reporter selects one explicitly.
 */
export async function resolveProductionBugProductReleaseId(
  workspaceId: string,
  featureTaskId: string,
  source: string,
  explicitProductReleaseId: string | null | undefined,
  transaction: Transaction,
): Promise<string | null> {
  if (source !== 'production') {
    if (explicitProductReleaseId) {
      throw new Error(
        'BAD_REQUEST: productReleaseId hanya berlaku untuk Bug dengan sumber production.',
      );
    }
    return null;
  }

  if (explicitProductReleaseId) {
    const release = await ReleaseModel.findOne({
      where: { id: explicitProductReleaseId, workspaceId },
      attributes: ['id', 'status'],
      transaction,
    });
    if (!release) {
      throw new Error('BAD_REQUEST: Rilis produk tidak ditemukan di Workspace ini.');
    }
    if (release.status !== 'released') {
      throw new Error(
        'BAD_REQUEST: Bug produksi hanya dapat ditautkan ke Rilis yang sudah berstatus rilis.',
      );
    }
    return release.id;
  }

  const memberships = await ReleaseFeatureModel.findAll({
    where: { workspaceId, featureTaskId },
    attributes: ['releaseId'],
    transaction,
  });
  if (memberships.length === 0) return null;

  const released = await ReleaseModel.findAll({
    where: {
      workspaceId,
      id: memberships.map((item) => item.releaseId),
      status: 'released',
    },
    attributes: ['id'],
    transaction,
  });

  if (released.length === 0) return null;
  if (released.length === 1) return released[0].id;
  throw new Error(
    'BAD_REQUEST: Feature ini tergabung di lebih dari satu Rilis yang sudah rilis. Pilih productReleaseId.',
  );
}

function buildSummary(
  release: ReleaseModel,
  userNames: Map<string, string>,
  featureCount: number,
  productionBugCount: number,
  pendingFollowUpCount: number,
): ReleaseSummary {
  return {
    id: release.id,
    workspaceId: release.workspaceId,
    version: release.version,
    environment: release.environment,
    plannedReleaseDate: release.plannedReleaseDate,
    releasedAt: release.releasedAt ? iso(release.releasedAt) : null,
    qaCoordinator: {
      id: release.qaCoordinatorId,
      name: userNames.get(release.qaCoordinatorId) || 'Koordinator QA',
    },
    qaDecision: release.qaDecision || null,
    qaDecisionNote: release.qaDecisionNote || null,
    qaDecidedAt: release.qaDecidedAt ? iso(release.qaDecidedAt) : null,
    poApprovedBy: release.poApprovedBy
      ? {
          id: release.poApprovedBy,
          name: userNames.get(release.poApprovedBy) || 'PO',
        }
      : null,
    poApprovedAt: release.poApprovedAt ? iso(release.poApprovedAt) : null,
    status: release.status,
    createdBy: release.createdBy,
    gateOk: computeReleaseGateOk({
      releasedAt: release.releasedAt,
      qaDecision: release.qaDecision,
      qaDecidedAt: release.qaDecidedAt,
    }),
    featureCount,
    productionBugCount,
    pendingFollowUpCount,
    createdAt: iso(release.createdAt),
    updatedAt: iso(release.updatedAt),
  };
}

class ReleaseService {
  async listReleases(
    workspaceId: string,
    actorId: string,
    query: ListReleasesQuery = {},
  ): Promise<ListReleasesResponse> {
    const membership = await requireActiveMember(workspaceId, actorId);
    assertNonSupport(membership.role);

    const where: Record<string, unknown> = { workspaceId };
    if (query.status) where.status = query.status;
    if (query.environment) where.environment = query.environment;

    const releases = await ReleaseModel.findAll({
      where,
      order: [
        ['plannedReleaseDate', 'DESC'],
        ['createdAt', 'DESC'],
      ],
    });
    if (releases.length === 0) return { releases: [] };

    const releaseIds = releases.map((release) => release.id);
    const userNames = await loadUsersById(
      releases.flatMap((release) => [
        release.qaCoordinatorId,
        ...(release.poApprovedBy ? [release.poApprovedBy] : []),
      ]),
    );

    const [featureLinks, prodBugs, readableIds] = await Promise.all([
      ReleaseFeatureModel.findAll({
        where: { workspaceId, releaseId: releaseIds },
        attributes: ['releaseId'],
      }),
      BugModel.findAll({
        where: { workspaceId, productReleaseId: releaseIds, source: 'production' },
        attributes: [
          'productReleaseId',
          'featureTaskId',
          'status',
          'escapeCause',
          'followUpTestCaseId',
        ],
      }),
      membership.role === 'dev' || membership.role === 'qa'
        ? readableFeatureIdsForActor(workspaceId, actorId)
        : Promise.resolve<string[] | null>(null),
    ]);

    const readableSet = readableIds ? new Set(readableIds) : null;
    const featureCounts = new Map<string, number>();
    for (const link of featureLinks) {
      featureCounts.set(link.releaseId, (featureCounts.get(link.releaseId) || 0) + 1);
    }

    const bugCounts = new Map<string, number>();
    const pendingCounts = new Map<string, number>();
    for (const bug of prodBugs) {
      if (!bug.productReleaseId) continue;
      if (readableSet && !readableSet.has(bug.featureTaskId)) continue;
      bugCounts.set(bug.productReleaseId, (bugCounts.get(bug.productReleaseId) || 0) + 1);
      if (bugNeedsFollowUp(bug)) {
        pendingCounts.set(bug.productReleaseId, (pendingCounts.get(bug.productReleaseId) || 0) + 1);
      }
    }

    return {
      releases: releases.map((release) =>
        buildSummary(
          release,
          userNames,
          featureCounts.get(release.id) || 0,
          bugCounts.get(release.id) || 0,
          pendingCounts.get(release.id) || 0,
        ),
      ),
    };
  }

  async getRelease(
    workspaceId: string,
    actorId: string,
    releaseId: string,
  ): Promise<ReleaseDetailResponse> {
    const membership = await requireActiveMember(workspaceId, actorId);
    assertNonSupport(membership.role);

    const release = await ReleaseModel.findOne({ where: { id: releaseId, workspaceId } });
    if (!release) {
      throw new Error('NOT_FOUND: Rilis tidak ditemukan di Workspace ini.');
    }

    const [userNames, links, allProdBugs, readableIds] = await Promise.all([
      loadUsersById([
        release.qaCoordinatorId,
        ...(release.poApprovedBy ? [release.poApprovedBy] : []),
      ]),
      ReleaseFeatureModel.findAll({
        where: { workspaceId, releaseId },
        order: [['createdAt', 'ASC']],
      }),
      BugModel.findAll({
        where: { workspaceId, productReleaseId: releaseId, source: 'production' },
        order: [['createdAt', 'DESC']],
      }),
      membership.role === 'dev' || membership.role === 'qa'
        ? readableFeatureIdsForActor(workspaceId, actorId)
        : Promise.resolve<string[] | null>(null),
    ]);

    const readableSet = readableIds ? new Set(readableIds) : null;
    const featureIds = links.map((link) => link.featureTaskId);
    const [features, decisions] = await Promise.all([
      featureIds.length > 0
        ? TaskModel.findAll({
            where: { workspaceId, id: featureIds },
            attributes: ['id', 'title', 'status'],
          })
        : Promise.resolve<TaskModel[]>([]),
      findApprovedDecisionMap(workspaceId, featureIds),
    ]);
    const featureMap = new Map(features.map((feature) => [feature.id, feature]));

    const visibleProdBugs = allProdBugs.filter(
      (bug) => !readableSet || readableSet.has(bug.featureTaskId),
    );
    const bugFeatureIdsToLookup = [
      ...new Set(visibleProdBugs.map((bug) => bug.featureTaskId).filter((id) => !featureMap.has(id))),
    ];
    if (bugFeatureIdsToLookup.length > 0) {
      const extraFeatures = await TaskModel.findAll({
        where: { workspaceId, id: bugFeatureIdsToLookup },
        attributes: ['id', 'title', 'status'],
      });
      for (const extra of extraFeatures) {
        featureMap.set(extra.id, extra);
      }
    }

    const bugCountByFeature = new Map<string, number>();
    const productionBugs: ReleaseProductionBug[] = [];
    for (const bug of visibleProdBugs) {
      bugCountByFeature.set(bug.featureTaskId, (bugCountByFeature.get(bug.featureTaskId) || 0) + 1);
      const daysSinceRelease = release.releasedAt
        ? Math.floor((bug.createdAt.getTime() - release.releasedAt.getTime()) / MS_PER_DAY)
        : null;
      if (daysSinceRelease !== null && daysSinceRelease > MAX_PRODUCTION_BUG_WINDOW_DAYS) {
        continue;
      }
      productionBugs.push({
        id: bug.id,
        featureTaskId: bug.featureTaskId,
        featureTitle: featureMap.get(bug.featureTaskId)?.title || 'Feature',
        title: bug.title,
        severity: bug.severity,
        scope: bug.scope || null,
        status: bug.status,
        escapeCause: bug.escapeCause || null,
        followUpTestCaseId: bug.followUpTestCaseId || null,
        affectedUserCount: bug.affectedUserCount ?? null,
        needsFollowUp: bugNeedsFollowUp(bug),
        createdAt: iso(bug.createdAt),
        daysSinceRelease,
      });
    }

    const featureItems: ReleaseFeatureItem[] = links.map((link) => {
      const task = featureMap.get(link.featureTaskId);
      const decision = decisions.get(link.featureTaskId);
      return {
        featureTaskId: link.featureTaskId,
        title: task?.title || 'Feature',
        status: task?.status || 'todo',
        approvedDecisionAt: decision ? iso(decision.decidedAt) : null,
        readinessPassed: decision ? extractReadinessPassed(decision) : null,
        productionBugCount: bugCountByFeature.get(link.featureTaskId) || 0,
        addedAt: iso(link.createdAt),
      };
    });

    const pendingFollowUpCount = productionBugs.filter((bug) => bug.needsFollowUp).length;
    const fixedNotVerifiedCount = productionBugs.filter((bug) => bug.status === 'resolved').length;

    const detail: ReleaseDetail = {
      ...buildSummary(
        release,
        userNames,
        featureItems.length,
        productionBugs.length,
        pendingFollowUpCount,
      ),
      features: featureItems,
      productionBugs,
      controls: {
        pendingFollowUpCount,
        fixedNotVerifiedCount,
      },
    };
    return { release: detail };
  }

  async createRelease(
    workspaceId: string,
    actorId: string,
    input: CreateReleaseInput,
  ): Promise<ReleaseDetailResponse> {
    const releaseId = await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      assertReleaseManager(membership.role);
      await assertQaCoordinator(workspaceId, input.qaCoordinatorId, transaction);

      try {
        const created = await ReleaseModel.create(
          {
            workspaceId,
            version: input.version.trim(),
            environment: input.environment,
            plannedReleaseDate: input.plannedReleaseDate,
            qaCoordinatorId: input.qaCoordinatorId,
            status: 'draft',
            createdBy: actorId,
          },
          { transaction },
        );
        return created.id;
      } catch (error) {
        if (isUniqueError(error)) {
          throw new Error('CONFLICT: Versi Rilis sudah dipakai di Workspace ini.', { cause: error });
        }
        throw error;
      }
    });

    return this.getRelease(workspaceId, actorId, releaseId);
  }

  async updateRelease(
    workspaceId: string,
    actorId: string,
    releaseId: string,
    input: UpdateReleaseInput,
  ): Promise<ReleaseDetailResponse> {
    await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      assertReleaseManager(membership.role);

      const release = await ReleaseModel.findOne({
        where: { id: releaseId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!release) {
        throw new Error('NOT_FOUND: Rilis tidak ditemukan di Workspace ini.');
      }

      if (input.status === 'cancelled') {
        if (release.status === 'released' || release.status === 'cancelled') {
          throw new Error('CONFLICT: Rilis yang sudah rilis atau dibatalkan tidak dapat dibatalkan.');
        }
        await release.update({ status: 'cancelled' }, { transaction });
        return;
      }

      if (release.status !== 'draft') {
        throw new Error('CONFLICT: Hanya Rilis berstatus draft yang dapat diubah.');
      }

      if (input.qaCoordinatorId) {
        await assertQaCoordinator(workspaceId, input.qaCoordinatorId, transaction);
      }

      try {
        await release.update(
          {
            ...(input.version !== undefined ? { version: input.version.trim() } : {}),
            ...(input.environment !== undefined ? { environment: input.environment } : {}),
            ...(input.plannedReleaseDate !== undefined
              ? { plannedReleaseDate: input.plannedReleaseDate }
              : {}),
            ...(input.qaCoordinatorId !== undefined
              ? { qaCoordinatorId: input.qaCoordinatorId }
              : {}),
          },
          { transaction },
        );
      } catch (error) {
        if (isUniqueError(error)) {
          throw new Error('CONFLICT: Versi Rilis sudah dipakai di Workspace ini.', { cause: error });
        }
        throw error;
      }
    });

    return this.getRelease(workspaceId, actorId, releaseId);
  }

  async addFeature(
    workspaceId: string,
    actorId: string,
    releaseId: string,
    input: AddReleaseFeatureInput,
  ): Promise<ReleaseDetailResponse> {
    await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      assertReleaseManager(membership.role);

      const release = await ReleaseModel.findOne({
        where: { id: releaseId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!release) {
        throw new Error('NOT_FOUND: Rilis tidak ditemukan di Workspace ini.');
      }
      if (release.status !== 'draft') {
        throw new Error('CONFLICT: Fitur hanya dapat ditambahkan saat Rilis berstatus draft.');
      }

      const feature = await TaskModel.findOne({
        where: { id: input.featureTaskId, workspaceId },
        attributes: ['id', 'parentTaskId'],
        transaction,
      });
      if (!feature || feature.parentTaskId) {
        throw new Error('BAD_REQUEST: Hanya root Feature di Workspace ini yang dapat ditambahkan.');
      }

      const approvedDecisions = await findApprovedDecisionMap(
        workspaceId,
        [input.featureTaskId],
        transaction,
      );
      if (!approvedDecisions.has(input.featureTaskId)) {
        throw new Error(
          'BAD_REQUEST: Feature harus memiliki keputusan rilis yang disetujui dan tidak dibatalkan.',
        );
      }

      try {
        await ReleaseFeatureModel.create(
          {
            workspaceId,
            releaseId,
            featureTaskId: input.featureTaskId,
            addedBy: actorId,
          },
          { transaction },
        );
      } catch (error) {
        if (isUniqueError(error)) {
          throw new Error('CONFLICT: Feature sudah terdaftar di Rilis ini.', { cause: error });
        }
        throw error;
      }
    });

    return this.getRelease(workspaceId, actorId, releaseId);
  }

  async removeFeature(
    workspaceId: string,
    actorId: string,
    releaseId: string,
    featureTaskId: string,
  ): Promise<ReleaseDetailResponse> {
    await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      assertReleaseManager(membership.role);

      const release = await ReleaseModel.findOne({
        where: { id: releaseId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!release) {
        throw new Error('NOT_FOUND: Rilis tidak ditemukan di Workspace ini.');
      }
      if (release.status !== 'draft') {
        throw new Error('CONFLICT: Fitur hanya dapat dilepas saat Rilis berstatus draft.');
      }

      const deleted = await ReleaseFeatureModel.destroy({
        where: { workspaceId, releaseId, featureTaskId },
        transaction,
      });
      if (deleted === 0) {
        throw new Error('NOT_FOUND: Feature tidak terdaftar di Rilis ini.');
      }
    });

    return this.getRelease(workspaceId, actorId, releaseId);
  }

  async recordQaDecision(
    workspaceId: string,
    actorId: string,
    releaseId: string,
    input: RecordReleaseQaDecisionInput,
  ): Promise<ReleaseDetailResponse> {
    await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      const release = await ReleaseModel.findOne({
        where: { id: releaseId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!release) {
        throw new Error('NOT_FOUND: Rilis tidak ditemukan di Workspace ini.');
      }
      if (membership.role !== 'qa' || release.qaCoordinatorId !== actorId) {
        throw new Error('FORBIDDEN: Hanya koordinator QA Rilis yang dapat mencatat Go/No-Go.');
      }
      if (release.status === 'cancelled') {
        throw new Error('CONFLICT: Rilis yang sudah dibatalkan tidak dapat diberi keputusan.');
      }
      if (release.poApprovedAt && input.decision === 'no_go') {
        throw new Error(
          'CONFLICT: Tidak dapat mengubah keputusan ke No-Go setelah persetujuan PO tercatat.',
        );
      }

      const now = new Date();
      await release.update(
        {
          qaDecision: input.decision,
          qaDecisionNote: input.note?.trim() || null,
          qaDecidedAt: now,
          status: release.status === 'released' ? 'released' : 'decided',
        },
        { transaction },
      );
    });

    return this.getRelease(workspaceId, actorId, releaseId);
  }

  async recordPoApproval(
    workspaceId: string,
    actorId: string,
    releaseId: string,
  ): Promise<ReleaseDetailResponse> {
    await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      if (!RELEASE_PO_APPROVAL_ROLES.includes(membership.role)) {
        throw new Error('FORBIDDEN: Hanya PO, Owner, atau Admin yang dapat menyetujui Rilis.');
      }
      const release = await ReleaseModel.findOne({
        where: { id: releaseId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!release) {
        throw new Error('NOT_FOUND: Rilis tidak ditemukan di Workspace ini.');
      }
      if (release.status === 'cancelled') {
        throw new Error('CONFLICT: Rilis yang sudah dibatalkan tidak dapat disetujui.');
      }
      if (release.qaDecision !== 'go') {
        throw new Error(
          'CONFLICT: Persetujuan PO hanya dapat dicatat setelah QA koordinator memberi keputusan Go.',
        );
      }
      if (release.poApprovedAt) {
        throw new Error('CONFLICT: Persetujuan PO sudah tercatat untuk Rilis ini.');
      }

      await release.update(
        {
          poApprovedBy: actorId,
          poApprovedAt: new Date(),
        },
        { transaction },
      );
    });

    return this.getRelease(workspaceId, actorId, releaseId);
  }

  async markReleased(
    workspaceId: string,
    actorId: string,
    releaseId: string,
    input: RecordReleaseReleasedInput = {},
  ): Promise<ReleaseDetailResponse> {
    await sequelize.transaction(async (transaction) => {
      const membership = await requireActiveMember(workspaceId, actorId, transaction);
      const release = await ReleaseModel.findOne({
        where: { id: releaseId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!release) {
        throw new Error('NOT_FOUND: Rilis tidak ditemukan di Workspace ini.');
      }
      const isAllowed =
        ADMIN_ROLES.includes(membership.role) || release.qaCoordinatorId === actorId;
      if (!isAllowed) {
        throw new Error(
          'FORBIDDEN: Hanya Owner, Admin, atau koordinator QA Rilis yang dapat mencatat tanggal rilis aktual.',
        );
      }
      if (release.status === 'cancelled') {
        throw new Error('CONFLICT: Rilis yang sudah dibatalkan tidak dapat ditandai rilis.');
      }
      if (release.status === 'released') {
        throw new Error('CONFLICT: Tanggal rilis aktual sudah tercatat untuk Rilis ini.');
      }

      const releasedAt = input.releasedAt ? new Date(input.releasedAt) : new Date();
      if (Number.isNaN(releasedAt.getTime())) {
        throw new Error('BAD_REQUEST: Format tanggal rilis tidak valid.');
      }
      if (releasedAt.getTime() > Date.now() + 5 * 60_000) {
        throw new Error('BAD_REQUEST: Tanggal rilis aktual tidak boleh di masa depan.');
      }

      // AC-6.4: deliberately allowed even when qa_decision is null/no_go so gateQ3 exposes noncompliance.
      await release.update(
        {
          releasedAt,
          status: 'released',
        },
        { transaction },
      );
    });

    return this.getRelease(workspaceId, actorId, releaseId);
  }

  async listEligibleFeatures(
    workspaceId: string,
    actorId: string,
  ): Promise<{ features: Array<{ id: string; title: string; decidedAt: string }> }> {
    const membership = await requireActiveMember(workspaceId, actorId);
    assertReleaseManager(membership.role);

    const decisions = await ReleaseDecisionModel.findAll({
      where: { workspaceId, decision: 'approved' },
      order: [['decidedAt', 'DESC']],
    });
    if (decisions.length === 0) return { features: [] };

    const cancellations = await ReleaseDecisionCancellationModel.findAll({
      where: {
        workspaceId,
        releaseDecisionId: decisions.map((decision) => decision.id),
      },
      attributes: ['releaseDecisionId'],
    });
    const cancelledIds = new Set(cancellations.map((row) => row.releaseDecisionId));
    const latestApproved = new Map<string, Date>();
    for (const decision of decisions) {
      if (cancelledIds.has(decision.id)) continue;
      if (!latestApproved.has(decision.featureTaskId)) {
        latestApproved.set(decision.featureTaskId, decision.decidedAt);
      }
    }
    const featureIds = [...latestApproved.keys()];
    if (featureIds.length === 0) return { features: [] };

    const tasks = await TaskModel.findAll({
      where: { workspaceId, id: featureIds, parentTaskId: { [Op.is]: null } },
      attributes: ['id', 'title'],
      order: [['title', 'ASC']],
    });
    return {
      features: tasks.map((task) => ({
        id: task.id,
        title: task.title,
        decidedAt: iso(latestApproved.get(task.id)!),
      })),
    };
  }
}

export const releaseService = new ReleaseService();
