import assert from 'node:assert';
import { describe, test } from 'node:test';
import type { UpdateBugInput } from '@qlick/contracts';
import {
  assertBugStatusTransition,
  assertCanCreateBug,
  assertCanReadBug,
  assertCanUpdateBug,
} from '../bugPolicy.js';

const assignedInput: UpdateBugInput = {
  workspaceId: '10000000-0000-4000-8000-000000000001',
  bugId: '10000000-0000-4000-8000-000000000002',
  status: 'in_progress',
};

describe('Bug policy', () => {
  test('allows Owner, Admin, and QA to open Bugs from any source', () => {
    for (const role of ['owner', 'admin', 'qa'] as const) {
      for (const source of ['qa_test', 'production', 'user_ticket', 'dev_finding'] as const) {
        assert.doesNotThrow(() => assertCanCreateBug(role, source));
      }
    }
    assert.throws(() => assertCanCreateBug('po', 'qa_test'), /FORBIDDEN/);
    assert.throws(() => assertCanCreateBug('po', 'dev_finding'), /FORBIDDEN/);
  });

  test('lets a Developer log only their own findings (ADR-048)', () => {
    assert.doesNotThrow(() => assertCanCreateBug('dev', 'dev_finding'));
    for (const source of ['qa_test', 'production', 'user_ticket'] as const) {
      assert.throws(() => assertCanCreateBug('dev', source), /dev_finding/);
    }
  });

  test('keeps Developer read access to assigned, logged, and readable-Feature Bugs', () => {
    assert.doesNotThrow(() =>
      assertCanReadBug('dev', 'dev-1', { assigneeId: 'dev-1', createdBy: 'qa-1' }),
    );
    assert.doesNotThrow(() =>
      assertCanReadBug('dev', 'dev-1', { assigneeId: null, createdBy: 'dev-1' }),
    );
    assert.throws(
      () => assertCanReadBug('dev', 'dev-1', { assigneeId: 'dev-2', createdBy: 'qa-1' }),
      /assigned/,
    );
    assert.doesNotThrow(() =>
      assertCanReadBug('dev', 'dev-1', { assigneeId: 'dev-2', createdBy: 'qa-1' }, true),
    );
    assert.doesNotThrow(() => assertCanUpdateBug('dev', 'dev-1', 'dev-1', assignedInput));
    assert.throws(
      () => assertCanUpdateBug('dev', 'dev-1', 'dev-1', { ...assignedInput, severity: 'critical' }),
      /status and resolution notes/,
    );
    assert.throws(() => assertCanUpdateBug('dev', 'dev-1', 'dev-2', assignedInput), /assigned/);
  });

  test('reserves resolved and verification outcomes for formal lifecycle records', () => {
    assert.doesNotThrow(() => assertBugStatusTransition('dev', 'open', 'in_progress'));
    assert.throws(
      () => assertBugStatusTransition('dev', 'in_progress', 'resolved'),
      /formal Developer Resolution Event/,
    );
    assert.throws(() => assertBugStatusTransition('dev', 'resolved', 'verified'), /FORBIDDEN/);
    assert.throws(
      () => assertBugStatusTransition('qa', 'resolved', 'verified'),
      /formal QA Retest Attempt/,
    );
    assert.throws(
      () => assertBugStatusTransition('qa', 'verified', 'reopened'),
      /formal QA Retest Attempt/,
    );
    assert.throws(() => assertBugStatusTransition('qa', 'open', 'resolved'), /FORBIDDEN/);
    assert.throws(
      () => assertBugStatusTransition('po', 'resolved', 'verified'),
      /formal QA Retest Attempt/,
    );
  });
});
