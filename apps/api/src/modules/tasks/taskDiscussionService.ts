import { Op } from 'sequelize';
import { sequelize } from '../../db/sequelize.js';
import {
  TaskModel,
  TaskCommentModel,
  TaskCommentMentionModel,
  TaskActivityModel,
  WorkspaceMemberModel,
  UserModel,
} from '../../db/models/index.js';
import {
  CreateTaskCommentInput,
  UpdateTaskCommentInput,
  TaskCommentQuery,
  TaskComment,
  TaskCommentListResponse,
} from '@qlick/contracts';
import { fcmService } from '../../services/fcmService.js';
import { realtimeEventBus } from '../../services/realtimeEventBus.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { notificationService } from '../notifications/notificationService.js';
import { taskReaderUserIds } from './internal/taskAccess.js';
import { iso } from '../../utils/dateUtils.js';

interface CommentUserJson {
  name?: string | null;
  email?: string | null;
}

interface CommentMentionJson {
  userId: string;
  user?: CommentUserJson | null;
}

interface CommentJson {
  id: string;
  workspaceId: string;
  taskId: string;
  authorId: string;
  author?: CommentUserJson | null;
  parentCommentId?: string | null;
  handoffKind?: TaskComment['handoffKind'] | null;
  body: string;
  editedAt?: Date | string | null;
  deletedAt?: Date | string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
  mentions?: CommentMentionJson[];
  replies?: CommentJson[];
}

function formatCommentFromObject(json: CommentJson, includeReplies = false): TaskComment {
  const isDeleted = Boolean(json.deletedAt);
  const author = json.author;
  const mentions = (json.mentions || []).map((m) => ({
    userId: m.userId,
    userName: m.user?.name || m.user?.email || 'Workspace Member',
  }));

  const formatted: TaskComment = {
    id: json.id,
    workspaceId: json.workspaceId,
    taskId: json.taskId,
    authorId: json.authorId,
    authorName: author?.name || author?.email || 'Workspace Member',
    parentCommentId: json.parentCommentId || null,
    handoffKind: json.handoffKind || null,
    body: isDeleted ? '[This comment has been deleted]' : json.body,
    editedAt: json.editedAt ? iso(json.editedAt) : null,
    deletedAt: json.deletedAt ? iso(json.deletedAt) : null,
    createdAt: iso(json.createdAt),
    updatedAt: iso(json.updatedAt),
    mentions,
  };

  if (includeReplies) {
    formatted.replies = (json.replies || []).map((r) => formatCommentFromObject(r, false));
  }

  return formatted;
}

function formatComment(commentInstance: TaskCommentModel): TaskComment {
  return formatCommentFromObject(commentInstance.toJSON() as CommentJson, true);
}

/**
 * Sends a comment event to the open streams of people who may read the task right now (AUTH-013,
 * ADR-062). Membership of the Workspace alone is not enough: the event carries the comment text.
 */
async function emitToTaskReaders(
  workspaceId: string,
  taskId: string,
  event: 'discussion:comment_updated' | 'discussion:comment_deleted',
  data: Record<string, unknown>,
): Promise<void> {
  if (realtimeEventBus.getActiveConnectionCount(workspaceId) === 0) return;
  const task = await TaskModel.findOne({
    where: { id: taskId, workspaceId },
    attributes: ['id', 'parentTaskId', 'assigneeId', 'reporterId'],
  });
  if (!task) return;
  realtimeEventBus.emitToWorkspace(
    workspaceId,
    event,
    data,
    await taskReaderUserIds(workspaceId, task),
  );
}

