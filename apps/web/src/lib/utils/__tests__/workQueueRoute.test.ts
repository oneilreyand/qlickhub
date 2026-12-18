import { describe, expect, it } from 'vitest';
import type { WorkQueueItem, WorkQueueNextActionCode } from '@qlick/contracts';
import {
  getQueueItemActionLabel,
  getQueueItemTarget,
  getWorkQueueRouteContext,
  stripWorkQueueLegacyParams,
} from '../workQueueRoute';

const subjectId = '00000000-0000-4000-8000-000000000001';
const featureTaskId = '00000000-0000-4000-8000-000000000002';

function item(overrides: Partial<WorkQueueItem> = {}): WorkQueueItem {
  return {
    id: 'dev_assigned_work:subtask:00000000-0000-4000-8000-000000000001',
    bucketCode: 'dev_assigned_work',
    subjectType: 'subtask',
    subjectId,
    featureTaskId,
    title: 'Implementasi filter',
    reason: 'Subtask ditugaskan kepada Anda.',
    nextAction: { code: 'continue_subtask', label: 'Lanjutkan Subtask' },
    status: 'in_progress',
    workState: 'actionable',
    priority: 'medium',
    dueDate: null,
    sourceUpdatedAt: '2026-10-25T00:00:00.000Z',
    ...overrides,
  };
}

// MY-TASKS-FLOW-ALIGN: kartu membuka halaman akhir langsung; menggantikan rute
// /my-tasks?taskId=&nextAction= dan fokus yang tidak pernah dipakai halaman tujuan.
const subtaskCodes: WorkQueueNextActionCode[] = [
  'start_subtask',
  'continue_subtask',
  'address_review_feedback',
  'review_subtask',
  'execute_qa_task',
  'resume_qa_task',
  'claim_subtask',
  'view_context',
];

describe('getQueueItemTarget', () => {
  it.each(subtaskCodes)('opens the subtask work page for %s', (code) => {
    expect(getQueueItemTarget(item({ nextAction: { code, label: code } }))).toBe(
      `/work/subtasks/${subjectId}`,
    );
  });

  it.each([['start_bug_fix'], ['continue_bug_fix'], ['verify_bug_fix']] as const)(
    'opens the Bug work page for %s',
    (code) => {
      expect(
        getQueueItemTarget(item({ subjectType: 'bug', nextAction: { code, label: code } })),
      ).toBe(`/work/bugs/${subjectId}`);
    },
  );

  it.each([
    ['add_requirement', '?tahap=prd'],
    ['complete_requirement', '?tahap=prd'],
    ['approve_product_brief', '?tahap=prd'],
    ['schedule_feature', '?tahap=task'],
    ['review_timeline', '?tahap=task'],
    ['record_release_decision', '?fokus=rilis'],
    ['view_context', ''],
  ] as const)('opens the Feature page at the right stage for %s', (code, query) => {
    expect(
      getQueueItemTarget(
        item({
          bucketCode: 'po_requirement_work',
          subjectType: 'feature',
          subjectId: featureTaskId,
          nextAction: { code, label: code },
        }),
      ),
    ).toBe(`/work/features/${featureTaskId}${query}`);
  });

  it('leaves QA sign-off to the page, which resolves the QA subtask that holds it', () => {
    expect(
      getQueueItemTarget(
        item({
          bucketCode: 'qa_sign_off',
          subjectType: 'feature',
          nextAction: { code: 'record_qa_sign_off', label: 'Catat Persetujuan QA' },
        }),
      ),
    ).toBeNull();
  });
});

describe('legacy My Tasks links', () => {
  it('reads legacy task and Bug ids', () => {
    expect(getWorkQueueRouteContext('?taskId=task&nextAction=continue_subtask')).toEqual({
      taskId: 'task',
      bugId: null,
    });
    expect(getWorkQueueRouteContext('?bugId=bug')).toEqual({ taskId: null, bugId: 'bug' });
  });

  it('keeps My Tasks filters while dropping legacy link context', () => {
    expect(
      stripWorkQueueLegacyParams(
        '?taskId=task&bugId=bug&nextAction=continue_subtask&jenis=qa_sign_off&q=api',
      ),
    ).toBe('/my-tasks?jenis=qa_sign_off&q=api');
    expect(stripWorkQueueLegacyParams('?taskId=task')).toBe('/my-tasks');
  });
});

describe('getQueueItemActionLabel (AC-3.8)', () => {
  it('points a blocked QA sign-off at the QA subtask that holds it', () => {
    expect(
      getQueueItemActionLabel(
        { bucketCode: 'qa_sign_off', workState: 'blocked' },
        'Lihat prasyarat',
      ),
    ).toBe('Selesaikan uji subtask');
  });

  it('keeps the default label for every other item', () => {
    expect(
      getQueueItemActionLabel(
        { bucketCode: 'qa_sign_off', workState: 'actionable' },
        'Buka pekerjaan',
      ),
    ).toBe('Buka pekerjaan');
    expect(
      getQueueItemActionLabel(
        { bucketCode: 'qa_test_work', workState: 'blocked' },
        'Lihat prasyarat',
      ),
    ).toBe('Lihat prasyarat');
  });
});
