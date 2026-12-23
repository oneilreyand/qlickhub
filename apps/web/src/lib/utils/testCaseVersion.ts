import type { TestCase, TestCaseVersionCoverageSummary } from '@qlick/contracts';

/**
 * Revisi yang berlaku untuk Test Case ini. `versions` urut dari yang terbaru. Test Case yang
 * dikembalikan ke draf masih menyimpan revisi aktif lama, jadi draf memakai revisi terbaru.
 */
export function currentTestCaseVersion(
  status: TestCase['status'],
  versions: TestCaseVersionCoverageSummary[],
): TestCaseVersionCoverageSummary | null {
  const active =
    status === 'active' ? versions.find((version) => version.lifecycleStatus === 'active') : null;
  return active ?? versions[0] ?? null;
}
