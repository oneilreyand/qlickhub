import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../sequelize.js';

export interface FeaturePrdQaMilestoneAttributes {
  id: string;
  workspaceId: string;
  featureTaskId: string;
  receivedAt: Date;
  receivedBy: string;
  reviewedAt?: Date | null;
  reviewedBy?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

type FeaturePrdQaMilestoneCreationAttributes = Optional<
  FeaturePrdQaMilestoneAttributes,
  'id' | 'reviewedAt' | 'reviewedBy' | 'createdAt' | 'updatedAt'
>;

export class FeaturePrdQaMilestoneModel
  extends Model<FeaturePrdQaMilestoneAttributes, FeaturePrdQaMilestoneCreationAttributes>
  implements FeaturePrdQaMilestoneAttributes
{
  declare id: string;
  declare workspaceId: string;
  declare featureTaskId: string;
  declare receivedAt: Date;
  declare receivedBy: string;
  declare reviewedAt: Date | null;
  declare reviewedBy: string | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

FeaturePrdQaMilestoneModel.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    workspaceId: { type: DataTypes.UUID, allowNull: false, field: 'workspace_id' },
    featureTaskId: { type: DataTypes.UUID, allowNull: false, field: 'feature_task_id' },
    receivedAt: { type: DataTypes.DATE, allowNull: false, field: 'received_at' },
    receivedBy: { type: DataTypes.UUID, allowNull: false, field: 'received_by' },
    reviewedAt: { type: DataTypes.DATE, allowNull: true, field: 'reviewed_at' },
    reviewedBy: { type: DataTypes.UUID, allowNull: true, field: 'reviewed_by' },
  },
  {
    sequelize,
    tableName: 'feature_prd_qa_milestones',
    underscored: true,
    timestamps: true,
  },
);
