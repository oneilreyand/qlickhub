import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import { changeTicketStatus, createTicket, getTicket, listTickets } from './ticketController.js';

/**
 * USER-TICKETS TK-P1 (ADR-049): the only routes a `support` member may use. Developers and PO
 * are refused here; reporter data never leaves this module.
 */
export const ticketRoutes = Router();
const ticketReaders = requireWorkspaceMember(['owner', 'admin', 'qa', 'support']);

ticketRoutes.get('/workspaces/:workspaceId/tickets', authenticate, ticketReaders, listTickets);
ticketRoutes.post('/workspaces/:workspaceId/tickets', authenticate, ticketReaders, createTicket);
ticketRoutes.get(
  '/workspaces/:workspaceId/tickets/:number',
  authenticate,
  ticketReaders,
  getTicket,
);
ticketRoutes.post(
  '/workspaces/:workspaceId/tickets/:number/status',
  authenticate,
  ticketReaders,
  changeTicketStatus,
);
