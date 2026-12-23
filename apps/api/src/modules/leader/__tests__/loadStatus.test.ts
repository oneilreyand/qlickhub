import assert from 'node:assert';
import { describe, test } from 'node:test';
import type { LeaderLoadRole } from '@qlick/contracts';
import { loadStatus, type StatusQueueItem } from '../loadStatus.js';

/** ROLE-WORKLOAD WL-2 (ADR-056 butir 6, W3, W5): the label and the reason it always comes with. */
describe('loadStatus (ROLE-WORKLOAD AC-2.1)', () => {
  const status = (
    role: LeaderLoadRole,
    percent: number,
    queue: StatusQueueItem[] = [],
    onLeave = false,
  ) => {
    const { level, message } = loadStatus({ role, percent, onLeave, queue });
    return [level, message];
  };
  const item = (
    kind: StatusQueueItem['kind'],
    waitingWorkingDays: number | null,
    severity: StatusQueueItem['severity'] = null,
  ): StatusQueueItem => ({ kind, severity, waitingWorkingDays });

  test('Developer is safe up to 80%, QA up to 60%; above 100% needs help', () => {
    assert.deepStrictEqual(status('developer', 80), ['safe', 'Dalam batas aman']);
    assert.deepStrictEqual(status('developer', 81), ['full', 'Di atas batas aman 80%']);
    assert.deepStrictEqual(status('qa', 60), ['safe', 'Dalam batas aman']);
    assert.deepStrictEqual(status('qa', 61), ['full', 'Di atas batas aman 60%']);
    assert.deepStrictEqual(status('other', 81), ['full', 'Di atas batas aman 80%']);
    assert.deepStrictEqual(status('developer', 100), ['full', 'Di atas batas aman 80%']);
    assert.deepStrictEqual(status('qa', 101), ['needs_help', 'Beban 101%']);
  });

  test('W3: work waiting for more than two working days needs help, whatever the percent', () => {
    assert.deepStrictEqual(status('qa', 33, [item('review', 2)]), ['safe', 'Dalam batas aman']);
    assert.deepStrictEqual(status('qa', 33, [item('review', 1), item('review', 4)]), [
      'needs_help',
      'Review tertua menunggu 4 hari kerja',
    ]);
    assert.deepStrictEqual(status('qa', 70, [item('retest', 3, 'low')]), [
      'needs_help',
      'Retest tertua menunggu 3 hari kerja',
    ]);
    assert.deepStrictEqual(status('developer', 10, [item('returned', 3)]), [
      'needs_help',
      'Subtask dikembalikan QA menunggu 3 hari kerja',
    ]);
  });

  test('W5: only Critical and Major Bugs count; the most severe one is named', () => {
    assert.deepStrictEqual(
      status('developer', 10, [item('bug', 9, 'low'), item('bug', 9, 'medium')]),
      ['safe', 'Dalam batas aman'],
    );
    assert.deepStrictEqual(
      status('developer', 111, [item('bug', 6, 'high'), item('bug', 3, 'critical')]),
      ['needs_help', 'Beban 111% dan bug Critical menunggu 3 hari kerja'],
    );
    assert.deepStrictEqual(
      status('developer', 111, [item('bug', 5, 'high'), item('returned', 4)]),
      [
        'needs_help',
        'Beban 111%, bug Major menunggu 5 hari kerja, dan Subtask dikembalikan QA menunggu 4 hari kerja',
      ],
    );
  });

  test('an age that was not recorded never triggers a label (DATA-005)', () => {
    assert.deepStrictEqual(status('qa', 0, [item('review', null)]), ['safe', 'Dalam batas aman']);
  });

  test('someone on leave has no room, but work waiting for them still needs help', () => {
    assert.deepStrictEqual(status('developer', 0, [], true), [
      'on_leave',
      'Cuti di semua hari kerja yang tersisa',
    ]);
    assert.strictEqual(status('developer', 0, [item('bug', 3, 'critical')], true)[0], 'needs_help');
  });
});
