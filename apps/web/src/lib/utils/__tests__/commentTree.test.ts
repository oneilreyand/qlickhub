import { describe, expect, it } from 'vitest';
import type { TaskComment } from '@qlick/contracts';
import { addCommentToThread, replaceCommentInThread } from '../commentTree';

const c = (id: string, extra: Partial<TaskComment> = {}) =>
  ({
    id,
    authorId: 'u1',
    body: id,
    createdAt: '2026-12-15T00:00:00.000Z',
    ...extra,
  }) as TaskComment;

describe('commentTree', () => {
  it('adds a root message once and a reply under its parent', () => {
    let thread = addCommentToThread([], c('a'));
    thread = addCommentToThread(thread, c('a'));
    expect(thread.map((item) => item.id)).toEqual(['a']);
    thread = addCommentToThread(thread, c('r1', { parentCommentId: 'a' }), 'a');
    expect(thread[0].replies?.map((item) => item.id)).toEqual(['r1']);
  });

  it('replaces an edited root message and keeps its replies', () => {
    const thread = [{ ...c('a'), replies: [c('r1')] }];
    const next = replaceCommentInThread(thread, c('a', { body: 'baru', editedAt: 'x' }));
    expect(next[0].body).toBe('baru');
    expect(next[0].replies?.[0].id).toBe('r1');
  });

  it('replaces a soft-deleted reply in place', () => {
    const thread = [{ ...c('a'), replies: [c('r1')] }];
    const next = replaceCommentInThread(thread, c('r1', { deletedAt: '2026-12-15T01:00:00.000Z' }));
    expect(next[0].replies?.[0].deletedAt).toBe('2026-12-15T01:00:00.000Z');
  });
});
