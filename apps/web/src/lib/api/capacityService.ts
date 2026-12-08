import {
  AssignmentConflictPreviewInputSchema,
  AssignmentConflictPreviewResponseSchema,
  type AssignmentConflictPreviewInput,
  type AssignmentConflictPreviewResponse,
} from '@qlick/contracts';
import { apiClient } from './apiClient';

// The Team Capacity Timeline UI was removed with the Laporan page (LEADER-PIPELINE-HUB P2);
// leaders read team load from GET /v1/leader/pipeline. The backend timeline endpoint remains.
export const capacityService = {
  async previewAssignmentConflict(
    workspaceId: string,
    input: AssignmentConflictPreviewInput,
  ): Promise<AssignmentConflictPreviewResponse> {
    const validatedInput = AssignmentConflictPreviewInputSchema.parse(input);
    const response = await apiClient<unknown>(
      `/workspaces/${workspaceId}/capacity/assignment-preview`,
      {
        method: 'POST',
        body: JSON.stringify(validatedInput),
      },
    );
    return AssignmentConflictPreviewResponseSchema.parse(response);
  },
};
