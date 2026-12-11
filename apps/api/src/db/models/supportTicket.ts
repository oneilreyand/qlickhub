import { DataTypes, Model, Optional } from 'sequelize';
import type { BugSeverity, TicketChannel, TicketEventType, TicketStatus } from '@qlick/contracts';
import { sequelize } from '../sequelize.js';

/** USER-TICKETS (ADR-049): an end-user complaint with reporter data kept away from Dev/PO. */
export interface SupportTicketAttributes {
  id: string;
  workspaceId: string;
  number: number;
  title: string;
  description: string;
  severity: BugSeverity;
  channel: TicketChannel;
  receivedAt: Date;
  reporterName: string;
  customerRef: string | null;
  status: TicketStatus;
  closeReason: string | null;
  externalRef: string | null;
  createdBy: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface SupportTicketCreationAttributes extends Optional<
  SupportTicketAttributes,
  'id' | 'status' | 'closeReason' | 'externalRef' | 'customerRef' | 'createdAt' | 'updatedAt'
> {}

export class SupportTicketModel
  extends Model<SupportTicketAttributes, SupportTicketCreationAttributes>
  implements SupportTicketAttributes
{
  declare id: string;
  declare workspaceId: string;
  declare number: number;
  declare title: string;
  declare description: string;
  declare severity: BugSeverity;
  declare channel: TicketChannel;
  declare receivedAt: Date;
  declare reporterName: string;
  declare customerRef: string | null;
  declare status: TicketStatus;
  declare closeReason: string | null;
  declare externalRef: string | null;
  declare createdBy: string;
  declare createdAt: Date;
  declare updatedAt: Date;
}

SupportTicketModel.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    workspaceId: { type: DataTypes.UUID, allowNull: false, field: 'workspace_id' },
    number: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    severity: { type: DataTypes.STRING(16), allowNull: false },
    channel: { type: DataTypes.STRING(16), allowNull: false },
    receivedAt: { type: DataTypes.DATE, allowNull: false, field: 'received_at' },
    reporterName: { type: DataTypes.STRING(255), allowNull: false, field: 'reporter_name' },
    customerRef: { type: DataTypes.STRING(255), allowNull: true, field: 'customer_ref' },
    status: { type: DataTypes.STRING(24), allowNull: false, defaultValue: 'new' },
    closeReason: { type: DataTypes.TEXT, allowNull: true, field: 'close_reason' },
    externalRef: { type: DataTypes.STRING(255), allowNull: true, field: 'external_ref' },
    createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
    createdAt: { type: DataTypes.DATE, field: 'created_at' },
    updatedAt: { type: DataTypes.DATE, field: 'updated_at' },
  },
  { sequelize, tableName: 'support_tickets', timestamps: true, underscored: true },
);

/** Append-only history of a ticket (enforced by a database trigger). */
export interface TicketEventAttributes {
  id: string;
  workspaceId: string;
  ticketId: string;
  actorId: string;
  type: TicketEventType;
  payloadJson: Record<string, unknown>;
  createdAt?: Date;
}

export class TicketEventModel
  extends Model<TicketEventAttributes, Optional<TicketEventAttributes, 'id' | 'createdAt'>>
  implements TicketEventAttributes
{
  declare id: string;
  declare workspaceId: string;
  declare ticketId: string;
  declare actorId: string;
  declare type: TicketEventType;
  declare payloadJson: Record<string, unknown>;
  declare createdAt: Date;
}

TicketEventModel.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    workspaceId: { type: DataTypes.UUID, allowNull: false, field: 'workspace_id' },
    ticketId: { type: DataTypes.UUID, allowNull: false, field: 'ticket_id' },
    actorId: { type: DataTypes.UUID, allowNull: false, field: 'actor_id' },
    type: { type: DataTypes.STRING(24), allowNull: false },
    payloadJson: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
      field: 'payload_json',
    },
    createdAt: { type: DataTypes.DATE, field: 'created_at' },
  },
  { sequelize, tableName: 'ticket_events', timestamps: true, updatedAt: false, underscored: true },
);
