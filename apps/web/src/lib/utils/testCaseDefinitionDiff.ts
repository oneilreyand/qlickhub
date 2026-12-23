import type { UpdateTestCaseInput } from '@qlick/contracts';
import type { TestCaseEditorValues } from '../../components/ui/organisms/myTasks/TestCaseEditor';

export type TestCaseDefinitionPatch = Pick<
  UpdateTestCaseInput,
  | 'title'
  | 'scenarioKind'
  | 'priority'
  | 'criticalRisk'
  | 'preconditions'
  | 'testData'
  | 'steps'
  | 'expectedResult'
  | 'description'
>;

/** Only the fields that changed, so an unchanged save does not create a revision. */
export function diffTestCaseDefinition(
  before: TestCaseEditorValues,
  after: TestCaseEditorValues,
): TestCaseDefinitionPatch {
  const patch: TestCaseDefinitionPatch = {};
  if (after.title !== before.title) patch.title = after.title;
  if (after.scenarioKind !== before.scenarioKind) patch.scenarioKind = after.scenarioKind;
  if (after.priority !== before.priority) patch.priority = after.priority;
  if (after.criticalRisk !== before.criticalRisk) patch.criticalRisk = after.criticalRisk;
  if (after.preconditions !== before.preconditions.trim())
    patch.preconditions = after.preconditions || null;
  if (after.testData !== before.testData.trim()) patch.testData = after.testData || null;
  if (after.expectedResult !== before.expectedResult.trim())
    patch.expectedResult = after.expectedResult || null;
  if (after.notes !== before.notes.trim()) patch.description = after.notes || null;
  const beforeSteps = before.steps.map((step) => step.trim()).filter(Boolean);
  if (
    after.steps.length !== beforeSteps.length ||
    after.steps.some((step, index) => step !== beforeSteps[index])
  ) {
    patch.steps = after.steps;
  }
  return patch;
}
