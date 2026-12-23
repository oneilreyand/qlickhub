import type { TestCase, TestCaseVersionCoverageSummary } from '@qlick/contracts';

/**
 * The revision that is in force for a Test Case. `versions` is newest first (API order). A Test
 * Case sent back to draft still has its old active revision, so only an active one may use it.
 */
export function currentTestCaseVersion(
  status: TestCase['status'],
  versions: TestCaseVersionCoverageSummary[],
): TestCaseVersionCoverageSummary | null {
  const active =
    status === 'active' ? versions.find((item) => item.lifecycleStatus === 'active') : undefined;
  return active ?? versions[0] ?? null;
}
