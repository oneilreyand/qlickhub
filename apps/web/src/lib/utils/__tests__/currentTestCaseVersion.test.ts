import { describe, expect, it } from 'vitest';
import type { TestCaseVersionCoverageSummary } from '@qlick/contracts';
import { currentTestCaseVersion } from '../currentTestCaseVersion';

const version = (id: string, lifecycleStatus: string) =>
  ({ id, lifecycleStatus }) as TestCaseVersionCoverageSummary;

describe('currentTestCaseVersion', () => {
  it('uses the active revision of an active Test Case', () => {
    expect(
      currentTestCaseVersion('active', [version('v3', 'draft'), version('v2', 'active')])?.id,
    ).toBe('v2');
  });

  it('uses the newest revision of a draft, even when an older one is still active', () => {
    expect(
      currentTestCaseVersion('draft', [version('v3', 'draft'), version('v2', 'active')])?.id,
    ).toBe('v3');
  });

  it('returns null when there is no revision', () => {
    expect(currentTestCaseVersion('draft', [])).toBeNull();
  });
});
