import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { BugWithContext } from '@qlick/contracts';
import { ReportBugPanel, type ReportBugDraft } from '../ReportBugPanel';
import { bugService } from '../../../../lib/api/bugService';
import { getBugWorkPath } from '../../../../lib/utils/taskRoutes';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { selectCurrentUserId } from '../../../../store/authSlice';
import { enqueueSnackbar } from '../../../../store/uiSlice';

/**
 * BUG-SOURCES BI-P1: loads the findings the current Developer logged on a Feature and logs new
 * ones as `dev_finding`. Authorization (AUTH-013) and the `needs_triage` status come from the API.
 */
export const ReportBugSection: React.FC<{
  workspaceId: string;
  featureTaskId: string;
  featureTitle: string;
}> = ({ workspaceId, featureTaskId, featureTitle }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const currentUserId = useAppSelector(selectCurrentUserId);
  const [findings, setFindings] = useState<BugWithContext[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const bugs = await bugService.listBugs(workspaceId, {
        featureTaskId,
        source: 'dev_finding',
      });
      setFindings(bugs.filter((bug) => bug.createdBy === currentUserId));
    } catch (err) {
      setFindings(null);
      setError(err instanceof Error ? err.message : 'Temuan gagal dimuat.');
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId, featureTaskId, currentUserId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (draft: ReportBugDraft) => {
    setIsSaving(true);
    try {
      await bugService.createBug(workspaceId, {
        featureTaskId,
        source: 'dev_finding',
        title: draft.title,
        reproductionDetails: draft.reproductionDetails,
        environment: draft.environment,
        severity: draft.severity,
      });
      dispatch(enqueueSnackbar('Bug dicatat dan menunggu triase QA.', 'success'));
      await load();
      return true;
    } catch (err) {
      dispatch(enqueueSnackbar(err instanceof Error ? err.message : 'Bug gagal dicatat.', 'error'));
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ReportBugPanel
      featureTitle={featureTitle}
      findings={findings}
      isLoading={isLoading}
      error={error}
      isSaving={isSaving}
      onRetry={() => void load()}
      onSubmit={handleSubmit}
      onOpenBug={(bugId) => navigate(getBugWorkPath(bugId))}
    />
  );
};
