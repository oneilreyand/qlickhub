import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  getTestCaseActivityMcp,
  getTestCaseVersionAcMcp,
  listQaTestCyclesMcp,
  validateTestScopeMcp,
} from '../mcpReadService.js';
import { updateTestCaseVersionAcMcp } from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const secondUuid = '00000000-0000-4000-8000-000000000002';
const thirdUuid = '00000000-0000-4000-8000-000000000003';
const actorId = '00000000-0000-4000-8000-000000000004';

describe('MCP P14 QA Test Management advanced input validation (no database)', () => {
  test('P14 QA read tools reject malformed UUIDs, empty scope arrays, and extra fields before DB', async () => {
    await assert.rejects(
      () => listQaTestCyclesMcp(actorId, { workspaceId: 'bad', featureTaskId: secondUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listQaTestCyclesMcp(actorId, { workspaceId: validUuid, featureTaskId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        listQaTestCyclesMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: secondUuid,
          qaSubtaskId: 'bad',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        listQaTestCyclesMcp(actorId, {
          workspaceId: validUuid,
          featureTaskId: secondUuid,
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        getTestCaseVersionAcMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: 'bad',
          testCaseVersionId: thirdUuid,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        getTestCaseVersionAcMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: secondUuid,
          testCaseVersionId: thirdUuid,
          extra: 1,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => getTestCaseActivityMcp(actorId, { workspaceId: 'bad', testCaseId: secondUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        getTestCaseActivityMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: secondUuid,
          extra: 1,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => validateTestScopeMcp(actorId, { workspaceId: validUuid, requirementIds: [] }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        validateTestScopeMcp(actorId, {
          workspaceId: validUuid,
          requirementIds: ['not-a-uuid'],
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        validateTestScopeMcp(actorId, {
          workspaceId: validUuid,
          requirementIds: [secondUuid],
          extra: true,
        }),
      /BAD_REQUEST:/,
    );
  });

  test('P14 update_test_case_version_ac rejects excluded without reason, empty mappings, and extra/AI-021 fields before DB', async () => {
    await assert.rejects(
      () =>
        updateTestCaseVersionAcMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: secondUuid,
          testCaseVersionId: thirdUuid,
          mappings: [],
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateTestCaseVersionAcMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: secondUuid,
          testCaseVersionId: thirdUuid,
          mappings: [{ acceptanceCriterionId: secondUuid, mappingStatus: 'excluded' }],
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateTestCaseVersionAcMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: secondUuid,
          testCaseVersionId: thirdUuid,
          mappings: [{ acceptanceCriterionId: secondUuid, mappingStatus: 'mapped' }],
          approvalDecision: 'approved',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateTestCaseVersionAcMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: secondUuid,
          testCaseVersionId: thirdUuid,
          mappings: [
            {
              acceptanceCriterionId: secondUuid,
              mappingStatus: 'mapped',
              unexpected: true,
            },
          ],
        }),
      /BAD_REQUEST:/,
    );
  });
});
