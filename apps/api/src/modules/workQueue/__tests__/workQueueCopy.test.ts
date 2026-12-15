import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  areaLabel,
  bugSeverityLabel,
  bugStatusLabel,
  describeQaGates,
  signOffLabel,
  taskStatusLabel,
} from '../workQueueCopy.js';

describe('work queue copy (UXP-4a)', () => {
  test('maps enum values to Indonesian labels', () => {
    assert.equal(areaLabel('backend'), 'Backend');
    assert.equal(areaLabel(null), 'pengembangan');
    assert.equal(taskStatusLabel('in_progress'), 'sedang dikerjakan');
    assert.equal(taskStatusLabel('changes_requested'), 'perlu perbaikan');
    assert.equal(bugSeverityLabel('critical'), 'kritis');
    assert.equal(bugStatusLabel('resolved'), 'menunggu retest');
    assert.equal(signOffLabel('approved'), 'disetujui');
  });

  test('never prints raw gate codes', () => {
    const text = describeQaGates(['scoped_result_missing', 'unverified_bug', 'unverified_bug']);
    assert.equal(text, 'ada Test Case yang belum diuji dan ada Bug yang belum terverifikasi');
    assert.doesNotMatch(text, /_/);
    assert.equal(
      describeQaGates([
        'qa_test_cycle_missing',
        'scoped_run_in_progress',
        'evidence_manifest_missing',
      ]),
      'siklus uji belum dimulai, masih ada run uji yang belum selesai dan ada hasil uji tanpa bukti',
    );
    assert.doesNotMatch(describeQaGates(['future_gate']), /_/);
  });
});
