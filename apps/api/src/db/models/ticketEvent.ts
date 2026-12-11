import { DataTypes, Model, Optional } from 'sequelize';
import type { TicketEventType } from '@qlick/contracts';
import { sequelize } from '../sequelize.js';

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
