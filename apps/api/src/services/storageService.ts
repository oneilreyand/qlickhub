import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import type { drive_v3 } from 'googleapis';
import { env } from '../config/env.js';

const STORAGE_BASE_DIR = path.resolve(process.cwd(), 'data', 'evidence_storage');

export type AttachmentStorageProvider = 'local' | 'google_drive';

export interface StoreAttachmentInput {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  workspaceId: string;
  taskId: string;
}

export interface StoredAttachment {
  storageRef: string;
  provider: AttachmentStorageProvider;
  providerFileId: string | null;
  fileSize: number;
}

export interface WorkspaceStorageAttachment {
  storageProvider: AttachmentStorageProvider;
  storageRef: string;
  providerFileId: string | null;
}

interface AttachmentStorageAdapter {
  readonly provider: AttachmentStorageProvider;
  store(input: StoreAttachmentInput): Promise<StoredAttachment>;
  open(storageRef: string, providerFileId: string | null): Promise<Readable>;
  delete(storageRef: string, providerFileId: string | null): Promise<void>;
  deleteWorkspace(workspaceId: string): Promise<void>;
}

class LocalAttachmentStorageAdapter implements AttachmentStorageAdapter {
  readonly provider = 'local' as const;

  private ensureStorageDir(dirPath: string) {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  async store(input: StoreAttachmentInput): Promise<StoredAttachment> {
    const safeWorkspaceId = input.workspaceId.replace(/[^a-zA-Z0-9-]/g, '');
    const safeTaskId = input.taskId.replace(/[^a-zA-Z0-9-]/g, '');
    const targetDir = path.join(STORAGE_BASE_DIR, safeWorkspaceId, safeTaskId);
    this.ensureStorageDir(targetDir);

    const ext = path.extname(input.fileName).toLowerCase();
    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const fullPath = path.join(targetDir, uniqueName);
    await fs.promises.writeFile(fullPath, input.buffer);

    return {
      storageRef: path.join(safeWorkspaceId, safeTaskId, uniqueName),
      provider: this.provider,
      providerFileId: null,
      fileSize: input.buffer.length,
    };
  }

  async open(storageRef: string): Promise<Readable> {
    const filePath = this.getFilePath(storageRef);
    return fs.createReadStream(filePath);
  }

  async delete(storageRef: string): Promise<void> {
    try {
      const filePath = this.getFilePath(storageRef);
      await fs.promises.unlink(filePath);
    } catch {
      // Deletion is idempotent. A removed local file must not block record cleanup.
    }
  }

  async deleteWorkspace(workspaceId: string): Promise<void> {
    const safeWorkspaceId = workspaceId.replace(/[^a-zA-Z0-9-]/g, '');
    const workspaceDir = path.resolve(STORAGE_BASE_DIR, safeWorkspaceId);
    const relativePath = path.relative(STORAGE_BASE_DIR, workspaceDir);
    if (
      !safeWorkspaceId ||
      relativePath === '..' ||
      relativePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativePath)
    ) {
      throw new Error('FORBIDDEN: Invalid Workspace storage reference.');
    }
    await fs.promises.rm(workspaceDir, { recursive: true, force: true });
  }

  private getFilePath(storageRef: string): string {
    const sanitizedRef = path.normalize(storageRef).replace(/^([.][.][/\\])+/, '');
    const fullPath = path.resolve(STORAGE_BASE_DIR, sanitizedRef);
    const relativePath = path.relative(STORAGE_BASE_DIR, fullPath);

    if (
      relativePath === '..' ||
      relativePath.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relativePath)
    ) {
      throw new Error('FORBIDDEN: Invalid file storage reference.');
    }
    if (!fs.existsSync(fullPath)) {
      throw new Error('NOT_FOUND: File not found in storage.');
    }
    return fullPath;
  }
}

export class GoogleDriveAttachmentStorageAdapter implements AttachmentStorageAdapter {
  readonly provider = 'google_drive' as const;
  private readonly credentials?: Record<string, unknown>;
  private readonly rootFolderId: string;
  private drivePromise: Promise<drive_v3.Drive> | null = null;
  private readonly workspaceFolderIds = new Map<string, string>();

  constructor() {
    if (!env.GOOGLE_DRIVE_ROOT_FOLDER_ID) {
      throw new Error(
        'GOOGLE_DRIVE_ROOT_FOLDER_ID is required for Google Drive attachment storage.',
      );
    }

    let credentials: Record<string, unknown> | undefined;
    if (env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON) {
      try {
        credentials = JSON.parse(env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON) as Record<string, unknown>;
      } catch {
        throw new Error('GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON must contain valid JSON.');
      }
    }

    this.credentials = credentials;
    this.rootFolderId = env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
  }

  private getDrive(): Promise<drive_v3.Drive> {
    if (!this.drivePromise) {
      this.drivePromise = import('googleapis')
        .then(({ google }) => {
          const auth = new google.auth.GoogleAuth({
            credentials: this.credentials,
            scopes: ['https://www.googleapis.com/auth/drive'],
          });
          return google.drive({ version: 'v3', auth });
        })
        .catch((error) => {
          this.drivePromise = null;
          throw error;
        });
    }
    return this.drivePromise;
  }

