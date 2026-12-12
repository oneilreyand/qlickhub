import type { Response } from 'express';
import { z } from 'zod';
import {
  AddTicketNoteSchema,
  ChangeTicketStatusSchema,
  LinkTicketBugSchema,
  TicketToBugSchema,
  CreateTicketSchema,
  ListTicketsQuerySchema,
} from '@qlick/contracts';
import type { AuthenticatedRequest } from '../../http/middleware/authenticate.js';
import { sendProblemDetails } from '../../http/problemDetails.js';
import { ticketService } from './ticketService.js';

const NumberParam = z.coerce.number().int().positive();

export async function listTickets(req: AuthenticatedRequest, res: Response) {
  try {
    const query = ListTicketsQuerySchema.parse(req.query);
    return res
      .status(200)
      .json(await ticketService.listTickets(req.user!.userId, req.params.workspaceId, query));
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function getTicket(req: AuthenticatedRequest, res: Response) {
  try {
    const ticket = await ticketService.getTicket(
      req.user!.userId,
      req.params.workspaceId,
      NumberParam.parse(req.params.number),
    );
    return res.status(200).json({ ticket });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function createTicket(req: AuthenticatedRequest, res: Response) {
  try {
    const input = CreateTicketSchema.parse(req.body);
    const ticket = await ticketService.createTicket(
      req.user!.userId,
      req.params.workspaceId,
      input,
    );
    return res.status(201).json({ ticket });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function changeTicketStatus(req: AuthenticatedRequest, res: Response) {
  try {
    const input = ChangeTicketStatusSchema.parse(req.body);
    const ticket = await ticketService.changeStatus(
      req.user!.userId,
      req.params.workspaceId,
      NumberParam.parse(req.params.number),
      input,
    );
    return res.status(200).json({ ticket });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function ticketToBug(req: AuthenticatedRequest, res: Response) {
  try {
    const input = TicketToBugSchema.parse(req.body);
    const ticket = await ticketService.toBug(
      req.user!.userId,
      req.params.workspaceId,
      NumberParam.parse(req.params.number),
      input,
    );
    return res.status(201).json({ ticket });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function linkTicketBug(req: AuthenticatedRequest, res: Response) {
  try {
    const input = LinkTicketBugSchema.parse(req.body);
    const ticket = await ticketService.linkBug(
      req.user!.userId,
      req.params.workspaceId,
      NumberParam.parse(req.params.number),
      input,
    );
    return res.status(200).json({ ticket });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}

export async function addTicketNote(req: AuthenticatedRequest, res: Response) {
  try {
    const input = AddTicketNoteSchema.parse(req.body);
    const ticket = await ticketService.addNote(
      req.user!.userId,
      req.params.workspaceId,
      NumberParam.parse(req.params.number),
      input,
    );
    return res.status(201).json({ ticket });
  } catch (error) {
    return sendProblemDetails(res, error);
  }
}
