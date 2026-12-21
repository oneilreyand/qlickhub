import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const apiDistRoot = path.resolve(currentDir, '..', '..');

describe('Lazy SDK imports for serverless cold-start (PERF-LAZY-SDK-IMPORTS)', () => {
  test('importing vercelHandler does not load googleapis or initialize firebase-admin', () => {
    const handlerPath = path.join(apiDistRoot, 'http', 'vercelHandler.js');
    const script = `
      import { createRequire } from 'node:module';
      const req = createRequire(import.meta.url);
      await import(${JSON.stringify(handlerPath)});
      const loaded = Object.keys(req.cache);
      const hasGoogleapis = loaded.some((id) => id.includes('/node_modules/googleapis/'));
      const hasFirebaseAdmin = loaded.some((id) => id.includes('/node_modules/firebase-admin/'));
      console.log(JSON.stringify({ hasGoogleapis, hasFirebaseAdmin }));
      process.exit(0);
    `;
    const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
    });
    assert.ok(
      !stdout.includes('Firebase Admin SDK initialized'),
      `firebase-admin initialized eagerly on import: ${stdout}`,
    );
    const jsonLine = stdout.trim().split('\n').pop() ?? '{}';
    const result = JSON.parse(jsonLine) as {
      hasGoogleapis: boolean;
      hasFirebaseAdmin: boolean;
    };
    assert.equal(result.hasGoogleapis, false, 'googleapis must be loaded lazily on first Drive op');
    assert.equal(
      result.hasFirebaseAdmin,
      false,
      'firebase-admin must be loaded lazily when dispatching to active device tokens',
    );
  });

  test('GoogleDriveAttachmentStorageAdapter validates config eagerly without importing googleapis', () => {
    const storagePath = path.join(apiDistRoot, 'services', 'storageService.js');
    const script = `
      import assert from 'node:assert/strict';
      import { createRequire } from 'node:module';
      const req = createRequire(import.meta.url);
      const { GoogleDriveAttachmentStorageAdapter } = await import(${JSON.stringify(storagePath)});

      assert.throws(() => new GoogleDriveAttachmentStorageAdapter(), /GOOGLE_DRIVE_ROOT_FOLDER_ID/);

      const hasGoogleapis = Object.keys(req.cache).some((id) =>
        id.includes('/node_modules/googleapis/'),
      );
      assert.equal(hasGoogleapis, false);
      console.log('ok');
      process.exit(0);
    `;
    const envCopy = { ...process.env };
    delete envCopy.GOOGLE_DRIVE_ROOT_FOLDER_ID;
    const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
      env: envCopy,
    });
    assert.equal(stdout.trim(), 'ok');
  });

  test('GoogleDriveAttachmentStorageAdapter constructs valid config without importing googleapis until use', () => {
    const storagePath = path.join(apiDistRoot, 'services', 'storageService.js');
    const script = `
      import assert from 'node:assert/strict';
      import { createRequire } from 'node:module';
      const req = createRequire(import.meta.url);
      const { GoogleDriveAttachmentStorageAdapter } = await import(${JSON.stringify(storagePath)});

      const adapter = new GoogleDriveAttachmentStorageAdapter();
      assert.equal(adapter.provider, 'google_drive');

      const hasGoogleapis = Object.keys(req.cache).some((id) =>
        id.includes('/node_modules/googleapis/'),
      );
      assert.equal(hasGoogleapis, false);
      console.log('ok');
      process.exit(0);
    `;
    const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
      env: {
        ...process.env,
        ATTACHMENT_STORAGE_PROVIDER: 'local',
        GOOGLE_DRIVE_ROOT_FOLDER_ID: 'folder-id-for-lazy-test',
        GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON: '{"type":"service_account"}',
      },
    });
    assert.equal(stdout.trim(), 'ok');
  });
});
