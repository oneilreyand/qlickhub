import { DataTypes, Model, Optional } from 'sequelize';
import type {
  BugEnvironment,
  BugEscapeCause,
  BugScope,
  BugSeverity,
  BugSource,
  BugStatus,
  BugTriageOutcome,
} from '@qlick/contracts';
import { sequelize } from '../sequelize.js';

export interface BugAttributes {
  id: string;
  workspaceId: string;
  featureTaskId: string;
  requirementId: string | null;
  testResultId?: string | null;
  environment: BugEnvironment;
  assigneeId: string | null;
  source: BugSource;
  scope?: BugScope | null;
  escapeCause?: BugEscapeCause | null;
  escapeCauseNote?: string | null;
  followUpTestCaseId?: string | null;
  affectedUserCount?: number | null;
  releaseId?: string | null;
  productReleaseId?: string | null;
  triageOutcome?: BugTriageOutcome | null;
  duplicateOfBugId?: string | null;
  triageNote?: string | null;
  triagedBy?: string | null;
  triagedAt?: Date | null;
  title: string;
  severity: BugSeverity;
  status: BugStatus;
  reproductionDetails: string;
  resolutionNotes?: string | null;
  createdBy: string;
  resolvedAt?: Date | null;
  verifiedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

type BugCreationAttributes = Optional<
  BugAttributes,
  | 'id'
  | 'status'
  | 'testResultId'
  | 'environment'
  | 'source'
  | 'scope'
  | 'escapeCause'
  | 'escapeCauseNote'
  | 'followUpTestCaseId'
  | 'affectedUserCount'
  | 'releaseId'
  | 'productReleaseId'
  | 'triageOutcome'
  | 'duplicateOfBugId'
  | 'triageNote'
  | 'triagedBy'
  | 'triagedAt'
  | 'resolutionNotes'
  | 'resolvedAt'
  | 'verifiedAt'
  | 'createdAt'
  | 'updatedAt'
>;

export class BugModel extends Model<BugAttributes, BugCreationAttributes> implements BugAttributes {
  declare id: string;
  declare workspaceId: string;
  declare featureTaskId: string;
  declare requirementId: string | null;
  declare testResultId: string | null;
  declare environment: BugEnvironment;
  declare assigneeId: string | null;
  declare source: BugSource;
  declare scope: BugScope | null;
  declare escapeCause: BugEscapeCause | null;
  declare escapeCauseNote: string | null;
  declare followUpTestCaseId: string | null;
  declare affectedUserCount: number | null;
  declare releaseId: string | null;
  declare productReleaseId: string | null;
  declare triageOutcome: BugTriageOutcome | null;
  declare duplicateOfBugId: string | null;
  declare triageNote: string | null;
  declare triagedBy: string | null;
  declare triagedAt: Date | null;
  declare title: string;
  declare severity: BugSeverity;
  declare status: BugStatus;
  declare reproductionDetails: string;
  declare resolutionNotes: string | null;
  declare createdBy: string;
  declare resolvedAt: Date | null;
  declare verifiedAt: Date | null;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;

  // Navigation properties (populated by eager loading)
  declare assignee?: import('./user.js').UserModel | null;
}

BugModel.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    workspaceId: { type: DataTypes.UUID, allowNull: false, field: 'workspace_id' },
    featureTaskId: { type: DataTypes.UUID, allowNull: false, field: 'feature_task_id' },
    requirementId: { type: DataTypes.UUID, allowNull: true, field: 'requirement_id' },
    testResultId: { type: DataTypes.UUID, allowNull: true, field: 'test_result_id' },
    environment: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: 'staging',
      field: 'environment',
    },
    assigneeId: { type: DataTypes.UUID, allowNull: true, field: 'assignee_id' },
    source: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'qa_test' },
    scope: { type: DataTypes.STRING(16), allowNull: true },
    escapeCause: { type: DataTypes.STRING(40), allowNull: true, field: 'escape_cause' },
    escapeCauseNote: { type: DataTypes.TEXT, allowNull: true, field: 'escape_cause_note' },
    followUpTestCaseId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'follow_up_test_case_id',
    },
    affectedUserCount: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'affected_user_count',
    },
    releaseId: { type: DataTypes.UUID, allowNull: true, field: 'release_id' },
    productReleaseId: { type: DataTypes.UUID, allowNull: true, field: 'product_release_id' },
    triageOutcome: { type: DataTypes.STRING(32), allowNull: true, field: 'triage_outcome' },
    duplicateOfBugId: { type: DataTypes.UUID, allowNull: true, field: 'duplicate_of_bug_id' },
    triageNote: { type: DataTypes.TEXT, allowNull: true, field: 'triage_note' },
    triagedBy: { type: DataTypes.UUID, allowNull: true, field: 'triaged_by' },
    triagedAt: { type: DataTypes.DATE, allowNull: true, field: 'triaged_at' },
    title: { type: DataTypes.STRING(255), allowNull: false },
    severity: { type: DataTypes.STRING(32), allowNull: false },
    status: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'open' },
    reproductionDetails: { type: DataTypes.TEXT, allowNull: false, field: 'reproduction_details' },
    resolutionNotes: { type: DataTypes.TEXT, allowNull: true, field: 'resolution_notes' },
    createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
    resolvedAt: { type: DataTypes.DATE, allowNull: true, field: 'resolved_at' },
    verifiedAt: { type: DataTypes.DATE, allowNull: true, field: 'verified_at' },
  },
  {
    sequelize,
    tableName: 'bugs',
    underscored: true,
    timestamps: true,
  },
);
