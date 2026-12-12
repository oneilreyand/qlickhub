import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../sequelize.js';

/** USER-TICKETS TK-P2: a ticket linked to the Bug that fixes it (one row per pair). */
export interface TicketBugLinkAttributes {
  workspaceId: string;
  ticketId: string;
  bugId: string;
  linkedBy: string;
  linkedAt?: Date;
}

export class TicketBugLinkModel
  extends Model<TicketBugLinkAttributes, Optional<TicketBugLinkAttributes, 'linkedAt'>>
  implements TicketBugLinkAttributes
{
  declare workspaceId: string;
  declare ticketId: string;
  declare bugId: string;
  declare linkedBy: string;
  declare linkedAt: Date;
}

TicketBugLinkModel.init(
  {
    workspaceId: { type: DataTypes.UUID, allowNull: false, field: 'workspace_id' },
    ticketId: { type: DataTypes.UUID, allowNull: false, primaryKey: true, field: 'ticket_id' },
    bugId: { type: DataTypes.UUID, allowNull: false, primaryKey: true, field: 'bug_id' },
    linkedBy: { type: DataTypes.UUID, allowNull: false, field: 'linked_by' },
    linkedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'linked_at',
    },
  },
  { sequelize, tableName: 'ticket_bug_links', timestamps: false },
);
