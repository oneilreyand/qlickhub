import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';
import { env } from '../../config/env.js';
import { GoogleDriveAttachmentStorageAdapter } from '../storageService.js';

/**
 * RFA-153 (DATA-003): two first uploads at the same moment can each create a folder for the
 * Workspace. Permanent deletion must remove all of them. Google Drive is a true external seam, so
 * a small in-memory Drive stands in for it.
 */
describe('Google Drive Workspace deletion', () => {
  const previousRoot = env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
  const workspaceId = '11111111-1111-4111-8111-111111111111';
  let folders: Map<string, string>;
  let failOn: { id: string; code: number } | null;
  let adapter: GoogleDriveAttachmentStorageAdapter;

  beforeEach(() => {
    env.GOOGLE_DRIVE_ROOT_FOLDER_ID = 'root';
    folders = new Map();
    failOn = null;
    adapter = new GoogleDriveAttachmentStorageAdapter();
    const drive = {
      files: {
        list: async ({ q, pageSize }: { q: string; pageSize: number }) => ({
          data: {
            files: [...folders]
              .filter(([, name]) => q.includes(`name = '${name}'`))
              .slice(0, pageSize)
              .map(([id]) => ({ id })),
          },
        }),
        delete: async ({ fileId }: { fileId: string }) => {
          if (failOn?.id === fileId) {
            if (failOn.code === 404) folders.delete(fileId);
            throw Object.assign(new Error('Drive error'), { code: failOn.code });
          }
          folders.delete(fileId);
        },
      },
    };
    (adapter as unknown as { drivePromise: Promise<unknown> }).drivePromise =
      Promise.resolve(drive);
  });

  after(() => {
    env.GOOGLE_DRIVE_ROOT_FOLDER_ID = previousRoot;
  });

  test('removes every folder of the Workspace and no other folder', async () => {
    for (let i = 0; i < 3; i += 1) folders.set(`mine-${i}`, `workspace-${workspaceId}`);
    folders.set('other', 'workspace-22222222-2222-4222-8222-222222222222');
    await adapter.deleteWorkspace(workspaceId);
    assert.deepEqual([...folders.keys()], ['other']);
  });

  test('works when the Workspace never had a folder', async () => {
    await adapter.deleteWorkspace(workspaceId);
  });

  test('ignores a folder that is already gone', async () => {
    folders.set('gone', `workspace-${workspaceId}`);
    folders.set('left', `workspace-${workspaceId}`);
    failOn = { id: 'gone', code: 404 };
    await adapter.deleteWorkspace(workspaceId);
    assert.deepEqual([...folders.keys()], []);
  });

  test('reports any other Drive failure', async () => {
    folders.set('stuck', `workspace-${workspaceId}`);
    failOn = { id: 'stuck', code: 500 };
    await assert.rejects(adapter.deleteWorkspace(workspaceId), /Drive error/);
  });
});
