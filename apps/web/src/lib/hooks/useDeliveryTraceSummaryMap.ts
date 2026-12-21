import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DeliveryTraceSummaryData } from '@qlick/contracts';
import { traceabilityService } from '../api/traceabilityService';

const DELIVERY_TRACE_BATCH_SIZE = 100;

export interface DeliveryTraceSummaryViewState {
  trace: DeliveryTraceSummaryData | null;
  isLoading: boolean;
  error: string | null;
  permissionDenied: boolean;
}

export type DeliveryTraceSummaryStateMap = Record<string, DeliveryTraceSummaryViewState>;

export function useDeliveryTraceSummaryMap(
  workspaceId: string | undefined,
  featureTaskIds: string[],
) {
  const featureTaskIdsKey = [...new Set(featureTaskIds.filter(Boolean))].sort().join(',');
  const normalizedFeatureTaskIds = useMemo(
    () => (featureTaskIdsKey ? featureTaskIdsKey.split(',') : []),
    [featureTaskIdsKey],
  );
  const [stateByTaskId, setStateByTaskId] = useState<DeliveryTraceSummaryStateMap>({});
  const [reloadToken, setReloadToken] = useState(0);
  const requestIdRef = useRef(0);

  const reload = useCallback(() => setReloadToken((current) => current + 1), []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    if (!workspaceId || normalizedFeatureTaskIds.length === 0) {
      setStateByTaskId({});
      return;
    }

    setStateByTaskId(
      Object.fromEntries(
        normalizedFeatureTaskIds.map((featureTaskId) => [
          featureTaskId,
          {
            trace: null,
            isLoading: true,
            error: null,
            permissionDenied: false,
          },
        ]),
      ),
    );

    const batches: string[][] = [];
    for (
      let index = 0;
      index < normalizedFeatureTaskIds.length;
      index += DELIVERY_TRACE_BATCH_SIZE
    ) {
      batches.push(normalizedFeatureTaskIds.slice(index, index + DELIVERY_TRACE_BATCH_SIZE));
    }

    void Promise.all(
      batches.map((batch) =>
        traceabilityService.listWorkspaceDeliveryTraceSummaries(workspaceId, batch),
      ),
    )
      .then((responses) => {
        if (requestId !== requestIdRef.current) return;
        const itemByFeatureId = new Map(
          responses.flatMap((response) => response.items).map((item) => [item.featureTaskId, item]),
        );
        setStateByTaskId(
          Object.fromEntries(
            normalizedFeatureTaskIds.map((featureTaskId) => {
              const item = itemByFeatureId.get(featureTaskId);
              if (item && item.status === 'ok' && item.structural && item.execution) {
                return [
                  featureTaskId,
                  {
                    trace: {
                      structural: item.structural,
                      execution: item.execution,
                    },
                    isLoading: false,
                    error: null,
                    permissionDenied: false,
                  },
                ];
              }
              if (item?.status === 'forbidden') {
                return [
                  featureTaskId,
                  {
                    trace: null,
                    isLoading: false,
                    error: null,
                    permissionDenied: true,
                  },
                ];
              }
              return [
                featureTaskId,
                {
                  trace: null,
                  isLoading: false,
                  error: 'Jejak delivery tidak tersedia',
                  permissionDenied: false,
                },
              ];
            }),
          ),
        );
      })
      .catch((error: unknown) => {
        if (requestId !== requestIdRef.current) return;
        const status =
          typeof error === 'object' && error !== null && 'status' in error
            ? Number(error.status)
            : undefined;
        setStateByTaskId(
          Object.fromEntries(
            normalizedFeatureTaskIds.map((featureTaskId) => [
              featureTaskId,
              {
                trace: null,
                isLoading: false,
                error:
                  status === 403
                    ? null
                    : error instanceof Error
                      ? error.message
                      : 'Jejak delivery tidak tersedia',
                permissionDenied: status === 403,
              },
            ]),
          ),
        );
      });

    return () => {
      requestIdRef.current += 1;
    };
  }, [normalizedFeatureTaskIds, reloadToken, workspaceId]);

  return { stateByTaskId, reload };
}
