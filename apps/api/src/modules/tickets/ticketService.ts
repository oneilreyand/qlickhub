import { Op, type Transaction, type WhereOptions } from 'sequelize';
import {
  OPEN_TICKET_STATUSES,
  type AddTicketNoteInput,
  type ChangeTicketStatusInput,
  type LinkTicketBugInput,
  type TicketLinkedBug,
  type TicketToBugInput,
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
  BugModel,
  SupportTicketModel,
  TaskModel,
  TicketBugLinkModel,
  TicketEventModel,
  UserModel,
  WorkspaceModel,
} from '../../db/models/index.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { reliableNotificationOutboxService } from '../notifications/reliableNotificationOutboxService.js';
import { bugService } from '../bugs/bugService.js';

/**
 * USER-TICKETS TK-P1 (ADR-049): Support, QA, Owner, and Admin record and track end-user tickets.
 * Developers and PO never read tickets (reporter data); `support` reaches only this module.
 */

const TICKET_ROLES: readonly WorkspaceRole[] = ['owner', 'admin', 'qa', 'support'];
/** TK-P2 (AC-5.3): only QA, Owner, and Admin turn tickets into Bugs or link them. */
const BUG_LINK_ROLES: readonly WorkspaceRole[] = ['owner', 'admin', 'qa'];
const PRODUCTION_FIXES_TITLE = 'Perbaikan production';
/** Statuses that move to `in_progress` once a Bug carries the fix. */
const BEFORE_WORK: readonly TicketStatus[] = ['new', 'in_review', 'waiting_on_user'];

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

import { iso } from '../../utils/dateUtils.js';

type TicketRow = SupportTicketModel & {
  creator?: UserModel | null;
  linkedBugCount?: number | string;
};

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

type LinkedBugRow = Pick<BugModel, 'id' | 'title' | 'status' | 'severity' | 'releaseId'>;

async function linkedBugsFor(
  workspaceId: string,
  ticketId: string,
  transaction?: Transaction,
): Promise<Array<{ bug: LinkedBugRow; linkedAt: Date }>> {
  const links = await TicketBugLinkModel.findAll({
    where: { ticketId },
    order: [['linkedAt', 'ASC']],
    transaction,
  });
  if (links.length === 0) return [];
  const bugs = await BugModel.findAll({
    where: { workspaceId, id: links.map((link) => link.bugId) },
    attributes: ['id', 'title', 'status', 'severity', 'releaseId'],
    transaction,
  });
  const byId = new Map(bugs.map((bug) => [bug.id, bug]));
  return links
    .filter((link) => byId.has(link.bugId))
    .map((link) => ({ bug: byId.get(link.bugId)!, linkedAt: link.linkedAt }));
}

/**
 * AC-4.2 (D6, deviation recorded in PHASE-02): a ticket is done once every linked Bug is verified
 * by QA. `bugs.release_id` names the release a production Bug was found in (BUG-SOURCES AC-1.2) and
 * is only allowed on `production` Bugs, so it cannot mark a shipped fix. Returns why "Selesai" is
 * not available, or null when it is.
 */
function resolveBlockedReason(linked: Array<{ bug: LinkedBugRow }>): string | null {
  if (linked.length === 0)
    return 'Tautkan tiket ke bug dulu; tiket selesai saat perbaikannya terverifikasi.';
  const pending = linked.filter(({ bug }) => bug.status !== 'verified');
  if (pending.length === 0) return null;
  return `Menunggu bug terverifikasi: ${pending.map(({ bug }) => bug.title).join(', ')}.`;
}

/** Treat `%` and `_` in a search as plain text (PostgreSQL LIKE escapes with `\\`). */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

