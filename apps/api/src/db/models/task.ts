import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../sequelize.js';
import {
  TaskStatus,
  TaskPriority,
  DeliveryArea,
  TaskAssignmentMode,
  TaskEffort,
} from '@qlick/contracts';

export interface TaskAttributes {
  id: string;
  workspaceId: string;
  folderId?: string | null;
  parentTaskId?: string | null;
  deliveryArea?: DeliveryArea | null;
  effort?: TaskEffort | null;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId?: string | null;
  assignmentMode?: TaskAssignmentMode;
  reporterId: string;
  reviewedBy?: string | null;
  reviewNotes?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: Date | null;
  /** USER-TICKETS TK-P2: marks the per-Workspace "Perbaikan production" Feature. */
  systemKind?: 'production_fixes' | null;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date | null;
}

export interface TaskCreationAttributes extends Optional<
  TaskAttributes,
  | 'id'
  | 'folderId'
  | 'parentTaskId'
  | 'deliveryArea'
  | 'effort'
  | 'description'
  | 'status'
  | 'priority'
  | 'assigneeId'
  | 'reviewedBy'
  | 'reviewNotes'
  | 'startDate'
  | 'dueDate'
  | 'completedAt'
  | 'systemKind'
  | 'createdAt'
  | 'updatedAt'
  | 'deletedAt'
> {}

export class TaskModel
  extends Model<TaskAttributes, TaskCreationAttributes>
  implements TaskAttributes
{
  declare id: string;
  declare workspaceId: string;
  declare folderId: string | null;
  declare parentTaskId: string | null;
  declare deliveryArea: DeliveryArea | null;
  declare effort: TaskEffort | null;
  declare title: string;
  declare description: string | null;
  declare status: TaskStatus;
  declare priority: TaskPriority;
  declare assigneeId: string | null;
  declare assignmentMode: TaskAssignmentMode;
  declare reporterId: string;
  declare reviewedBy: string | null;
  declare reviewNotes: string | null;
  declare startDate: string | null;
  declare dueDate: string | null;
  declare completedAt: Date | null;
  declare systemKind: 'production_fixes' | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
  declare deletedAt: Date | null;

  // Navigation properties (populated by eager loading)
  declare subtasks?: TaskModel[];
  declare parentTask?: TaskModel | null;
  declare activities?: import('./taskActivity.js').TaskActivityModel[];
  declare comments?: import('./taskComment.js').TaskCommentModel[];
}

TaskModel.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    workspaceId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'workspace_id',
    },
    folderId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'folder_id',
    },
    parentTaskId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'parent_task_id',
    },
    deliveryArea: {
      type: DataTypes.ENUM('frontend', 'backend', 'mobile', 'fullstack', 'qa'),
      allowNull: true,
      field: 'delivery_area',
    },
    effort: {
      type: DataTypes.ENUM('xs', 's', 'm', 'l', 'xl'),
      allowNull: true,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM(
        'todo',
        'in_progress',
        'in_review',
        'changes_requested',
        'done',
        'canceled',
      ),
      allowNull: false,
      defaultValue: 'todo',
    },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
      allowNull: false,
      defaultValue: 'medium',
    },
    assigneeId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'assignee_id',
    },
    assignmentMode: {
      type: DataTypes.STRING(16),
      allowNull: false,
      defaultValue: 'assigned',
      field: 'assignment_mode',
      validate: { isIn: [['assigned', 'open']] },
    },
    reporterId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'reporter_id',
    },
    reviewedBy: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'reviewed_by',
    },
    reviewNotes: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'review_notes',
    },
    startDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      field: 'start_date',
    },
    dueDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      field: 'due_date',
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'completed_at',
    },
    systemKind: {
      type: DataTypes.STRING(32),
      allowNull: true,
      field: 'system_kind',
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'created_at',
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'updated_at',
    },
    deletedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'deleted_at',
    },
  },
  {
    sequelize,
    tableName: 'tasks',
    hooks: {
      beforeSave: (task: TaskModel) => {
        if (task.changed('status')) {
          if (task.status === 'done') {
            task.completedAt = task.completedAt ?? new Date();
          } else {
            task.completedAt = null;
          }
        }
      },
    },
    timestamps: true,
    paranoid: true,
    underscored: true,
    indexes: [
      {
        name: 'idx_tasks_workspace',
        fields: ['workspace_id'],
      },
      {
        name: 'idx_tasks_folder',
        fields: ['folder_id'],
      },
      {
        name: 'idx_tasks_workspace_status_priority',
        fields: ['workspace_id', 'status', 'priority'],
      },
      {
        name: 'idx_tasks_workspace_dates',
        fields: ['workspace_id', 'due_date', 'start_date'],
      },
      {
        name: 'idx_tasks_workspace_assignee',
        fields: ['workspace_id', 'assignee_id'],
      },
      {
        name: 'idx_tasks_workspace_parent_created',
        fields: ['workspace_id', 'parent_task_id', 'created_at'],
      },
      {
        name: 'idx_tasks_workspace_folder_parent',
        fields: ['workspace_id', 'folder_id', 'parent_task_id'],
      },
    ],
  },
);