class TaskDiscussionService {
  /**
   * Lists paginated task discussion comments (root messages with replies and mentions).
   */
  async listTaskComments(
    actorId: string,
    workspaceId: string,
    taskId: string,
    query: TaskCommentQuery,
  ): Promise<TaskCommentListResponse> {
    const page = query.page || 1;
    const limit = query.limit || 50;
    const offset = (page - 1) * limit;

    return await sequelize.transaction(async (transaction) => {
      await requireActiveMember(workspaceId, actorId, transaction);

      const task = await TaskModel.findOne({
        where: { id: taskId, workspaceId },
        transaction,
      });

      if (!task) {
        throw new Error('NOT_FOUND: Task not found in this workspace.');
      }

      const { rows, count } = await TaskCommentModel.findAndCountAll({
        where: {
          workspaceId,
          taskId,
          parentCommentId: null,
        },
        include: [
          {
            model: UserModel,
            as: 'author',
            attributes: ['id', 'name', 'email'],
          },
          {
            model: TaskCommentMentionModel,
            as: 'mentions',
            include: [
              {
                model: UserModel,
                as: 'user',
                attributes: ['id', 'name', 'email'],
              },
            ],
          },
          {
            model: TaskCommentModel,
            as: 'replies',
            include: [
              {
                model: UserModel,
                as: 'author',
                attributes: ['id', 'name', 'email'],
              },
              {
                model: TaskCommentMentionModel,
                as: 'mentions',
                include: [
                  {
                    model: UserModel,
                    as: 'user',
                    attributes: ['id', 'name', 'email'],
                  },
                ],
              },
            ],
          },
        ],
        order: [
          ['createdAt', 'ASC'],
          [{ model: TaskCommentModel, as: 'replies' }, 'createdAt', 'ASC'],
        ],
        limit,
        offset,
        transaction,
      });

      const comments = rows.map((r) => formatComment(r));

      return {
        comments,
        total: count,
        page,
        limit,
      };
    });
  }

