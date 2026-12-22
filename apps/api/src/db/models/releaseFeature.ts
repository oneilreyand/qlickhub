import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../sequelize.js';

export interface ReleaseFeatureAttributes {
  id: string;
  workspaceId: string;
  releaseId: string;
  featureTaskId: string;
  addedBy: string;
  createdAt?: Date;
}

type ReleaseFeatureCreationAttributes = Optional<ReleaseFeatureAttributes, 'id' | 'createdAt'>;

export class ReleaseFeatureModel
  extends Model<ReleaseFeatureAttributes, ReleaseFeatureCreationAttributes>
  implements ReleaseFeatureAttributes
{
  declare id: string;
  declare workspaceId: string;
  declare releaseId: string;
  declare featureTaskId: string;
  declare addedBy: string;
  declare readonly createdAt: Date;
}

ReleaseFeatureModel.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    workspaceId: { type: DataTypes.UUID, allowNull: false, field: 'workspace_id' },
    releaseId: { type: DataTypes.UUID, allowNull: false, field: 'release_id' },
    featureTaskId: { type: DataTypes.UUID, allowNull: false, field: 'feature_task_id' },
    addedBy: { type: DataTypes.UUID, allowNull: false, field: 'added_by' },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'created_at',
    },
  },
  {
    sequelize,
    tableName: 'release_features',
    underscored: true,
    timestamps: false,
  },
);
