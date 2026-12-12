import type {
  AddTicketNoteInput,
  ChangeTicketStatusInput,
  LinkTicketBugInput,
  TicketToBugInput,
  CreateTicketInput,
  ListTicketsQuery,
  TicketDetail,
  TicketListResponse,
} from '@qlick/contracts';
import { apiClient } from './apiClient';

/** USER-TICKETS TK-P1–P3: ticket endpoints (Support, QA, Owner, Admin only). */
export const ticketService = {
  async listTickets(
    workspaceId: string,
    query: Partial<ListTicketsQuery> = {},
  ): Promise<TicketListResponse> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
    }
    const search = params.toString();
    return apiClient<TicketListResponse>(
      `/workspaces/${workspaceId}/tickets${search ? `?${search}` : ''}`,
    );
  },

  async getTicket(workspaceId: string, number: number): Promise<TicketDetail> {
    const response = await apiClient<{ ticket: TicketDetail }>(
      `/workspaces/${workspaceId}/tickets/${number}`,
    );
    return response.ticket;
  },

  async createTicket(workspaceId: string, input: CreateTicketInput): Promise<TicketDetail> {
    const response = await apiClient<{ ticket: TicketDetail }>(
      `/workspaces/${workspaceId}/tickets`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.ticket;
  },

  async changeStatus(
    workspaceId: string,
    number: number,
    input: ChangeTicketStatusInput,
  ): Promise<TicketDetail> {
    const response = await apiClient<{ ticket: TicketDetail }>(
      `/workspaces/${workspaceId}/tickets/${number}/status`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.ticket;
  },

  /** TK-P2 (AC-5.1): QA/Owner/Admin only. */
  async toBug(workspaceId: string, number: number, input: TicketToBugInput): Promise<TicketDetail> {
    const response = await apiClient<{ ticket: TicketDetail }>(
      `/workspaces/${workspaceId}/tickets/${number}/to-bug`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.ticket;
  },

  /** TK-P2 (AC-5.2): QA/Owner/Admin only. */
  async linkBug(
    workspaceId: string,
    number: number,
    input: LinkTicketBugInput,
  ): Promise<TicketDetail> {
    const response = await apiClient<{ ticket: TicketDetail }>(
      `/workspaces/${workspaceId}/tickets/${number}/link-bug`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.ticket;
  },

  /** TK-P3 (AC-6.1). */
  async addNote(
    workspaceId: string,
    number: number,
    input: AddTicketNoteInput,
  ): Promise<TicketDetail> {
    const response = await apiClient<{ ticket: TicketDetail }>(
      `/workspaces/${workspaceId}/tickets/${number}/notes`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return response.ticket;
  },
};
