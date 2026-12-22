import type { ReportRoleSection } from '@qlick/contracts';
import { PLANNER_ROLES } from '../../../policies/shared.js';
import type { ReportTask, ReportWorkspaceContext, SectionContext } from './context.js';
import { developerSection } from './developer.js';
import { plannerSection, type FeatureFacts } from './planner.js';
import { qaSection } from './qa.js';
import { openBlockers, openQuestions } from './sources.js';

export type { FeatureFacts } from './planner.js';
export type { ReportTask, ReportWorkspaceContext, SectionContext } from './context.js';

/**
 * ROLE-REPORTS (ADR-055): one section per kind of work the reader does. A Workspace role gives its
 * section even when empty; a Planner who executes Subtasks also gets the Developer/QA section.
 * Support has no section: user tickets live in Tiket User (ADR-049).
 */
export async function buildRoleSections(
  context: SectionContext,
  readinessOf: Map<string, { ready: number; total: number }>,
  factsOf: Map<string, FeatureFacts>,
): Promise<ReportRoleSection[]> {
  const workspaces = [...context.workspaces.values()].filter((ws) => ws.role !== 'support');
  if (!workspaces.length) return [];
  const isPlanner = (ws: ReportWorkspaceContext) =>
    (PLANNER_ROLES as readonly string[]).includes(ws.role);
  const features = context.tasks.filter((task) => task.item.kind === 'feature');
  const subtasks = context.tasks.filter((task) => task.item.kind === 'subtask');
  const isQaWork = (task: ReportTask) => task.deliveryArea === 'qa';
  const developerTasks = subtasks.filter((task) => !isQaWork(task));
  const qaTasks = subtasks.filter(isQaWork);
  const workspacesOf = (role: string, tasks: ReportTask[]) => {
    const withWork = new Set(tasks.map((task) => task.item.workspaceId));
    return workspaces.filter((ws) => ws.role === role || (isPlanner(ws) && withWork.has(ws.id)));
  };
  const plannerWorkspaces = workspaces.filter(isPlanner);
  const plannerIds = plannerWorkspaces.map((ws) => ws.id);
  const developerWorkspaces = workspacesOf('dev', developerTasks);
  const qaWorkspaces = workspacesOf('qa', qaTasks);

  const [blockers, questions] = await Promise.all([
    openBlockers(
      context,
      plannerIds,
      subtasks.filter((task) => task.item.status !== 'done').map((task) => task.item.taskId),
    ),
    openQuestions(context, plannerIds),
  ]);
  return Promise.all([
    ...(plannerWorkspaces.length
      ? [plannerSection(context, plannerWorkspaces, features, factsOf, blockers, questions)]
      : []),
    ...(developerWorkspaces.length
      ? [developerSection(context, developerWorkspaces, developerTasks, blockers, questions)]
      : []),
    ...(qaWorkspaces.length
      ? [qaSection(context, qaWorkspaces, qaTasks, readinessOf, blockers, questions)]
      : []),
  ]);
}
