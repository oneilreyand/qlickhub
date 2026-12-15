import type { TaskComment } from '@qlick/contracts';

/**
 * Discussion threads are one level deep (root message + replies). These helpers keep a local
 * thread in step with what the API returned for one message, without reloading the list.
 */
export function addCommentToThread(
  thread: TaskComment[],
  created: TaskComment,
  parentCommentId?: string | null,
): TaskComment[] {
  const parentId = parentCommentId ?? created.parentCommentId ?? null;
  if (!parentId) {
    return thread.some((comment) => comment.id === created.id) ? thread : [...thread, created];
  }
  return thread.map((comment) =>
    comment.id === parentId
      ? {
          ...comment,
          replies: (comment.replies ?? []).some((reply) => reply.id === created.id)
            ? comment.replies
            : [...(comment.replies ?? []), created],
        }
      : comment,
  );
}

/** Replaces one root message or reply (an edit, or a soft delete that keeps the row). */
export function replaceCommentInThread(thread: TaskComment[], updated: TaskComment): TaskComment[] {
  return thread.map((comment) => {
    if (comment.id === updated.id) return { ...comment, ...updated, replies: comment.replies };
    if (!comment.replies?.some((reply) => reply.id === updated.id)) return comment;
    return {
      ...comment,
      replies: comment.replies.map((reply) =>
        reply.id === updated.id ? { ...reply, ...updated } : reply,
      ),
    };
  });
}
