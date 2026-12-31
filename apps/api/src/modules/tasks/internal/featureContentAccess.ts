import type { WorkspaceRole } from '@qlick/contracts';
import { Op, type Transaction } from 'sequelize';
import {
  TaskDocumentModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseRequirementModel,
} from '../../../db/models/index.js';
import { isPlanner } from '../../../policies/shared.js';
import { readableFeatureIdsForActor } from './taskAccess.js';

/**
 * Read access to Feature content on Workspace-level doors (AUTH-013, ADR-062).
 *
 * Task-scoped routes use `requireTaskReadAccess`. Everything else that carries Feature content
 * (activity, Requirements, documents, Specs, Test Cases, runs, traceability, the timeline) asks this
 * module instead of checking Workspace membership only.
 */

/** Features one reader may see; `null` means every Feature (Owner, Admin, PO). */
export type FeatureReadScope = ReadonlySet<string> | null;

export async function loadFeatureReadScope(
  workspaceId: string,
  actorId: string,
  role: WorkspaceRole,
  transaction?: Transaction,
): Promise<FeatureReadScope> {
  if (isPlanner(role)) return null;
  // Any other role (Support, or one added later) sees nothing until a rule says otherwise.
  if (role !== 'dev' && role !== 'qa') return new Set();
  return new Set(await readableFeatureIdsForActor(workspaceId, actorId, transaction));
}

export function isFeatureReadable(
  scope: FeatureReadScope,
  featureTaskId: string | null | undefined,
): boolean {
  return scope === null || (Boolean(featureTaskId) && scope.has(featureTaskId!));
}

/** The answer never says whether the Feature exists. */
export function assertFeatureReadable(scope: FeatureReadScope, featureTaskId: string): void {
  if (!isFeatureReadable(scope, featureTaskId)) throw contentForbidden();
}

export function contentForbidden(): Error {
  return new Error('FORBIDDEN: You do not have permission to access this Feature content.');
}

interface FeatureLink {
  ownerId: string;
  task?: { id: string; parentTaskId?: string | null } | null;
}

/**
 * An item is readable when one of the Features that use it is readable. An item no Feature uses holds
 * no Feature content and stays readable for every Developer/QA member. A link to a deleted task still
 * counts as a Feature, so deleting it does not open its content.
 */
function readableOwners(ids: string[], links: FeatureLink[], scope: ReadonlySet<string>) {
  const linked = new Set<string>();
  const readable = new Set<string>();
  for (const { ownerId, task } of links) {
    linked.add(ownerId);
    if (task && scope.has(task.parentTaskId || task.id)) readable.add(ownerId);
  }
  return new Set(ids.filter((id) => readable.has(id) || !linked.has(id)));
}

const linkedTask = {
  model: TaskModel,
  as: 'task',
  attributes: ['id', 'parentTaskId'],
  paranoid: false,
  required: false,
};

export async function readableRequirementIds(
  workspaceId: string,
  requirementIds: string[],
  scope: FeatureReadScope,
  transaction?: Transaction,
): Promise<Set<string>> {
  if (scope === null || requirementIds.length === 0) return new Set(requirementIds);
  const links = await TaskRequirementModel.findAll({
    where: { workspaceId, requirementId: { [Op.in]: requirementIds } },
    attributes: ['id', 'requirementId'],
    include: [linkedTask],
    transaction,
  });
  return readableOwners(
    requirementIds,
    links.map((link) => ({ ownerId: link.requirementId, task: link.task })),
    scope,
  );
}

/** Documents the reader wrote stay readable, like a task they reported (AUTH-013). */
export async function readableDocumentIds(
  workspaceId: string,
  documents: Array<{ id: string; createdBy: string }>,
  scope: FeatureReadScope,
  actorId: string,
): Promise<Set<string>> {
  const ids = documents.map((document) => document.id);
  if (scope === null || ids.length === 0) return new Set(ids);
  const links = await TaskDocumentModel.findAll({
    where: { workspaceId, documentId: { [Op.in]: ids } },
    attributes: ['id', 'documentId'],
    include: [linkedTask],
  });
  const readable = readableOwners(
    ids,
    links.map((link) => ({ ownerId: link.documentId, task: link.task })),
    scope,
  );
  for (const document of documents) {
    if (document.createdBy === actorId) readable.add(document.id);
  }
  return readable;
}

/** A Test Case follows its Requirements; one the reader wrote stays readable. */
export async function readableTestCaseIds(
  workspaceId: string,
  testCases: Array<{ id: string; createdBy: string }>,
  scope: FeatureReadScope,
  actorId: string,
  transaction?: Transaction,
): Promise<Set<string>> {
  const ids = testCases.map((testCase) => testCase.id);
  if (scope === null || ids.length === 0) return new Set(ids);
  const links = await TestCaseRequirementModel.findAll({
    where: { workspaceId, testCaseId: { [Op.in]: ids } },
    attributes: ['testCaseId', 'requirementId'],
    transaction,
  });
  const requirements = await readableRequirementIds(
    workspaceId,
    [...new Set(links.map((link) => link.requirementId))],
    scope,
    transaction,
  );
  const linked = new Set(links.map((link) => link.testCaseId));
  const readable = new Set(
    links.filter((link) => requirements.has(link.requirementId)).map((link) => link.testCaseId),
  );
  return new Set(
    testCases
      .filter(({ id, createdBy }) => readable.has(id) || !linked.has(id) || createdBy === actorId)
      .map(({ id }) => id),
  );
}

/** A run belongs to one Feature; a run from before Features were recorded follows its Test Case. */
export function isRunReadable(
  scope: FeatureReadScope,
  run: { featureTaskId?: string | null; executorId: string },
  actorId: string,
): boolean {
  return (
    !run.featureTaskId || run.executorId === actorId || isFeatureReadable(scope, run.featureTaskId)
  );
}
