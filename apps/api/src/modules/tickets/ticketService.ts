import { Op, type Transaction, type WhereOptions } from 'sequelize';
import {
  OPEN_TICKET_STATUSES,
  type ChangeTicketStatusInput,
  type CreateTicketInput,
  type ListTicketsQuery,
  type Ticket,
  type TicketDetail,
  type TicketListResponse,
  type TicketStatus,
  type WorkspaceRole,
} from '@qlick/contracts';
import { sequelize } from '../../db/sequelize.js';
import {
  SupportTicketModel,
  TicketEventModel,
  UserModel,
  WorkspaceModel,
} from '../../db/models/index.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';

/**
 * USER-TICKETS TK-P1 (ADR-049): Support, QA, Owner, and Admin record and track end-user tickets.
 * Developers and PO never read tickets (reporter data); `support` reaches only this module.
 */

const TICKET_ROLES: readonly WorkspaceRole[] = ['owner', 'admin', 'qa', 'support'];

/** AC-4.1: forward path plus closing (with a reason) from any status except `resolved`. */
const NEXT: Record<TicketStatus, TicketStatus[]> = {
  new: ['in_review', 'closed'],
  in_review: ['waiting_on_user', 'in_progress', 'closed'],
  waiting_on_user: ['in_review', 'closed'],
  in_progress: ['resolved', 'closed'],
  resolved: [],
  closed: [],
};

async function requireTicketMember(
  workspaceId: string,
  actorId: string,
  transaction?: Transaction,
) {
  const membership = await requireActiveMember(workspaceId, actorId, transaction, {
    allowSupport: true,
  });
  if (!TICKET_ROLES.includes(membership.role)) {
    throw new Error('FORBIDDEN: Only Support, QA, Owner, or Admin can open user tickets.');
  }
  return membership;
}

type TicketRow = SupportTicketModel & {
  creator?: UserModel | null;
  linkedBugCount?: number | string;
};

const iso = (value: Date) => new Date(value).toISOString();

async function namesById(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const users = await UserModel.findAll({
    where: { id: unique },
    attributes: ['id', 'name', 'email'],
    paranoid: false,
  });
  return new Map(users.map((user) => [user.id, user.name || user.email]));
}

async function linkCounts(ticketIds: string[]): Promise<Map<string, number>> {
  if (ticketIds.length === 0) return new Map();
  const rows = await sequelize.query<{ ticket_id: string; count: number }>(
    `SELECT ticket_id, COUNT(*)::int AS count FROM ticket_bug_links
      WHERE ticket_id IN (:ticketIds) GROUP BY ticket_id`,
    { replacements: { ticketIds }, type: 'SELECT' as never },
  );
  return new Map(rows.map((row) => [row.ticket_id, row.count]));
}

