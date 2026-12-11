import { z } from 'zod';
import { BugSeveritySchema } from './bug.js';

/** USER-TICKETS (ADR-049): end-user complaints recorded by Support, QA, Owner, or Admin. */

export const TicketChannelSchema = z.enum(['whatsapp', 'email', 'phone', 'in_app', 'other']);
export type TicketChannel = z.infer<typeof TicketChannelSchema>;

export const TicketStatusSchema = z.enum([
  'new',
  'in_review',
  'waiting_on_user',
  'in_progress',
  'resolved',
  'closed',
]);
export type TicketStatus = z.infer<typeof TicketStatusSchema>;

/** Statuses that count as open work ("Terbuka" tab). */
export const OPEN_TICKET_STATUSES: readonly TicketStatus[] = [
  'new',
  'in_review',
  'waiting_on_user',
  'in_progress',
];

const NonBlank = (max: number) => z.string().trim().min(1).max(max);

export const TicketSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  number: z.number().int().positive(),
  title: z.string(),
  description: z.string(),
  severity: BugSeveritySchema,
  channel: TicketChannelSchema,
  receivedAt: z.string().datetime(),
  /** Reporter data: only Support, QA, Owner, and Admin ever receive tickets (ADR-049). */
  reporterName: z.string(),
  customerRef: z.string().nullable(),
  status: TicketStatusSchema,
  closeReason: z.string().nullable(),
  createdBy: z.object({ id: z.string().uuid(), name: z.string() }),
  linkedBugCount: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Ticket = z.infer<typeof TicketSchema>;

export const TicketEventTypeSchema = z.enum([
  'created',
  'status_changed',
  'note',
  'reply',
  'linked_bug',
  'unlinked_bug',
]);
export type TicketEventType = z.infer<typeof TicketEventTypeSchema>;

export const TicketEventSchema = z.object({
  id: z.string().uuid(),
  type: TicketEventTypeSchema,
  actor: z.object({ id: z.string().uuid(), name: z.string() }),
  payload: z.record(z.unknown()),
  createdAt: z.string().datetime(),
});
export type TicketEvent = z.infer<typeof TicketEventSchema>;

export const TicketDetailSchema = TicketSchema.extend({
  events: z.array(TicketEventSchema),
  /** Next statuses the server accepts from the current one (AC-4.1). */
  allowedNextStatuses: z.array(TicketStatusSchema),
});
export type TicketDetail = z.infer<typeof TicketDetailSchema>;

export const CreateTicketSchema = z.object({
  title: NonBlank(255),
  description: NonBlank(20000),
  severity: BugSeveritySchema,
  channel: TicketChannelSchema,
  receivedAt: z.string().datetime(),
  reporterName: NonBlank(255),
  customerRef: NonBlank(255).nullable().optional(),
});
export type CreateTicketInput = z.infer<typeof CreateTicketSchema>;

export const ListTicketsQuerySchema = z.object({
  view: z.enum(['open', 'all']).default('open'),
  status: TicketStatusSchema.optional(),
  severity: BugSeveritySchema.optional(),
  channel: TicketChannelSchema.optional(),
  q: z.string().trim().max(200).optional(),
});
export type ListTicketsQuery = z.infer<typeof ListTicketsQuerySchema>;

export const TicketListResponseSchema = z.object({
  tickets: z.array(TicketSchema),
  counts: z.object({ open: z.number().int().min(0), all: z.number().int().min(0) }),
});
export type TicketListResponse = z.infer<typeof TicketListResponseSchema>;

export const ChangeTicketStatusSchema = z
  .object({
    status: TicketStatusSchema,
    closeReason: NonBlank(2000).optional(),
  })
  .refine((input) => input.status !== 'closed' || Boolean(input.closeReason), {
    message: 'A reason is required to close a ticket.',
    path: ['closeReason'],
  });
export type ChangeTicketStatusInput = z.infer<typeof ChangeTicketStatusSchema>;