  /**
   * Creates a new comment message or reply with workspace-validated mentions.
   */
  async createTaskComment(
    actorId: string,
    workspaceId: string,
    taskId: string,
    input: CreateTaskCommentInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TaskComment> {
    const commentResult = await sequelize.transaction(async (transaction) => {
      await requireActiveMember(workspaceId, actorId, transaction);

      const task = await TaskModel.findOne({
        where: { id: taskId, workspaceId },
        transaction,
      });

      if (!task) {
        throw new Error('NOT_FOUND: Task not found in this workspace.');
      }

      let parentCommentAuthorId: string | null = null;
      if (input.parentCommentId) {
        const parentComment = await TaskCommentModel.findOne({
          where: { id: input.parentCommentId, workspaceId },
          transaction,
        });

        if (!parentComment) {
          throw new Error('NOT_FOUND: Parent comment not found in this workspace.');
        }

        if (parentComment.taskId !== taskId) {
          throw new Error('BAD_REQUEST: Reply must belong to the same task as the parent comment.');
        }

        if (parentComment.parentCommentId) {
          throw new Error('BAD_REQUEST: Replies are limited to one level.');
        }

        parentCommentAuthorId = parentComment.authorId;
      }

      const mentionedUserIds = input.mentionedUserIds || [];
      if (mentionedUserIds.length > 0) {
        const memberships = await WorkspaceMemberModel.findAll({
          where: {
            workspaceId,
            userId: { [Op.in]: mentionedUserIds },
          },
          transaction,
        });

        if (memberships.length !== new Set(mentionedUserIds).size) {
          throw new Error(
            'BAD_REQUEST: All mentioned users must be active members of this workspace.',
          );
        }
        // USER-TICKETS (ADR-049, AUTH-017): a Support member never sees Task content, so cannot
        // be mentioned in a Task discussion.
        if (memberships.some((membership) => membership.role === 'support')) {
          throw new Error('BAD_REQUEST: Support members cannot be mentioned in Task discussions.');
        }
      }

      const comment = await TaskCommentModel.create(
        {
          workspaceId,
          taskId,
          authorId: actorId,
          parentCommentId: input.parentCommentId || null,
          handoffKind: input.handoffKind || null,
          body: input.body,
        },
        { transaction },
      );

      if (mentionedUserIds.length > 0) {
        await TaskCommentMentionModel.bulkCreate(
          mentionedUserIds.map((uId) => ({
            commentId: comment.id,
            userId: uId,
            workspaceId,
          })),
          { transaction },
        );
      }

      if (options?.auditMetadata) {
        await TaskActivityModel.create(
          {
            workspaceId,
            taskId,
            actorId,
            action: `${task.parentTaskId ? 'subtask' : 'task'}.comment_added`,
            metadataJson: {
              commentId: comment.id,
              parentCommentId: comment.parentCommentId || null,
              handoffKind: comment.handoffKind || null,
              ...options.auditMetadata,
            },
          },
          { transaction },
        );
      }

      const createdComment = await TaskCommentModel.findOne({
        where: { id: comment.id, workspaceId },
        include: [
          {
            model: UserModel,
            as: 'author',
            attributes: ['id', 'name', 'email'],
          },
          {
            model: TaskCommentMentionModel,
            as: 'mentions',
            include: [
              {
                model: UserModel,
                as: 'user',
                attributes: ['id', 'name', 'email'],
              },
            ],
          },
        ],
        transaction,
      });

      const isChannelMention = /@(channel|all)\b/i.test(input.body);

      const channelRecipientIds: string[] = [];
      if (isChannelMention) {
        const parentId = task.parentTaskId || task.id;

        // 1. Add current task's reporter and assignee
        if (task.assigneeId) channelRecipientIds.push(task.assigneeId);
        if (task.reporterId) channelRecipientIds.push(task.reporterId);

        // 2. All related subtasks (or parent task if this is a subtask)
        const relatedSubtasks = await TaskModel.findAll({
          where: {
            workspaceId,
            [Op.or]: [{ parentTaskId: parentId }, { id: parentId }],
          },
          attributes: ['reporterId', 'assigneeId'],
          transaction,
        });

        for (const rt of relatedSubtasks) {
          if (rt.assigneeId) channelRecipientIds.push(rt.assigneeId);
          if (rt.reporterId) channelRecipientIds.push(rt.reporterId);
        }

        // 3. All previous comment authors on this task
        const previousComments = await TaskCommentModel.findAll({
          where: { taskId },
          attributes: ['authorId'],
          transaction,
        });
        for (const pc of previousComments) {
          if (pc.authorId) channelRecipientIds.push(pc.authorId);
        }

        // 4. Fallback: all workspace members if no specific participants
        if (channelRecipientIds.filter((id) => id !== actorId).length === 0) {
          const allMembers = await WorkspaceMemberModel.findAll({
            // Support members are not Task participants (ADR-049).
            where: { workspaceId, role: { [Op.ne]: 'support' } },
            attributes: ['userId'],
            transaction,
          });
          for (const m of allMembers) {
            channelRecipientIds.push(m.userId);
          }
        }
      }

      return {
        formatted: formatComment(createdComment!),
        task,
        taskTitle: task.title,
        assigneeId: task.assigneeId,
        reporterId: task.reporterId,
        parentCommentAuthorId,
        mentionedUserIds,
        commentId: comment.id,
        isChannelMention,
        channelRecipientIds,
      };
    });

    // Trigger 3: Discussion update on task user is working on (assignee), created (reporter), mentioned, or replying to
    const baseRecipients = commentResult.isChannelMention
      ? commentResult.channelRecipientIds
      : [
          commentResult.assigneeId,
          commentResult.reporterId,
          commentResult.parentCommentAuthorId,
          ...commentResult.mentionedUserIds,
        ];

    const candidateIds = Array.from(
      new Set(baseRecipients.filter((id): id is string => Boolean(id && id !== actorId))),
    );
    // Comment text goes only to people who may read the task now (AUTH-013, ADR-062). That leaves out
    // former members and Support (ADR-049), even when they are still its assignee or reporter.
    const readerIds = await taskReaderUserIds(workspaceId, commentResult.task);
    const readers = new Set(readerIds);
    const recipientIds = candidateIds.filter((id) => readers.has(id));
    const mentionedWithoutAccess = [...new Set(commentResult.mentionedUserIds)].filter(
      (id) => id !== actorId && !readers.has(id),
    );

    if (mentionedWithoutAccess.length > 0) {
      try {
        const author = await UserModel.findByPk(actorId, { attributes: ['name', 'email'] });
        // No title, text or link: the person learns about the mention and whom to ask.
        await notificationService.createBulkNotifications(
          mentionedWithoutAccess.map((userId) => ({
            userId,
            workspaceId,
            taskId: null,
            actorId,
            type: 'mention' as const,
            title: 'Anda disebut dalam diskusi',
            message: `${author?.name || author?.email || 'Anggota Workspace'} menyebut Anda di diskusi Feature yang belum bisa Anda buka. Minta PO memberi Subtask di Feature itu bila perlu.`,
          })),
        );
      } catch (err) {
        console.warn('Failed to notify a mentioned member without task access:', err);
      }
    }

    if (recipientIds.length > 0) {
      try {
        const actorUser = await UserModel.findByPk(actorId);
        const authorName = actorUser?.name || actorUser?.email || 'Workspace Member';
        await fcmService.sendDiscussionUpdateNotification({
          recipientUserIds: recipientIds,
          authorName,
          authorId: actorId,
          taskTitle: commentResult.taskTitle,
          taskId,
          workspaceId,
          commentId: commentResult.commentId,
          commentSnippet: input.body,
          isChannel: commentResult.isChannelMention,
        });
      } catch (err) {
        // The comment is already committed. Notification delivery remains best-effort,
        // but the attempt must finish before a serverless request can be suspended.
        console.warn('Failed to dispatch FCM discussion notification:', err);
      }
    }

    // Realtime SSE event dispatch to the task's readers
    try {
      realtimeEventBus.emitToWorkspace(
        workspaceId,
        'discussion:comment_created',
        {
          taskId,
          comment: commentResult.formatted,
          authorId: actorId,
          mentionedUserIds: commentResult.mentionedUserIds,
          isChannel: commentResult.isChannelMention,
        },
        readerIds,
      );
    } catch (err) {
      console.warn('⚠️ Failed to dispatch realtime discussion comment creation event:', err);
    }

    return commentResult.formatted;
  }

  /**
   * Updates an existing comment message body for its authenticated author.
   */
  async updateTaskComment(
    actorId: string,
    workspaceId: string,
    taskId: string,
    commentId: string,
    input: UpdateTaskCommentInput,
    options?: { auditMetadata?: Record<string, unknown> },
  ): Promise<TaskComment> {
    const updated = await sequelize.transaction(async (transaction) => {
      await requireActiveMember(workspaceId, actorId, transaction);

      const comment = await TaskCommentModel.findOne({
        where: { id: commentId, taskId, workspaceId },
        paranoid: false,
        include: [
          {
            model: UserModel,
            as: 'author',
            attributes: ['id', 'name', 'email'],
          },
          {
            model: TaskCommentMentionModel,
            as: 'mentions',
            include: [
              {
                model: UserModel,
                as: 'user',
                attributes: ['id', 'name', 'email'],
              },
            ],
          },
        ],
        transaction,
      });

      if (!comment) {
        throw new Error('NOT_FOUND: Comment not found on this task.');
      }

      if (comment.deletedAt) {
        throw new Error('BAD_REQUEST: Cannot edit a deleted comment.');
      }

      if (comment.authorId !== actorId) {
        throw new Error('FORBIDDEN: You can edit only your own comments.');
      }

      comment.body = input.body;
      comment.editedAt = new Date();
      await comment.save({ transaction });

      await TaskActivityModel.create(
        {
          workspaceId,
          taskId,
          actorId,
          action: 'comment.edited',
          metadataJson: { commentId: comment.id, ...(options?.auditMetadata ?? {}) },
        },
        { transaction },
      );

      return formatComment(comment);
    });

    try {
      await emitToTaskReaders(workspaceId, taskId, 'discussion:comment_updated', {
        taskId,
        comment: updated,
      });
    } catch (err) {
      console.warn('⚠️ Failed to dispatch realtime discussion update event:', err);
    }

    return updated;
  }

  /**
   * Soft deletes a comment message for its authenticated author.
   */
  async deleteTaskComment(
    actorId: string,
    workspaceId: string,
    taskId: string,
    commentId: string,
  ): Promise<TaskComment> {
    const deleted = await sequelize.transaction(async (transaction) => {
      await requireActiveMember(workspaceId, actorId, transaction);

      const comment = await TaskCommentModel.findOne({
        where: { id: commentId, taskId, workspaceId },
        include: [
          {
            model: UserModel,
            as: 'author',
            attributes: ['id', 'name', 'email'],
          },
          {
            model: TaskCommentMentionModel,
            as: 'mentions',
            include: [
              {
                model: UserModel,
                as: 'user',
                attributes: ['id', 'name', 'email'],
              },
            ],
          },
        ],
        transaction,
      });

      if (!comment) {
        throw new Error('NOT_FOUND: Comment not found on this task.');
      }

      if (comment.authorId !== actorId) {
        throw new Error('FORBIDDEN: You can delete only your own comments.');
      }

      comment.body = '[This comment has been deleted]';
      await comment.save({ transaction });
      await comment.destroy({ transaction });

      await TaskActivityModel.create(
        {
          workspaceId,
          taskId,
          actorId,
          action: 'comment.deleted',
          metadataJson: { commentId: comment.id },
        },
        { transaction },
      );

      const formatted = formatComment(comment);
      if (!formatted.deletedAt) {
        formatted.deletedAt = iso();
      }
      return formatted;
    });

    try {
      await emitToTaskReaders(workspaceId, taskId, 'discussion:comment_deleted', {
        taskId,
        commentId,
      });
    } catch (err) {
      console.warn('⚠️ Failed to dispatch realtime discussion delete event:', err);
    }

    return deleted;
  }
}

export const taskDiscussionService = new TaskDiscussionService();
