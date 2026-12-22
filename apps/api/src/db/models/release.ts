import { DataTypes, Model, Optional } from 'sequelize';
import type {
  ReleaseEnvironment,
  ReleaseQaDecision,
  ReleaseStatus,
} from '@qlick/contracts';
import { sequelize } from '../sequelize.js';

export interface ReleaseAttributes {
  id: string;
  workspaceId: string;
  version: string;
  environment: ReleaseEnvironment;
  plannedReleaseDate: string;
  releasedAt?: Date | null;
  qaCoordinatorId: string;
  qaDecision?: ReleaseQaDecision | null;
  qaDecisionNote?: string | null;
  qaDecidedAt?: Date | null;
  poApprovedBy?: string | null;
  poApprovedAt?: Date | null;
  status: ReleaseStatus;
  createdBy: string;
  createdAt?: Date;
  updatedAt?: Date;
}

type ReleaseCreationAttributes = Optional<
  ReleaseAttributes,
  | 'id'
  | 'releasedAt'
  | 'qaDecision'
  | 'qaDecisionNote'
  | 'qaDecidedAt'
  | 'poApprovedBy'
  | 'poApprovedAt'
  | 'status'
  | 'createdAt'
  | 'updatedAt'
>;

export class ReleaseModel
  extends Model<ReleaseAttributes, ReleaseCreationAttributes>
  implements ReleaseAttributes
{
  declare id: string;
  declare workspaceId: string;
  declare version: string;
  declare environment: ReleaseEnvironment;
  declare plannedReleaseDate: string;
  declare releasedAt: Date | null;
  declare qaCoordinatorId: string;
  declare qaDecision: ReleaseQaDecision | null;
  declare qaDecisionNote: string | null;
  declare qaDecidedAt: Date | null;
  declare poApprovedBy: string | null;
  declare poApprovedAt: Date | null;
  declare status: ReleaseStatus;
  declare createdBy: string;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

ReleaseModel.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    workspaceId: { type: DataTypes.UUID, allowNull: false, field: 'workspace_id' },
    version: { type: DataTypes.STRING(80), allowNull: false },
    environment: { type: DataTypes.STRING(20), allowNull: false },
    plannedReleaseDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'planned_release_date' },
    releasedAt: { type: DataTypes.DATE, allowNull: true, field: 'released_at' },
    qaCoordinatorId: { type: DataTypes.UUID, allowNull: false, field: 'qa_coordinator_id' },
    qaDecision: { type: DataTypes.STRING(16), allowNull: true, field: 'qa_decision' },
    qaDecisionNote: { type: DataTypes.TEXT, allowNull: true, field: 'qa_decision_note' },
    qaDecidedAt: { type: DataTypes.DATE, allowNull: true, field: 'qa_decided_at' },
    poApprovedBy: { type: DataTypes.UUID, allowNull: true, field: 'po_approved_by' },
    poApprovedAt: { type: DataTypes.DATE, allowNull: true, field: 'po_approved_at' },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'draft' },
    createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'created_at',
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'updated_at',
    },
  },
  {
    sequelize,
    tableName: 'releases',
    underscored: true,
    timestamps: true,
  },
);