function format(row: TicketRow, names: Map<string, string>, links: Map<string, number>): Ticket {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    number: row.number,
    title: row.title,
    description: row.description,
    severity: row.severity,
    channel: row.channel,
    receivedAt: iso(row.receivedAt),
    reporterName: row.reporterName,
    customerRef: row.customerRef,
    status: row.status,
    closeReason: row.closeReason,
    createdBy: { id: row.createdBy, name: names.get(row.createdBy) || 'Anggota' },
    linkedBugCount: links.get(row.id) || 0,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

/** Treat `%` and `_` in a search as plain text (PostgreSQL LIKE escapes with `\\`). */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

export class TicketService {
  async listTickets(
    actorId: string,
    workspaceId: string,
    query: ListTicketsQuery,
  ): Promise<TicketListResponse> {
    await requireTicketMember(workspaceId, actorId);
    const filters: WhereOptions = {
      workspaceId,
      ...(query.severity ? { severity: query.severity } : {}),
      ...(query.channel ? { channel: query.channel } : {}),
      ...(query.q
        ? {
            [Op.or]: [
              { title: { [Op.iLike]: `%${escapeLike(query.q)}%` } },
              { reporterName: { [Op.iLike]: `%${escapeLike(query.q)}%` } },
              ...(/^\d+$/.test(query.q) ? [{ number: Number(query.q) }] : []),
            ],
          }
        : {}),
    };
    const statusWhere = query.status
      ? { status: query.status }
      : query.view === 'open'
        ? { status: [...OPEN_TICKET_STATUSES] }
        : {};
    const [rows, open, all] = await Promise.all([
      SupportTicketModel.findAll({
        where: { ...filters, ...statusWhere },
        // Open work is handled oldest first; the full history shows the newest first.
        order: [['receivedAt', query.view === 'open' && !query.status ? 'ASC' : 'DESC']],
        limit: 500,
      }),
      SupportTicketModel.count({ where: { ...filters, status: [...OPEN_TICKET_STATUSES] } }),
      SupportTicketModel.count({ where: filters }),
    ]);
    const [names, links] = await Promise.all([
      namesById(rows.map((row) => row.createdBy)),
      linkCounts(rows.map((row) => row.id)),
    ]);
    return { tickets: rows.map((row) => format(row, names, links)), counts: { open, all } };
  }

  async getTicket(actorId: string, workspaceId: string, number: number): Promise<TicketDetail> {
    await requireTicketMember(workspaceId, actorId);
    const row = await SupportTicketModel.findOne({ where: { workspaceId, number } });
    if (!row) throw new Error('NOT_FOUND: Ticket not found in this workspace.');
    const events = await TicketEventModel.findAll({
      where: { ticketId: row.id },
      order: [['createdAt', 'ASC']],
    });
    const [names, links] = await Promise.all([
      namesById([row.createdBy, ...events.map((event) => event.actorId)]),
      linkCounts([row.id]),
    ]);
    return {
      ...format(row, names, links),
      events: events.map((event) => ({
        id: event.id,
        type: event.type,
        actor: { id: event.actorId, name: names.get(event.actorId) || 'Anggota' },
        payload: event.payloadJson || {},
        createdAt: iso(event.createdAt),
      })),
      // `resolved` needs a verified Bug with a release (AC-4.2, TK-P2); not reachable yet.
      allowedNextStatuses: NEXT[row.status].filter((status) => status !== 'resolved'),
    };
  }

  async createTicket(
    actorId: string,
    workspaceId: string,
    input: CreateTicketInput,
  ): Promise<TicketDetail> {
    const number = await sequelize.transaction(async (transaction) => {
      await requireTicketMember(workspaceId, actorId, transaction);
      // Serialize numbering per Workspace (AC-2.1: sequential number per Workspace).
      await WorkspaceModel.findByPk(workspaceId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
        attributes: ['id'],
      });
      const last = (await SupportTicketModel.max('number', {
        where: { workspaceId },
        transaction,
      })) as number | null;
      const next = (last || 0) + 1;
      const ticket = await SupportTicketModel.create(
        {
          workspaceId,
          number: next,
          title: input.title,
          description: input.description,
          severity: input.severity,
          channel: input.channel,
          receivedAt: new Date(input.receivedAt),
          reporterName: input.reporterName,
          customerRef: input.customerRef || null,
          createdBy: actorId,
        },
        { transaction },
      );
      await TicketEventModel.create(
        {
          workspaceId,
          ticketId: ticket.id,
          actorId,
          type: 'created',
          payloadJson: { status: 'new', severity: input.severity, channel: input.channel },
        },
        { transaction },
      );
      return next;
    });
    return this.getTicket(actorId, workspaceId, number);
  }

  async changeStatus(
    actorId: string,
    workspaceId: string,
    number: number,
    input: ChangeTicketStatusInput,
  ): Promise<TicketDetail> {
    await sequelize.transaction(async (transaction) => {
      await requireTicketMember(workspaceId, actorId, transaction);
      const ticket = await SupportTicketModel.findOne({
        where: { workspaceId, number },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!ticket) throw new Error('NOT_FOUND: Ticket not found in this workspace.');
      if (!NEXT[ticket.status].includes(input.status)) {
        throw new Error(`CONFLICT: A ticket cannot move from ${ticket.status} to ${input.status}.`);
      }
      if (input.status === 'resolved') {
        throw new Error(
          'CONFLICT: A ticket is resolved only when its linked Bug is verified and released (TK-P2).',
        );
      }
      const closeReason = input.status === 'closed' ? input.closeReason!.trim() : null;
      const from = ticket.status;
      await ticket.update({ status: input.status, closeReason }, { transaction });
      await TicketEventModel.create(
        {
          workspaceId,
          ticketId: ticket.id,
          actorId,
          type: 'status_changed',
          payloadJson: { from, to: input.status, ...(closeReason ? { reason: closeReason } : {}) },
        },
        { transaction },
      );
    });
    return this.getTicket(actorId, workspaceId, number);
  }
}

export const ticketService = new TicketService();
