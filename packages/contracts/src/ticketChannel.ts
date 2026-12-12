import { z } from 'zod';

/** USER-TICKETS: where an end-user complaint came in. Shared by tickets and the Bug summary. */
export const TicketChannelSchema = z.enum(['whatsapp', 'email', 'phone', 'in_app', 'other']);
export type TicketChannel = z.infer<typeof TicketChannelSchema>;