  async store(input: StoreAttachmentInput): Promise<StoredAttachment> {
    const drive = await this.getDrive();
    const parentFolderId = await this.getWorkspaceFolderId(input.workspaceId);
    const name = `${input.taskId}-${input.fileName}`;
    const result = await drive.files.create({
      requestBody: {
        name,
        mimeType: input.mimeType,
        parents: [parentFolderId],
      },
      media: {
        mimeType: input.mimeType,
        body: Readable.from(input.buffer),
      },
      fields: 'id,size',
      supportsAllDrives: true,
    });

    const fileId = result.data.id;
    if (!fileId) {
      throw new Error('Google Drive did not return a file identifier.');
    }

    return {
      storageRef: fileId,
      provider: this.provider,
      providerFileId: fileId,
      fileSize: Number(result.data.size || input.buffer.length),
    };
  }

  async open(storageRef: string, providerFileId: string | null): Promise<Readable> {
    const drive = await this.getDrive();
    const fileId = providerFileId || storageRef;
    const result = await drive.files.get(
      { fileId, alt: 'media', supportsAllDrives: true },
      { responseType: 'stream' },
    );
    return result.data as unknown as Readable;
  }

  async delete(storageRef: string, providerFileId: string | null): Promise<void> {
    const drive = await this.getDrive();
    const fileId = providerFileId || storageRef;
    try {
      await drive.files.update({
        fileId,
        requestBody: { trashed: true },
        fields: 'id,trashed',
        supportsAllDrives: true,
      });
    } catch (error: unknown) {
      if ((error as { code?: number })?.code !== 404) throw error;
    }
  }

  async deleteWorkspace(workspaceId: string): Promise<void> {
    this.workspaceFolderIds.delete(workspaceId);
    // Simultaneous first uploads can leave more than one folder with this name (RFA-153).
    const folderIds = await this.listWorkspaceFolderIds(workspaceId, 1000);
    const drive = await this.getDrive();
    for (const fileId of folderIds) {
      try {
        await drive.files.delete({ fileId, supportsAllDrives: true });
      } catch (error: unknown) {
        if ((error as { code?: number })?.code !== 404) throw error;
      }
    }
  }

  private async findWorkspaceFolderId(workspaceId: string): Promise<string | null> {
    const cached = this.workspaceFolderIds.get(workspaceId);
    if (cached) return cached;

    const [folderId = null] = await this.listWorkspaceFolderIds(workspaceId, 1);
    if (folderId) this.workspaceFolderIds.set(workspaceId, folderId);
    return folderId;
  }

  private async listWorkspaceFolderIds(workspaceId: string, limit: number): Promise<string[]> {
    const drive = await this.getDrive();
    const folderName = `workspace-${workspaceId}`;
    const query = [
      `name = '${folderName.replace(/'/g, "\\'")}'`,
      `mimeType = 'application/vnd.google-apps.folder'`,
      `'${this.rootFolderId}' in parents`,
      'trashed = false',
    ].join(' and ');
    const existing = await drive.files.list({
      q: query,
      pageSize: limit,
      fields: 'files(id)',
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
    return (existing.data.files ?? []).flatMap((file) => (file.id ? [file.id] : []));
  }

  private async getWorkspaceFolderId(workspaceId: string): Promise<string> {
    const existingFolderId = await this.findWorkspaceFolderId(workspaceId);
    if (existingFolderId) return existingFolderId;

    const drive = await this.getDrive();
    const folderName = `workspace-${workspaceId}`;
    const created = await drive.files.create({
      requestBody: {
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [this.rootFolderId],
      },
      fields: 'id',
      supportsAllDrives: true,
    });
    const folderId = created.data.id;
    if (!folderId) {
      throw new Error('Google Drive did not return a workspace folder identifier.');
    }
    this.workspaceFolderIds.set(workspaceId, folderId);
    return folderId;
  }
}

class StorageService {
  private readonly adapters: Map<AttachmentStorageProvider, AttachmentStorageAdapter>;
  private readonly activeProvider: AttachmentStorageProvider;

  constructor() {
    this.activeProvider = env.ATTACHMENT_STORAGE_PROVIDER as AttachmentStorageProvider;
    this.adapters = new Map<AttachmentStorageProvider, AttachmentStorageAdapter>([
      ['local', new LocalAttachmentStorageAdapter()],
    ]);
    if (this.activeProvider === 'google_drive') {
      this.adapters.set('google_drive', new GoogleDriveAttachmentStorageAdapter());
    }
  }

  async saveFile(input: StoreAttachmentInput): Promise<StoredAttachment> {
    return this.getAdapter(this.activeProvider).store(input);
  }

  async openFile(input: {
    provider: AttachmentStorageProvider;
    storageRef: string;
    providerFileId: string | null;
  }): Promise<Readable> {
    return this.getAdapter(input.provider).open(input.storageRef, input.providerFileId);
  }

  async deleteFile(input: {
    provider: AttachmentStorageProvider;
    storageRef: string;
    providerFileId: string | null;
  }): Promise<void> {
    await this.getAdapter(input.provider).delete(input.storageRef, input.providerFileId);
  }

  async deleteWorkspace(
    workspaceId: string,
    attachments: WorkspaceStorageAttachment[] = [],
  ): Promise<void> {
    const providers = new Set<AttachmentStorageProvider>([
      this.activeProvider,
      ...attachments.map((attachment) => attachment.storageProvider),
    ]);
    for (const provider of providers) {
      await this.getAdapter(provider).deleteWorkspace(workspaceId);
    }
  }

  private getAdapter(provider: AttachmentStorageProvider): AttachmentStorageAdapter {
    const adapter = this.adapters.get(provider);
    if (!adapter) {
      throw new Error(`Storage provider '${provider}' is not configured on this server.`);
    }
    return adapter;
  }
}

export const storageService = new StorageService();
