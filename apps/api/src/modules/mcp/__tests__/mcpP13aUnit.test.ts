import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  getRequirementMcp,
  listAcceptanceCriteriaMcp,
  listFeatureSpecsMcp,
  listRequirementsMcp,
  listSpecQuestionsMcp,
} from '../mcpReadService.js';
import {
  answerSpecQuestionMcp,
  applyFeatureSpecMcp,
  archiveFolderMcp,
  bulkCorrectTaskRequirementsMcp,
  createAcceptanceCriterionMcp,
  createFeatureSpecMcp,
  createFolderMcp,
  createRequirementMcp,
  moveFolderMcp,
  updateAcceptanceCriterionMcp,
  updateFeatureSpecSectionMcp,
  updateFolderMcp,
  updateRequirementMcp,
} from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const secondUuid = '00000000-0000-4000-8000-000000000002';
const thirdUuid = '00000000-0000-4000-8000-000000000003';
const actorId = '00000000-0000-4000-8000-000000000004';

describe('MCP P13a Folders, Feature Specs & Requirements tool input validation (no database)', () => {
  test('P13a read tools reject malformed UUIDs and unknown fields before DB', async () => {
    await assert.rejects(() => listFeatureSpecsMcp(actorId, { workspaceId: 'bad' }), /BAD_REQUEST:/);
    await assert.rejects(
      () => listFeatureSpecsMcp(actorId, { workspaceId: validUuid, featureTaskId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listFeatureSpecsMcp(actorId, { workspaceId: validUuid, extra: true }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => listSpecQuestionsMcp(actorId, { workspaceId: validUuid, specId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listSpecQuestionsMcp(actorId, { workspaceId: validUuid, specId: secondUuid, extra: 1 }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(() => listRequirementsMcp(actorId, { workspaceId: 'bad' }), /BAD_REQUEST:/);
    await assert.rejects(
      () => listRequirementsMcp(actorId, { workspaceId: validUuid, extra: true }),
      /BAD_REQUEST:/,
    );

    for (const fn of [getRequirementMcp, listAcceptanceCriteriaMcp]) {
      await assert.rejects(
        () => fn(actorId, { workspaceId: validUuid, requirementId: 'bad' }),
        /BAD_REQUEST:/,
      );
      await assert.rejects(
        () => fn(actorId, { workspaceId: validUuid, requirementId: secondUuid, extra: 'x' }),
        /BAD_REQUEST:/,
      );
    }
  });

  test('P13a folder write tools enforce required fields, non-empty updates, and strict schemas before DB', async () => {
    await assert.rejects(
      () => createFolderMcp(actorId, { workspaceId: 'bad', name: 'Sprint 1' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => createFolderMcp(actorId, { workspaceId: validUuid, name: '   ' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => createFolderMcp(actorId, { workspaceId: validUuid, name: 'Sprint 1', position: -1 }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => createFolderMcp(actorId, { workspaceId: validUuid, name: 'Sprint 1', kpi: 1 }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => updateFolderMcp(actorId, { workspaceId: validUuid, folderId: secondUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => updateFolderMcp(actorId, { workspaceId: validUuid, folderId: 'bad', name: 'Renamed' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateFolderMcp(actorId, {
          workspaceId: validUuid,
          folderId: secondUuid,
          name: '   ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateFolderMcp(actorId, {
          workspaceId: validUuid,
          folderId: secondUuid,
          name: 'Renamed',
          extra: 1,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        moveFolderMcp(actorId, {
          workspaceId: validUuid,
          folderId: secondUuid,
          parentFolderId: 'bad',
          position: 0,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        moveFolderMcp(actorId, {
          workspaceId: validUuid,
          folderId: secondUuid,
          position: -1,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        moveFolderMcp(actorId, {
          workspaceId: validUuid,
          folderId: secondUuid,
          position: 0,
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => archiveFolderMcp(actorId, { workspaceId: validUuid, folderId: 'bad', archive: true }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        archiveFolderMcp(actorId, {
          workspaceId: validUuid,
          folderId: secondUuid,
          archive: 'yes',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        archiveFolderMcp(actorId, {
          workspaceId: validUuid,
          folderId: secondUuid,
          archive: true,
          extra: true,
        }),
      /BAD_REQUEST:/,
    );
  });

  test('P13a feature spec write tools enforce non-blank text, positive version, idempotencyKey, and strict schemas before DB', async () => {
    await assert.rejects(
      () => createFeatureSpecMcp(actorId, { workspaceId: validUuid, title: '  ', idea: 'Idea' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => createFeatureSpecMcp(actorId, { workspaceId: validUuid, title: 'Feat', idea: '  ' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createFeatureSpecMcp(actorId, {
          workspaceId: validUuid,
          title: 'Feat',
          idea: 'Idea',
          releasedAt: '2026-12-18',
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        updateFeatureSpecSectionMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          section: 'invalid',
          version: 1,
          content: {},
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateFeatureSpecSectionMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          section: 'plan',
          version: 0,
          content: {},
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateFeatureSpecSectionMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          section: 'plan',
          version: 1,
          content: {},
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        answerSpecQuestionMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          questionId: 'bad',
          answer: 'Yes',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        answerSpecQuestionMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          questionId: thirdUuid,
          answer: '   ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        answerSpecQuestionMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          questionId: thirdUuid,
          answer: 'Yes',
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        applyFeatureSpecMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          version: 0,
          idempotencyKey: 'apply-1',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        applyFeatureSpecMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          version: 1,
          idempotencyKey: '   ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        applyFeatureSpecMcp(actorId, {
          workspaceId: validUuid,
          specId: secondUuid,
          version: 1,
          idempotencyKey: 'apply-1',
          qaDecision: 'approved',
        }),
      /BAD_REQUEST:/,
    );
  });

  test('P13a requirement & AC write tools enforce K6 delete ban, empty update guard, duplicate UUIDs, and strict schemas before DB', async () => {
    await assert.rejects(
      () => createRequirementMcp(actorId, { workspaceId: validUuid, title: '  ' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => createRequirementMcp(actorId, { workspaceId: validUuid, code: 'X', title: 'Req' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createRequirementMcp(actorId, {
          workspaceId: validUuid,
          title: 'Req',
          url: 'not-a-url',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createRequirementMcp(actorId, {
          workspaceId: validUuid,
          title: 'Req',
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => updateRequirementMcp(actorId, { workspaceId: validUuid, requirementId: secondUuid }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateRequirementMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          status: 'deleted',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateRequirementMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          title: 'Updated',
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        createAcceptanceCriterionMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          text: '  ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createAcceptanceCriterionMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          text: 'Criterion',
          sequence: 0,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createAcceptanceCriterionMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          text: 'Criterion',
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        updateAcceptanceCriterionMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          criterionId: thirdUuid,
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateAcceptanceCriterionMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          criterionId: thirdUuid,
          status: 'removed',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateAcceptanceCriterionMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          criterionId: thirdUuid,
          text: 'Valid',
          extra: true,
        }),
      /BAD_REQUEST:/,
    );

    // K6: bulk_correct_task_requirements rejects delete, confirmation, empty, and duplicate IDs
    await assert.rejects(
      () =>
        bulkCorrectTaskRequirementsMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          requirementIds: [],
          action: 'unlink',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        bulkCorrectTaskRequirementsMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          requirementIds: [thirdUuid, thirdUuid],
          action: 'deprecate',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        bulkCorrectTaskRequirementsMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          requirementIds: [thirdUuid],
          action: 'delete',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        bulkCorrectTaskRequirementsMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          requirementIds: [thirdUuid],
          action: 'unlink',
          confirmation: 'DELETE',
        }),
      /BAD_REQUEST:/,
    );
  });
});
