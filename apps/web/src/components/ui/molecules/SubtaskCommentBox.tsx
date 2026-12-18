import React from 'react';
import type { DeveloperSpecialty, TaskComment } from '@qlick/contracts';
import { TaskCommentBox } from './TaskCommentBox';

export interface SubtaskCommentBoxProps {
  comments: TaskComment[];
  currentUserId?: string;
  members?: Array<{
    userId: string;
    role: string;
    specialty?: DeveloperSpecialty;
    user?: { name?: string; email?: string };
  }>;
  onPostComment: (
    body: string,
    parentCommentId?: string | null,
    mentionedUserIds?: string[],
  ) => Promise<void> | void;
  onUpdateComment?: (commentId: string, body: string) => Promise<void> | void;
  onDeleteComment?: (commentId: string) => Promise<void> | void;
  variant?: 'thread' | 'bubble' | 'stream';
  title?: string;
  placeholder?: string;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  maxHeight?: string;
  /** Mode panel sempit (rail 320–360px): kotak tulis selebar panel, aksi di bawahnya. */
  compact?: boolean;
}

export const SubtaskCommentBox: React.FC<SubtaskCommentBoxProps> = ({
  comments,
  currentUserId,
  members = [],
  onPostComment,
  onUpdateComment,
  onDeleteComment,
  variant = 'stream',
  title = 'Diskusi Kolaborasi Subtask',
  placeholder = 'Tulis pesan untuk tim (FE, BE, QA, PO)... (Ctrl / ⌘ + Enter untuk kirim)',
  isLoading = false,
  error = null,
  onRetry,
  maxHeight = 'max-h-[340px]',
  compact = false,
}) => {
  return (
    <TaskCommentBox
      comments={comments}
      currentUserId={currentUserId}
      members={members}
      variant={variant}
      title={title}
      placeholder={placeholder}
      isLoading={isLoading}
      error={error}
      onRetry={onRetry}
      maxHeight={maxHeight}
      compact={compact}
      onPostComment={async (body, parentCommentId, mentionedUserIds) => {
        await onPostComment(body, parentCommentId, mentionedUserIds);
      }}
      onUpdateComment={onUpdateComment}
      onDeleteComment={onDeleteComment}
    />
  );
};
