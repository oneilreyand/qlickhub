import { apiClient } from './apiClient';
import {
  Task,
  TaskStatus,
  TaskListResponse,
  TaskListQuery,
  CreateTaskInput,
  UpdateTaskInput,
  MoveTaskInput,
  CompleteTaskInput,
  TaskActivityListResponse,
  TaskCommentListResponse,
  CreateTaskCommentInput,
  UpdateTaskCommentInput,
  TaskComment,
  TaskAttachment,
  SubtaskAcceptanceChecksResponse,
  TaskAssignmentMutation,
  ReassignTaskInput,
  TaskBlocker,
  TaskRelation,
  CreateTaskRelationInput,
  CreateTaskBlockerInput,
  ResolveTaskBlockerInput,
} from '@qlick/contracts';

export const taskService = {
  async getTask(workspaceId: string, taskId: string): Promise<Task> {
    const res = await apiClient<{ data: Task }>(`/workspaces/${workspaceId}/tasks/${taskId}`);
    return res.data;
  },

  async deleteTask(workspaceId: string, taskId: string): Promise<{ success: boolean }> {
    const res = await apiClient<{ data: { success: boolean } }>(
      `/workspaces/${workspaceId}/tasks/${taskId}`,
      {
        method: 'DELETE',
      },
    );
    return res.data;
  },

  async updateTaskStatus(workspaceId: string, taskId: string, status: TaskStatus): Promise<Task> {
    const res = await apiClient<{ data: Task }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
    return res.data;
  },

  async listTasks(
    workspaceId: string,
    query?: Partial<Omit<TaskListQuery, 'workspaceId'>>,
  ): Promise<TaskListResponse> {
    const params: Record<string, string> = {};
    if (query) {
      if (query.folderId) params.folderId = query.folderId;
      if (query.includeDescendants !== undefined)
        params.includeDescendants = String(query.includeDescendants);
      if (query.unfiledOnly !== undefined) params.unfiledOnly = String(query.unfiledOnly);
      if (query.rootOnly !== undefined) params.rootOnly = String(query.rootOnly);
      if (query.myTasksOnly !== undefined) params.myTasksOnly = String(query.myTasksOnly);
      if (query.parentTaskId) params.parentTaskId = query.parentTaskId;
      if (query.includeSubtasks !== undefined)
        params.includeSubtasks = String(query.includeSubtasks);
      if (query.includeSubtaskSummary !== undefined)
        params.includeSubtaskSummary = String(query.includeSubtaskSummary);
      if (query.status) {
        params.status = Array.isArray(query.status) ? query.status.join(',') : query.status;
      }
      if (query.priority) {
        params.priority = Array.isArray(query.priority) ? query.priority.join(',') : query.priority;
      }
      if (query.assigneeId) params.assigneeId = query.assigneeId;
      if (query.datePreset) params.datePreset = query.datePreset;
      if (query.startDate) params.startDate = query.startDate;
      if (query.endDate) params.endDate = query.endDate;
      if (query.search) params.search = query.search;
      if (query.page) params.page = String(query.page);
      if (query.limit) params.limit = String(query.limit);
    }

    const res = await apiClient<{ data: TaskListResponse }>(`/workspaces/${workspaceId}/tasks`, {
      params,
    });
    return res.data;
  },

  async listSubtasks(
    workspaceId: string,
    parentTaskId: string,
    page = 1,
    limit = 50,
  ): Promise<TaskListResponse> {
    const res = await apiClient<{ data: TaskListResponse }>(
      `/workspaces/${workspaceId}/tasks/${parentTaskId}/subtasks`,
      { params: { page: String(page), limit: String(limit) } },
    );
    return res.data;
  },

  async createTask(
    workspaceId: string,
    input: Omit<CreateTaskInput, 'workspaceId'>,
  ): Promise<Task> {
    const res = await apiClient<{ data: Task }>(`/workspaces/${workspaceId}/tasks`, {
      method: 'POST',
      body: JSON.stringify({ ...input, workspaceId }),
    });
    return res.data;
  },

  async createSubtask(
    workspaceId: string,
    parentTaskId: string,
    input: Omit<CreateTaskInput, 'workspaceId' | 'parentTaskId'>,
  ): Promise<Task> {
    const res = await apiClient<{ data: Task }>(
      `/workspaces/${workspaceId}/tasks/${parentTaskId}/subtasks`,
      {
        method: 'POST',
        body: JSON.stringify({ ...input, workspaceId, parentTaskId }),
      },
    );
    return res.data;
  },

  async updateTask(workspaceId: string, taskId: string, input: UpdateTaskInput): Promise<Task> {
    const res = await apiClient<{ data: Task }>(`/workspaces/${workspaceId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  /** E2E-SDLC-FLOW P7: QA approves tested Developer subtasks and completes its QA subtask atomically. */
  async completeQaReview(
    workspaceId: string,
    qaSubtaskId: string,
    approveSubtaskIds: string[],
  ): Promise<{ qaSubtask: Task; approvedSubtasks: Task[] }> {
    const res = await apiClient<{ data: { qaSubtask: Task; approvedSubtasks: Task[] } }>(
      `/workspaces/${workspaceId}/tasks/${qaSubtaskId}/complete-qa-review`,
      { method: 'POST', body: JSON.stringify({ approveSubtaskIds }) },
    );
    return res.data;
  },

  /** ADR-038: Developer/QA claims a matching open subtask; 409 when taken or changed. */
  async claimTask(
    workspaceId: string,
    taskId: string,
    input: TaskAssignmentMutation,
  ): Promise<Task> {
    const res = await apiClient<{ data: Task }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/claim`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return res.data;
  },

  /** ADR-038: Planner returns an assigned subtask to the open queue; status is kept. */
  async releaseTask(
    workspaceId: string,
    taskId: string,
    input: TaskAssignmentMutation,
  ): Promise<Task> {
    const res = await apiClient<{ data: Task }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/release`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return res.data;
  },

  /** ADR-038: Planner assigns or moves a subtask to a matching member with a version check. */
  async reassignTask(workspaceId: string, taskId: string, input: ReassignTaskInput): Promise<Task> {
    const res = await apiClient<{ data: Task }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/reassign`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return res.data;
  },

  async moveTask(workspaceId: string, taskId: string, input: MoveTaskInput): Promise<Task> {
    const res = await apiClient<{ data: Task }>(`/workspaces/${workspaceId}/tasks/${taskId}/move`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    return res.data;
  },

  async completeTask(workspaceId: string, taskId: string, input: CompleteTaskInput): Promise<Task> {
    const res = await apiClient<{ data: Task }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/complete`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    return res.data;
  },

  async listTaskActivity(
    workspaceId: string,
    taskId: string,
    page = 1,
    limit = 50,
  ): Promise<TaskActivityListResponse> {
    const res = await apiClient<{ data: TaskActivityListResponse }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/activity`,
      { params: { page: String(page), limit: String(limit) } },
    );
    return res.data;
  },

  async listAcceptanceChecks(
    workspaceId: string,
    taskId: string,
  ): Promise<SubtaskAcceptanceChecksResponse> {
    const res = await apiClient<{ data: SubtaskAcceptanceChecksResponse }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/acceptance-checks`,
    );
    return res.data;
  },

  async setAcceptanceCheck(
    workspaceId: string,
    taskId: string,
    criterionId: string,
    checked: boolean,
  ): Promise<SubtaskAcceptanceChecksResponse> {
    const res = await apiClient<{ data: SubtaskAcceptanceChecksResponse }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/acceptance-checks/${criterionId}`,
      { method: 'PUT', body: JSON.stringify({ checked }) },
    );
    return res.data;
  },

  async listTaskComments(
    workspaceId: string,
    taskId: string,
    page = 1,
    limit = 50,
  ): Promise<TaskCommentListResponse> {
    const res = await apiClient<{ data: TaskCommentListResponse }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/comments`,
      { params: { page: String(page), limit: String(limit) } },
    );
    return res.data;
  },

  async createTaskComment(
    workspaceId: string,
    taskId: string,
    input: CreateTaskCommentInput,
  ): Promise<TaskComment> {
    const res = await apiClient<{ data: TaskComment }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/comments`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    return res.data;
  },

  async updateTaskComment(
    workspaceId: string,
    taskId: string,
    commentId: string,
    input: UpdateTaskCommentInput,
  ): Promise<TaskComment> {
    const res = await apiClient<{ data: TaskComment }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/comments/${commentId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    );
    return res.data;
  },

  async deleteTaskComment(
    workspaceId: string,
    taskId: string,
    commentId: string,
  ): Promise<TaskComment> {
    const res = await apiClient<{ data: TaskComment }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/comments/${commentId}`,
      {
        method: 'DELETE',
      },
    );
    return res.data;
  },

  async listTaskAttachments(workspaceId: string, taskId: string): Promise<TaskAttachment[]> {
    const res = await apiClient<{ attachments: TaskAttachment[] }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/attachments`,
    );
    return res.attachments || [];
  },

  getAttachmentDownloadUrl(workspaceId: string, taskId: string, attachmentId: string): string {
    const base =
      (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL || '/v1';
    return `${base}/workspaces/${workspaceId}/tasks/${taskId}/attachments/${attachmentId}/download`;
  },

  /** MY-WORK-REPORT P4 (ADR-047): relations of a task, possibly across Workspaces. */
  async listTaskRelations(workspaceId: string, taskId: string): Promise<TaskRelation[]> {
    const res = await apiClient<{ data: TaskRelation[] }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/relations`,
    );
    return res.data;
  },

  async createTaskRelation(
    workspaceId: string,
    taskId: string,
    input: CreateTaskRelationInput,
  ): Promise<TaskRelation> {
    const res = await apiClient<{ data: TaskRelation }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/relations`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return res.data;
  },

  async deleteTaskRelation(workspaceId: string, taskId: string, relationId: string) {
    await apiClient(`/workspaces/${workspaceId}/tasks/${taskId}/relations/${relationId}`, {
      method: 'DELETE',
    });
  },

  async listTaskBlockers(workspaceId: string, taskId: string): Promise<TaskBlocker[]> {
    const res = await apiClient<{ data: TaskBlocker[] }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/blockers`,
    );
    return res.data;
  },

  async openTaskBlocker(
    workspaceId: string,
    taskId: string,
    input: CreateTaskBlockerInput,
  ): Promise<TaskBlocker> {
    const res = await apiClient<{ data: TaskBlocker }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/blockers`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return res.data;
  },

  async resolveTaskBlocker(
    workspaceId: string,
    taskId: string,
    blockerId: string,
    input: ResolveTaskBlockerInput = {},
  ): Promise<TaskBlocker> {
    const res = await apiClient<{ data: TaskBlocker }>(
      `/workspaces/${workspaceId}/tasks/${taskId}/blockers/${blockerId}/resolve`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return res.data;
  },
};
