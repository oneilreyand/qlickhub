import { Router } from 'express';
import { authenticate } from '../../http/middleware/authenticate.js';
import { requireWorkspaceMember } from '../../policies/workspacePolicy.js';
import {
  addTicketNote,
  changeTicketStatus,
  createTicket,
  getTicket,
  linkTicketBug,
  listTickets,
  ticketToBug,
} from './ticketController.js';

/**
 * USER-TICKETS TK-P1 (ADR-049): the only routes a `support` member may use. Developers and PO
 * are refused here; reporter data never leaves this module.
 */
export const ticketRoutes = Router();
const ticketReaders = requireWorkspaceMember(['owner', 'admin', 'qa', 'support']);
/** TK-P2 (AC-5.3): Support records and follows tickets but does not open Bugs. */
const bugLinkers = requireWorkspaceMember(['owner', 'admin', 'qa']);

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
ticketRoutes.post(
  '/workspaces/:workspaceId/tickets/:number/to-bug',
  authenticate,
  bugLinkers,
  ticketToBug,
);
ticketRoutes.post(
  '/workspaces/:workspaceId/tickets/:number/link-bug',
  authenticate,
  bugLinkers,
  linkTicketBug,
);
ticketRoutes.post(
  '/workspaces/:workspaceId/tickets/:number/notes',
  authenticate,
  ticketReaders,
  addTicketNote,
);