class TicketService {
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
    const [events, linked] = await Promise.all([
      TicketEventModel.findAll({
        where: { ticketId: row.id },
        order: [
          ['createdAt', 'ASC'],
          ['id', 'ASC'],
        ],
      }),
      linkedBugsFor(workspaceId, row.id),
    ]);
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
      allowedNextStatuses: NEXT[row.status].filter(
        (status) => status !== 'resolved' || resolveBlockedReason(linked) === null,
      ),
      linkedBugs: linked.map(({ bug, linkedAt }): TicketLinkedBug => ({
        id: bug.id,
        title: bug.title,
        status: bug.status,
        severity: bug.severity,
        releaseId: bug.releaseId,
        linkedAt: iso(linkedAt),
      })),
      resolveBlockedReason: NEXT[row.status].includes('resolved')
        ? resolveBlockedReason(linked)
        : null,
    };
  }

  async createTicket(
    actorId: string,
    workspaceId: string,
    input: CreateTicketInput,
    options?: { auditMetadata?: Record<string, unknown> },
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
          payloadJson: {
            status: 'new',
            severity: input.severity,
            channel: input.channel,
            ...(options?.auditMetadata ?? {}),
          },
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
    options?: { auditMetadata?: Record<string, unknown> },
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
        const blocked = resolveBlockedReason(
          await linkedBugsFor(workspaceId, ticket.id, transaction),
        );
        if (blocked) {
          throw new Error('CONFLICT: A ticket is resolved only when every linked Bug is verified.');
        }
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
          payloadJson: {
            from,
            to: input.status,
            ...(closeReason ? { reason: closeReason } : {}),
            ...(options?.auditMetadata ?? {}),
          },
        },
        { transaction },
      );
    });
    return this.getTicket(actorId, workspaceId, number);
  }

  /** TK-P2 (AC-5.1): create a `user_ticket` Bug from the ticket and link both ways. */
  async toBug(
    actorId: string,
    workspaceId: string,
    number: number,
    input: TicketToBugInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TicketDetail> {
    await sequelize.transaction(async (transaction) => {
      const ticket = await this.lockTicketForBugWork(actorId, workspaceId, number, transaction);
      const featureTaskId = input.useProductionFixes
        ? await this.productionFixesFeatureId(workspaceId, actorId, transaction)
        : input.featureTaskId!;
      const bug = await bugService.createBugRecord(
        actorId,
        {
          workspaceId,
          featureTaskId,
          requirementId: input.requirementId ?? null,
          assigneeId: input.assigneeId,
          title: input.title ?? ticket.title,
          severity: input.severity,
          scope: input.scope,
          environment: 'production',
          source: 'user_ticket',
          reproductionDetails: input.reproductionDetails ?? ticket.description,
        },
        transaction,
        options,
      );
      await this.attachBug(ticket, bug, actorId, transaction, true, options?.auditMetadata);
    });
    void reliableNotificationOutboxService.dispatchDue(50);
    return this.getTicket(actorId, workspaceId, number);
  }

  /** TK-P2 (AC-5.2): link the ticket to an existing Bug, without creating a new one. */
  async linkBug(
    actorId: string,
    workspaceId: string,
    number: number,
    input: LinkTicketBugInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TicketDetail> {
    await sequelize.transaction(async (transaction) => {
      const ticket = await this.lockTicketForBugWork(actorId, workspaceId, number, transaction);
      const bug = await BugModel.findOne({
        where: { id: input.bugId, workspaceId },
        attributes: ['id', 'title', 'status'],
        transaction,
      });
      if (!bug) throw new Error('NOT_FOUND: Bug not found in this workspace.');
      if (bug.status === 'rejected') {
        throw new Error('CONFLICT: A rejected Bug cannot carry a ticket.');
      }
      const existing = await TicketBugLinkModel.findOne({
        where: { ticketId: ticket.id, bugId: bug.id },
        transaction,
      });
      if (existing) throw new Error('CONFLICT: This ticket is already linked to that Bug.');
      await this.attachBug(ticket, bug, actorId, transaction, false, options?.auditMetadata);
    });
    return this.getTicket(actorId, workspaceId, number);
  }

  /** TK-P3 (AC-6.1): append an internal note or a reply copied to the user. */
  async addNote(
    actorId: string,
    workspaceId: string,
    number: number,
    input: AddTicketNoteInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TicketDetail> {
    await requireTicketMember(workspaceId, actorId);
    const ticket = await SupportTicketModel.findOne({
      where: { workspaceId, number },
      attributes: ['id'],
    });
    if (!ticket) throw new Error('NOT_FOUND: Ticket not found in this workspace.');
    await TicketEventModel.create({
      workspaceId,
      ticketId: ticket.id,
      actorId,
      type: input.kind,
      payloadJson: { body: input.body.trim(), ...(options?.auditMetadata ?? {}) },
    });
    return this.getTicket(actorId, workspaceId, number);
  }

  private async lockTicketForBugWork(
    actorId: string,
    workspaceId: string,
    number: number,
    transaction: Transaction,
  ): Promise<SupportTicketModel> {
    const membership = await requireTicketMember(workspaceId, actorId, transaction);
    if (!BUG_LINK_ROLES.includes(membership.role)) {
      throw new Error('FORBIDDEN: Only QA, Owner, or Admin can turn tickets into Bugs.');
    }
    const ticket = await SupportTicketModel.findOne({
      where: { workspaceId, number },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!ticket) throw new Error('NOT_FOUND: Ticket not found in this workspace.');
    if (ticket.status === 'resolved' || ticket.status === 'closed') {
      throw new Error('CONFLICT: A resolved or closed ticket cannot take a Bug.');
    }
    return ticket;
  }

  /** Link + history, and the ticket moves to `in_progress` once a Bug carries the fix. */
  private async attachBug(
    ticket: SupportTicketModel,
    bug: Pick<BugModel, 'id' | 'title'>,
    actorId: string,
    transaction: Transaction,
    created: boolean,
    auditMetadata?: Record<string, unknown>,
  ): Promise<void> {
    await TicketBugLinkModel.create(
      { workspaceId: ticket.workspaceId, ticketId: ticket.id, bugId: bug.id, linkedBy: actorId },
      { transaction },
    );
    await TicketEventModel.create(
      {
        workspaceId: ticket.workspaceId,
        ticketId: ticket.id,
        actorId,
        type: 'linked_bug',
        payloadJson: { bugId: bug.id, title: bug.title, created, ...(auditMetadata ?? {}) },
      },
      { transaction },
    );
    if (BEFORE_WORK.includes(ticket.status)) {
      const from = ticket.status;
      await ticket.update({ status: 'in_progress' }, { transaction });
      await TicketEventModel.create(
        {
          workspaceId: ticket.workspaceId,
          ticketId: ticket.id,
          actorId,
          type: 'status_changed',
          payloadJson: { from, to: 'in_progress', ...(auditMetadata ?? {}) },
        },
        { transaction },
      );
    }
  }

  /**
   * The Workspace's "Perbaikan production" Feature, created on first use. The Workspace row lock
   * keeps two first uses from creating it twice (the unique index is the last guard).
   */
  private async productionFixesFeatureId(
    workspaceId: string,
    actorId: string,
    transaction: Transaction,
  ): Promise<string> {
    await WorkspaceModel.findByPk(workspaceId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
      attributes: ['id'],
    });
    const existing = await TaskModel.findOne({
      where: { workspaceId, systemKind: 'production_fixes' },
      paranoid: false,
      transaction,
    });
    if (existing) {
      if (existing.deletedAt) await existing.restore({ transaction });
      return existing.id;
    }
    const feature = await TaskModel.create(
      {
        workspaceId,
        title: PRODUCTION_FIXES_TITLE,
        description: 'Dibuat otomatis untuk bug dari tiket user (USER-TICKETS).',
        status: 'in_progress',
        reporterId: actorId,
        systemKind: 'production_fixes',
      },
      { transaction },
    );
    return feature.id;
  }
}

export const ticketService = new TicketService();
