import type { ReportTestProgress, SignOffHoldCode } from '@qlick/contracts';
import { localDate, select, type ReportTask, type SectionContext } from './context.js';
import { idList } from './sources.js';

/**
 * ROLE-REPORTS (ADR-055): test progress of the Features where the reader holds the QA Subtask, and
 * the first thing that holds the QA Sign-off.
 *
 * It reads the same evidence as `evaluateQaCompletionGate` (baseline Requirements of the running
 * Test Cycle, latest active revision, latest run, evidence manifest, unverified Bugs) but with a
 * fixed number of set-based, lock-free queries for all Features at once. It only informs: the gate
 * itself still decides when QA signs off (kept in step by an integration test).
 */

interface CycleRow {
  qa_subtask_id: string;
  id: string;
  readiness_baseline_id: string;
}
interface CaseRow {
  qa_subtask_id: string;
  test_case_id: string;
  version_id: string | null;
  run_version_id: string | null;
  result_status: string | null;
  has_evidence: boolean | null;
}
interface CriteriaRow {
  qa_subtask_id: string;
  total: string;
  mapped: string;
}

export interface TestProgressInput {
  task: ReportTask;
  featureId: string;
  readiness: { ready: number; total: number };
}

export async function loadTestProgress(
  context: SectionContext,
  inputs: TestProgressInput[],
): Promise<Map<string, ReportTestProgress>> {
  const result = new Map<string, ReportTestProgress>();
  if (!inputs.length) return result;
  const workspaceIds = [...new Set(inputs.map(({ task }) => task.item.workspaceId))];
  const featureIds = [...new Set(inputs.map((input) => input.featureId))];
  const subtaskIds = inputs.map(({ task }) => task.item.taskId);
  const base = { workspaceIds, featureIds, subtaskIds, actorId: context.actorId };

  const cycles = await select<CycleRow>(
    `SELECT DISTINCT ON (qa_subtask_id) qa_subtask_id, id, readiness_baseline_id
       FROM qa_test_cycles
      WHERE workspace_id IN (:workspaceIds) AND qa_subtask_id IN (:subtaskIds)
        AND owner_qa_id = :actorId AND status IN ('planned', 'in_progress')
      ORDER BY qa_subtask_id, created_at DESC, id DESC`,
    base,
  );
  const cycleIds = idList(cycles.map((cycle) => cycle.id));

  // Requirements in scope: the baseline of the running cycle, else what the Feature links to now.
  const SCOPE = `scope AS (
    SELECT DISTINCT c.qa_subtask_id, c.id AS cycle_id, c.workspace_id, br.requirement_id
      FROM qa_test_cycles c
      JOIN feature_readiness_baseline_requirements br
        ON br.workspace_id = c.workspace_id AND br.baseline_id = c.readiness_baseline_id
     WHERE c.id IN (:cycleIds)
    UNION
    SELECT DISTINCT qa.id, NULL::uuid, qa.workspace_id, tr.requirement_id
      FROM tasks qa
      JOIN tasks family ON family.workspace_id = qa.workspace_id AND family.deleted_at IS NULL
                       AND (family.id = qa.parent_task_id OR family.parent_task_id = qa.parent_task_id)
      JOIN task_requirements tr ON tr.workspace_id = qa.workspace_id AND tr.task_id = family.id
     WHERE qa.id IN (:subtaskIds)
       AND NOT EXISTS (SELECT 1 FROM qa_test_cycles c
                        WHERE c.id IN (:cycleIds) AND c.qa_subtask_id = qa.id)),
  cases AS (
    SELECT DISTINCT s.qa_subtask_id, s.cycle_id, s.workspace_id, tc.id AS test_case_id
      FROM scope s
      JOIN test_case_requirements tcr
        ON tcr.workspace_id = s.workspace_id AND tcr.requirement_id = s.requirement_id
      JOIN test_cases tc ON tc.id = tcr.test_case_id AND tc.status = 'active'),
  latest AS (
    SELECT c.qa_subtask_id, c.workspace_id, c.test_case_id, v.id AS version_id,
           run.test_case_version_id AS run_version_id, res.status AS result_status,
           EXISTS (SELECT 1 FROM test_result_evidence_manifests m
                    WHERE m.workspace_id = c.workspace_id AND m.test_result_id = res.id
                      AND m.kind = 'initial' AND m.ready_count >= 1
                      AND m.image_count + m.video_count >= 1) AS has_evidence
      FROM cases c
      LEFT JOIN LATERAL (
        SELECT id FROM test_case_versions v
         WHERE v.workspace_id = c.workspace_id AND v.test_case_id = c.test_case_id
           AND v.lifecycle_status = 'active'
         ORDER BY v.revision DESC LIMIT 1) v ON TRUE
      LEFT JOIN LATERAL (
        SELECT r.id, r.test_case_version_id FROM test_runs r
         WHERE r.workspace_id = c.workspace_id AND r.test_cycle_id = c.cycle_id
           AND r.test_case_id = c.test_case_id
         ORDER BY r.started_at DESC, r.created_at DESC, r.id DESC LIMIT 1) run ON TRUE
      LEFT JOIN test_results res ON res.workspace_id = c.workspace_id AND res.test_run_id = run.id)`;

  const params = { ...base, cycleIds };
  const [cases, criteria, bugs, signOffs, briefs] = await Promise.all([
    select<CaseRow>(`WITH ${SCOPE} SELECT * FROM latest`, params),
    select<CriteriaRow>(
      `WITH ${SCOPE}
       SELECT s.qa_subtask_id, COUNT(DISTINCT ac.id) AS total,
              COUNT(DISTINCT ac.id) FILTER (WHERE EXISTS (
                SELECT 1 FROM latest l
                  JOIN test_case_version_acceptance_criteria m
                    ON m.workspace_id = l.workspace_id AND m.test_case_version_id = l.run_version_id
                   AND m.mapping_status = 'mapped'
                 WHERE l.qa_subtask_id = s.qa_subtask_id AND l.result_status IS NOT NULL
                   AND m.acceptance_criterion_id = ac.id)) AS mapped
         FROM scope s
         JOIN acceptance_criteria ac ON ac.workspace_id = s.workspace_id
              AND ac.requirement_id = s.requirement_id AND ac.status = 'active'
        GROUP BY s.qa_subtask_id`,
      params,
    ),
    select<{ feature_task_id: string; count: string }>(
      `SELECT feature_task_id, COUNT(*) AS count FROM bugs
        WHERE workspace_id IN (:workspaceIds) AND feature_task_id IN (:featureIds)
          AND status NOT IN ('verified', 'rejected')
        GROUP BY feature_task_id`,
      base,
    ),
    select<{ feature_task_id: string; decision: string; signed_at: Date }>(
      `SELECT DISTINCT ON (s.feature_task_id) s.feature_task_id, s.decision, s.signed_at
         FROM qa_sign_offs s
        WHERE s.workspace_id IN (:workspaceIds) AND s.feature_task_id IN (:featureIds)
          AND NOT EXISTS (SELECT 1 FROM qa_sign_off_cancellations x WHERE x.qa_sign_off_id = s.id)
        ORDER BY s.feature_task_id, s.signed_at DESC, s.id DESC`,
      base,
    ),
    // QA cannot start a Test Cycle while the Product Brief is not approved (E2E-SDLC-FLOW P7).
    select<{ task_id: string }>(
      `SELECT DISTINCT td.task_id FROM task_documents td
         JOIN qa_documents d ON d.id = td.document_id
        WHERE td.workspace_id IN (:workspaceIds) AND td.task_id IN (:featureIds)
          AND td.link_type = 'primary_prd' AND d.doc_type = 'product_brief'
          AND d.status <> 'approved'`,
      base,
    ),
  ]);

  const casesBySubtask = new Map<string, CaseRow[]>();
  for (const row of cases) {
    casesBySubtask.set(row.qa_subtask_id, [...(casesBySubtask.get(row.qa_subtask_id) ?? []), row]);
  }
  const criteriaBySubtask = new Map(criteria.map((row) => [row.qa_subtask_id, row]));
  const bugsByFeature = new Map(bugs.map((row) => [row.feature_task_id, Number(row.count)]));
  const signOffByFeature = new Map(signOffs.map((row) => [row.feature_task_id, row]));
  const unapprovedBriefs = new Set(briefs.map((row) => row.task_id));
  const cycleBySubtask = new Set(cycles.map((cycle) => cycle.qa_subtask_id));

  for (const { task, featureId, readiness } of inputs) {
    const { item } = task;
    const rows = casesBySubtask.get(item.taskId) ?? [];
    // A result on an older revision no longer counts (gate rule D5).
    const isCurrent = (row: CaseRow) =>
      Boolean(row.result_status) && (!row.version_id || row.run_version_id === row.version_id);
    const tested = rows.filter(isCurrent);
    const failed = tested.filter((row) => row.result_status !== 'passed').length;
    const missingEvidence = tested.filter(
      (row) => row.result_status === 'passed' && !row.has_evidence,
    ).length;
    const criteriaRow = criteriaBySubtask.get(item.taskId);
    const criteriaTotal = Number(criteriaRow?.total ?? 0);
    const untestedCriteria = criteriaTotal - Number(criteriaRow?.mapped ?? 0);
    const remaining = rows.length - tested.length;
    const unverifiedBugs = bugsByFeature.get(featureId) ?? 0;
    const signOff = signOffByFeature.get(featureId);

    const holds: [SignOffHoldCode, boolean, number][] = [
      ['signed_off', signOff?.decision === 'approved', 0],
      ['waiting_developer', readiness.ready < readiness.total, readiness.total - readiness.ready],
      ['brief_not_approved', unapprovedBriefs.has(featureId), 0],
      ['cycle_not_started', !cycleBySubtask.has(item.taskId), 0],
      ['bugs_unverified', unverifiedBugs > 0, unverifiedBugs],
      ['tests_failed', failed > 0, failed],
      ['tests_remaining', rows.length === 0 || remaining > 0, remaining],
      ['criteria_untested', criteriaTotal === 0 || untestedCriteria > 0, untestedCriteria],
      ['evidence_missing', missingEvidence > 0, missingEvidence],
    ];
    const [code, , count] = holds.find(([, applies]) => applies) ?? ['ready_to_sign_off', true, 0];
    const workspace = context.workspaces.get(item.workspaceId)!;
    result.set(item.taskId, {
      featureId,
      qaSubtaskId: item.taskId,
      title: item.featureName ?? item.title,
      workspaceId: item.workspaceId,
      workspaceName: item.workspaceName,
      dueDate: item.dueDate,
      developerReady: { done: readiness.ready, total: readiness.total },
      testCases: { done: tested.length, total: rows.length },
      failed,
      untestedCriteria,
      hold: { code, count },
      signedOffDate:
        signOff?.decision === 'approved' ? localDate(workspace, signOff.signed_at) : null,
    });
  }
  return result;
}
