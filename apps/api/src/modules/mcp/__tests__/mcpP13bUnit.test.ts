import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  getDeliveryTraceMcp,
  getProductBriefMcp,
  getQaDocumentMcp,
  getWorkspaceTraceabilityMcp,
  listQaDocumentsMcp,
  listRequirementTestCasesMcp,
} from '../mcpReadService.js';
import {
  addQaDocumentVersionMcp,
  createQaDocumentMcp,
  createRequirementTestCaseMcp,
  updateProductBriefMcp,
  updateRequirementTestCaseMcp,
} from '../mcpWriteService.js';

const validUuid = '00000000-0000-4000-8000-000000000001';
const secondUuid = '00000000-0000-4000-8000-000000000002';
const actorId = '00000000-0000-4000-8000-000000000003';

describe('MCP P13b Product Brief, QA Documents & Traceability input validation (no database)', () => {
  test('P13b read tools reject malformed UUIDs and extra fields before DB', async () => {
    for (const fn of [getProductBriefMcp, getDeliveryTraceMcp]) {
      await assert.rejects(() => fn(actorId, { workspaceId: 'bad', taskId: secondUuid }), /BAD_REQUEST:/);
      await assert.rejects(() => fn(actorId, { workspaceId: validUuid, taskId: 'bad' }), /BAD_REQUEST:/);
      await assert.rejects(
        () => fn(actorId, { workspaceId: validUuid, taskId: secondUuid, extra: true }),
        /BAD_REQUEST:/,
      );
    }

    await assert.rejects(() => listQaDocumentsMcp(actorId, { workspaceId: 'bad' }), /BAD_REQUEST:/);
    await assert.rejects(
      () => listQaDocumentsMcp(actorId, { workspaceId: validUuid, folderId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => listQaDocumentsMcp(actorId, { workspaceId: validUuid, extra: 1 }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => getQaDocumentMcp(actorId, { workspaceId: validUuid, documentId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getQaDocumentMcp(actorId, { workspaceId: validUuid, documentId: secondUuid, extra: 1 }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => getWorkspaceTraceabilityMcp(actorId, { workspaceId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () => getWorkspaceTraceabilityMcp(actorId, { workspaceId: validUuid, extra: true }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () => listRequirementTestCasesMcp(actorId, { workspaceId: validUuid, requirementId: 'bad' }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        listRequirementTestCasesMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          extra: 'x',
        }),
      /BAD_REQUEST:/,
    );
  });

  test('P13b write tools reject whitespace/invalid enums, product_brief docType, extra fields, and AI-021 fields before DB', async () => {
    await assert.rejects(
      () =>
        updateProductBriefMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          title: '  ',
          contentMarkdown: '# Brief',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateProductBriefMcp(actorId, {
          workspaceId: validUuid,
          taskId: secondUuid,
          title: 'Brief',
          contentMarkdown: '# Brief',
          kpi: 1,
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        createQaDocumentMcp(actorId, {
          workspaceId: validUuid,
          title: '  ',
          contentMarkdown: '# Plan',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createQaDocumentMcp(actorId, {
          workspaceId: validUuid,
          title: 'Brief Attempt',
          docType: 'product_brief',
          contentMarkdown: '# Brief',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createQaDocumentMcp(actorId, {
          workspaceId: validUuid,
          title: 'Plan',
          contentMarkdown: '   ',
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        addQaDocumentVersionMcp(actorId, {
          workspaceId: validUuid,
          documentId: secondUuid,
          contentMarkdown: '   ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        addQaDocumentVersionMcp(actorId, {
          workspaceId: validUuid,
          documentId: secondUuid,
          contentMarkdown: '# V2',
          releasedAt: '2026-12-19',
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        createRequirementTestCaseMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          title: '  ',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        createRequirementTestCaseMcp(actorId, {
          workspaceId: validUuid,
          requirementId: secondUuid,
          title: 'TC 1',
          testType: 'chaos',
        }),
      /BAD_REQUEST:/,
    );

    await assert.rejects(
      () =>
        updateRequirementTestCaseMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: secondUuid,
          status: 'unknown',
        }),
      /BAD_REQUEST:/,
    );
    await assert.rejects(
      () =>
        updateRequirementTestCaseMcp(actorId, {
          workspaceId: validUuid,
          testCaseId: secondUuid,
          status: 'passed',
          qaDecision: 'approved',
        }),
      /BAD_REQUEST:/,
    );
  });
});
