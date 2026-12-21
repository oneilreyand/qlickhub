import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeliveryTraceSummaryData } from '@qlick/contracts';
import { useDeliveryTraceSummaryMap } from '../useDeliveryTraceSummaryMap';

const traceabilityServiceMocks = vi.hoisted(() => ({
  listWorkspaceDeliveryTraceSummaries: vi.fn(),
}));

vi.mock('../../api/traceabilityService', () => ({
  traceabilityService: traceabilityServiceMocks,
}));

const workspaceId = '20000000-0000-4000-8000-000000000001';
const featureA = '10000000-0000-4000-8000-000000000001';
const featureB = '10000000-0000-4000-8000-000000000002';
const featureC = '10000000-0000-4000-8000-000000000003';

const summaryFixture = (): DeliveryTraceSummaryData => ({
  structural: {
    totalRequirements: 2,
    totalFeatureSubtasks: 2,
    linkedImplementingSubtasks: 2,
    unlinkedSubtasks: 0,
    requirementsWithImplementingSubtasks: 2,
    requirementsWithTestCases: 2,
    fullyCoveredRequirements: 2,
    missingImplementationRequirements: 0,
    missingTestCaseRequirements: 0,
    coveragePercent: 100,
  },
  execution: {
    totalTestCases: 2,
    executedTestCases: 2,
    passedTestCases: 2,
    failedTestCases: 0,
    pendingTestCases: 0,
    skippedTestCases: 0,
    passRatePercent: 100,
  },
});

describe('useDeliveryTraceSummaryMap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deduplicates one batch request and maps ok, forbidden, and not_found statuses per Feature', async () => {
    traceabilityServiceMocks.listWorkspaceDeliveryTraceSummaries.mockResolvedValue({
      workspaceId,
      items: [
        {
          featureTaskId: featureA,
          status: 'ok',
          ...summaryFixture(),
        },
        {
          featureTaskId: featureB,
          status: 'forbidden',
          structural: null,
          execution: null,
        },
        {
          featureTaskId: featureC,
          status: 'not_found',
          structural: null,
          execution: null,
        },
      ],
    });

    const { result } = renderHook(() =>
      useDeliveryTraceSummaryMap(workspaceId, [featureC, featureA, featureA, featureB]),
    );

    await waitFor(() => expect(result.current.stateByTaskId[featureA]?.isLoading).toBe(false));
    expect(traceabilityServiceMocks.listWorkspaceDeliveryTraceSummaries).toHaveBeenCalledTimes(1);
    expect(traceabilityServiceMocks.listWorkspaceDeliveryTraceSummaries).toHaveBeenCalledWith(
      workspaceId,
      [featureA, featureB, featureC],
    );
    expect(result.current.stateByTaskId[featureA]?.trace?.structural.fullyCoveredRequirements).toBe(
      2,
    );
    expect(result.current.stateByTaskId[featureB]?.permissionDenied).toBe(true);
    expect(result.current.stateByTaskId[featureB]?.error).toBeNull();
    expect(result.current.stateByTaskId[featureC]?.error).toBe('Jejak delivery tidak tersedia');
  });

  it('maps HTTP 403 rejection to permissionDenied for every requested Feature', async () => {
    traceabilityServiceMocks.listWorkspaceDeliveryTraceSummaries.mockRejectedValue({
      status: 403,
    });

    const { result } = renderHook(() => useDeliveryTraceSummaryMap(workspaceId, [featureA]));

    await waitFor(() =>
      expect(result.current.stateByTaskId[featureA]?.permissionDenied).toBe(true),
    );
    expect(result.current.stateByTaskId[featureA]?.error).toBeNull();
  });

  it('splits more than 100 Features into bounded batch requests', async () => {
    const featureTaskIds = Array.from(
      { length: 101 },
      (_, index) => `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    );
    traceabilityServiceMocks.listWorkspaceDeliveryTraceSummaries.mockImplementation(
      async (_workspaceId: string, batch: string[]) => ({
        workspaceId,
        items: batch.map((featureTaskId) => ({
          featureTaskId,
          status: 'ok',
          ...summaryFixture(),
        })),
      }),
    );

    const { result } = renderHook(() => useDeliveryTraceSummaryMap(workspaceId, featureTaskIds));

    await waitFor(() =>
      expect(result.current.stateByTaskId[featureTaskIds[100]]?.isLoading).toBe(false),
    );
    expect(traceabilityServiceMocks.listWorkspaceDeliveryTraceSummaries).toHaveBeenCalledTimes(2);
    expect(
      traceabilityServiceMocks.listWorkspaceDeliveryTraceSummaries.mock.calls[0][1],
    ).toHaveLength(100);
    expect(
      traceabilityServiceMocks.listWorkspaceDeliveryTraceSummaries.mock.calls[1][1],
    ).toHaveLength(1);
  });
});
