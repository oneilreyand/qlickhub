import {
  FeatureReadinessBaselineModel,
  QaDocumentModel,
  QaDocumentVersionModel,
  QaTestCycleModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionModel,
  TestResultModel,
  TestRunModel,
} from '../../../db/models/index.js';

/**
 * Test support: persists QA Test Cases with a revision, Requirement links and, when a result is
 * given, a completed scoped Test Run for one Feature.
 */
export async function createTestCaseFixture(scope: {
  workspaceId: string;
  featureTaskId: string;
  qaSubtaskId: string;
  actorId: string;
}) {
  const { workspaceId, featureTaskId, qaSubtaskId, actorId } = scope;
  const brief = await QaDocumentModel.create({
    workspaceId,
    title: 'Fixture brief',
    docType: 'product_brief',
    status: 'approved',
    createdBy: actorId,
    ownerId: actorId,
    currentVersion: 1,
  } as never);
  const briefVersion = await QaDocumentVersionModel.create({
    workspaceId,
    documentId: brief.id,
    version: 1,
    title: brief.title,
    contentMarkdown: 'Fixture brief.',
    createdBy: actorId,
  } as never);
  const baseline = await FeatureReadinessBaselineModel.create({
    workspaceId,
    featureTaskId,
    sequence: 1,
    productBriefVersionId: briefVersion.id,
    snapshot: { schemaVersion: 1, integrationFixture: true },
    establishedBy: actorId,
  } as never);
  const cycle = await QaTestCycleModel.create({
    workspaceId,
    featureTaskId,
    qaSubtaskId,
    readinessBaselineId: baseline.id,
    candidateFingerprint: 'candidate:fixture',
    build: 'build-1',
    environment: 'staging',
    status: 'in_progress',
    ownerQaId: actorId,
  } as never);

  return async (input: {
    title: string;
    requirementIds: string[];
    testType?: 'manual' | 'e2e' | 'integration' | 'unit';
    status?: 'active' | 'draft';
    result?: 'passed' | 'failed' | 'blocked' | 'skipped';
  }): Promise<TestCaseModel> => {
    const status = input.status ?? 'active';
    const testCase = await TestCaseModel.create({
      workspaceId,
      title: input.title,
      status,
      testType: input.testType ?? 'manual',
      priority: 'medium',
      steps: ['Open checkout'],
      expectedResult: 'Checkout opens',
      createdBy: actorId,
    });
    const version = await TestCaseVersionModel.create({
      workspaceId,
      testCaseId: testCase.id,
      revision: 1,
      lifecycleStatus: status,
      definitionSnapshot: { title: input.title, requirementIds: input.requirementIds },
      authoredBy: actorId,
      publishedBy: status === 'active' ? actorId : null,
      publishedAt: status === 'active' ? new Date() : null,
      origin: 'native_revision',
    } as never);
    await TestCaseRequirementModel.bulkCreate(
      input.requirementIds.map((requirementId) => ({
        workspaceId,
        testCaseId: testCase.id,
        requirementId,
        linkedBy: actorId,
      })),
    );
    if (input.result) {
      const run = await TestRunModel.create({
        workspaceId,
        featureTaskId,
        qaSubtaskId,
        testCycleId: cycle.id,
        testCaseId: testCase.id,
        testCaseVersionId: version.id,
        readinessBaselineId: baseline.id,
        candidateFingerprint: cycle.candidateFingerprint,
        build: 'build-1',
        environment: 'staging',
        status: 'completed',
        executorId: actorId,
        completedAt: new Date(),
      });
      await TestResultModel.create({
        workspaceId,
        testRunId: run.id,
        status: input.result,
        executorId: actorId,
        actualResult: `Result ${input.result}`,
      });
    }
    return testCase;
  };
}
