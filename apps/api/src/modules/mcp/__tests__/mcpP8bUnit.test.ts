import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { getTaskTestExecutionsMcp, listTestCaseVersionsMcp } from '../mcpReadService.js';
import {
  addTestEvidenceLinkMcp,
  createBugMcp,
  createQaTestCycleMcp,
  createTestCaseMcp,
  recordBugRetestMcp,
  recordTestResultMcp,
  reopenBugMcp,
  startBugRetestRunMcp,
  startTestRunMcp,
  triageBugMcp,
} from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const actorId = '00000000-0000-4000-8000-000000000002';

describe('MCP P8b v3 QA/Bug tool input validation (no database)', () => {
  test('QA read & test management write tools reject malformed inputs before DB', async () => {
    await assert.rejects(
      () => getTaskTestExecutionsMcp(actorId, { workspaceId: 'bad', taskId: validUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listTestCaseVersionsMcp(actorId, { workspaceId: validUuid, testCaseId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createQaTestCycleMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: validUuid,
          qaSubtaskId: validUuid,
          candidateFingerprint: '   ',
          build: '1.0',
          environment: 'staging',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createTestCaseMcp(actorId, {
          workspaceId: validUuid,
          title: 'Checkout test',
          requirementIds: [validUuid],
          confirmed: true,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        startTestRunMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: validUuid,
          featureTaskId: validUuid,
          qaSubtaskId: validUuid,
          testCycleId: validUuid,
          testCaseVersionId: 'bad',
          candidateFingerprint: 'sha:1',
          build: '1.0',
          environment: 'staging',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        recordTestResultMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: validUuid,
          testRunId: validUuid,
          status: 'passed',
          evidenceLinks: [{ url: 'http://insecure.example.com/clip.mp4' }],
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addTestEvidenceLinkMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: validUuid,
          testRunId: validUuid,
          url: 'https://loom.com/share/abc123',
          reason: '   ',
        }),
      /BAD_REQUEST:/,
    );
  });

  test('Bug create, triage, retest, and reopen tools reject malformed inputs before DB', async () => {
    await assert.rejects(
      () =>
        createBugMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: validUuid,
          title: 'Bug title',
          reproductionDetails: '   ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        triageBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          outcome: 'accept',
          severity: 'high',
          scope: 'in_scope' as const,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        triageBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          outcome: 'duplicate',
          severity: 'medium',
          scope: 'in_scope' as const,
          duplicateOfBugId: validUuid,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        triageBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          outcome: 'not_a_bug',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        startBugRetestRunMcp(actorId, {
          workspaceId: validUuid,
          bugId: 'bad',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        recordBugRetestMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          testResultId: validUuid,
          confirmed: true,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        reopenBugMcp(actorId, {
          workspaceId: validUuid,
          bugId: validUuid,
          reason: '',
        }),
      /BAD_REQUEST:/,
    );
  });
});
