import { v4 as uuidv4 } from 'uuid';
import type {
  CommitTestCaseImportInput,
  TestCaseImportAudit,
  TestCaseImportDryRunRow,
  TestCaseImportMode,
  TestCaseImportPreviewResponse,
  TestCaseImportResult,
  TestCaseImportRowError,
  UpdateImportRowRequirementInput,
  UpdateImportRowRequirementResponse,
  UpdateTestCaseInput,
} from '@qlick/contracts';

import { MAX_IMPORT_ROWS } from '@qlick/contracts';
import { Op, type Transaction } from 'sequelize';
import { sequelize } from '../../db/sequelize.js';
import {
  RequirementModel,
  TaskModel,
  TaskRequirementModel,
  TestCaseActivityModel,
  TestCaseImportModel,
  TestCaseImportRowModel,
  TestCaseModel,
  TestCaseRequirementModel,
  TestCaseVersionModel,
  UserModel,
} from '../../db/models/index.js';
import {
  assertCanImportTestCases,
  assertCanReadTestCaseImports,
} from '../../policies/testManagementPolicy.js';
import { applyTestCaseUpdate } from './internal/testCaseService.js';
import { snapshotTestCase } from './testManagementService.js';
import {
  computeContentHash,
  extractSpreadsheetHeaders,
  findIgnoredSpreadsheetHeaders,
  findUnmappedSpreadsheetHeaders,
  getSpreadsheetSheets,
  parseCsvContent,
  parseXlsxContent,
  resolveSpreadsheetColumnMapping,
} from './spreadsheetParser.js';
import { requireActiveMember } from '../../db/repositories/workspaceMemberRepository.js';
import { iso } from '../../utils/dateUtils.js';

/** Label "Type" di spreadsheet tim yang bukan jenis pengujian sistem; dibaca sebagai manual. */
const IGNORED_TEST_TYPE_LABELS = new Set([
  'ui',
  'ux',
  'functional',
  'fungsional',
  'regression',
  'smoke',
  'sanity',
  'usability',
  'uat',
]);

function normalizePriorityAlias(value: string): string {
  return value === 'critical' || value === 'kritis' || value === 'urgent' ? 'high' : value;
}

const SESSION_TTL_MS = 3600 * 1000; // 1 hour

type DefaultedField = 'priority' | 'scenarioKind' | 'testType';

/** Staged row; `defaultedFields` were blank in the sheet, so an update must not overwrite them. */
type StagedImportRow = TestCaseImportDryRunRow & { defaultedFields?: DefaultedField[] };

type RowUpdateOutcome = { kind: 'updated' } | { kind: 'skipped' | 'failed'; reason: string };

const REFUSED_ROW_ERROR = /^(?:FORBIDDEN|BAD_REQUEST|CONFLICT|UNPROCESSABLE_ENTITY): /;

class TestCaseImportService {
  getTemplateCsv(): string {
    const headers = [
      'Test Case ID',
      'Title',
      'Requirement Code',
      'Steps',
      'Expected Result',
      'Test Data',
      'Priority',
      'Scenario Kind',
      'Test Type',
      'Preconditions',
    ];
    const sampleRows = [
      [
        '',
        'Verify returning customer saved card checkout',
        'REQ-001',
        '1. Navigate to /cart\n2. Select saved visa card\n3. Click Confirm Payment',
        'Order confirmation screen is displayed with valid order ID',
        'Saved Visa card ending 4242',
        'high',
        'positive',
        'manual',
        'User is logged in with active cart and saved payment card',
      ],
      [
        '',
        'Reject checkout when payment card has expired',
        'REQ-001',
        '1. Navigate to /cart\n2. Select expired card\n3. Click Confirm Payment',
        'Error banner displayed stating card expired; no charge made',
        'Expired Mastercard ending 1111',
        'medium',
        'negative',
        'manual',
        'User is on checkout screen',
      ],
      [
        '',
        'Handle checkout at the maximum permitted cart value',
        'REQ-001',
        '1. Set cart total to the maximum allowed value\n2. Confirm Payment',
        'Payment succeeds without rounding or limit errors',
        'Maximum permitted cart value',
        'medium',
        'edge',
        'manual',
        'User is logged in with a cart at the documented maximum boundary',
      ],
    ];

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const lines = [headers.join(','), ...sampleRows.map((row) => row.map(escapeCsv).join(','))];
    return lines.join('\n');
  }

  /**
   * Scope impor QA: subtask QA milik pengguna dan Requirement yang tertaut ke Feature-nya
   * (Feature dan seluruh subtask-nya).
   */
  private async loadQaScope(
    workspaceId: string,
    actorId: string,
    qaSubtaskId: string,
    transaction?: Transaction,
  ): Promise<{ requirementIds: Set<string> }> {
    const qaSubtask = await TaskModel.findOne({
      where: { workspaceId, id: qaSubtaskId },
      transaction,
    });
    if (!qaSubtask) {
      throw new Error('NOT_FOUND: QA Subtask tidak ditemukan di workspace ini.');
    }
    if (qaSubtask.deliveryArea !== 'qa' || qaSubtask.assigneeId !== actorId) {
      throw new Error(
        'FORBIDDEN: Hanya QA yang ditugaskan pada subtask ini yang dapat mengimpor Test Case dalam scope QA.',
      );
    }
    if (!qaSubtask.parentTaskId) {
      throw new Error('CONFLICT: Subtask QA harus memiliki parent Feature.');
    }
    const featureId = qaSubtask.parentTaskId;
    const featureTasks = await TaskModel.findAll({
      where: { workspaceId, [Op.or]: [{ id: featureId }, { parentTaskId: featureId }] },
      attributes: ['id'],
      transaction,
    });
    const taskLinks = await TaskRequirementModel.findAll({
      where: { workspaceId, taskId: featureTasks.map((task) => task.id) },
      attributes: ['requirementId'],
      transaction,
    });
    return { requirementIds: new Set(taskLinks.map((link) => link.requirementId)) };
  }

  /** Only filled cells change the Test Case; a row without a real change is skipped. */
  private async updateFromRow(params: {
    actorId: string;
    existingCase: TestCaseModel;
    payload: StagedImportRow;
    resolvedReqId: string;
    importId: string;
    qaSubtaskId?: string;
    transaction: Transaction;
  }): Promise<RowUpdateOutcome> {
    const { actorId, existingCase, payload, resolvedReqId, transaction } = params;
    const { workspaceId } = existingCase;
    const isFilled = (field: DefaultedField) => !payload.defaultedFields?.includes(field);

    const changes: Partial<UpdateTestCaseInput> = {};
    if (payload.title !== existingCase.title) changes.title = payload.title;
    if (isFilled('testType') && payload.testType !== existingCase.testType) {
      changes.testType = payload.testType;
    }
    if (isFilled('priority') && payload.priority !== existingCase.priority) {
      changes.priority = payload.priority;
    }
    if (isFilled('scenarioKind') && payload.scenarioKind !== existingCase.scenarioKind) {
      changes.scenarioKind = payload.scenarioKind;
    }
    for (const field of ['preconditions', 'expectedResult', 'testData'] as const) {
      const value = payload[field];
      if (value && value !== existingCase[field]) changes[field] = value;
    }
    if (
      payload.steps.length > 0 &&
      JSON.stringify(payload.steps) !== JSON.stringify(existingCase.steps)
    ) {
      changes.steps = payload.steps;
    }

    const links = await TestCaseRequirementModel.findAll({
      where: { workspaceId, testCaseId: existingCase.id },
      attributes: ['requirementId'],
      transaction,
    });
    const requirementIds = links.map((link) => link.requirementId);
    if (!requirementIds.includes(resolvedReqId)) {
      changes.requirementIds = [...requirementIds, resolvedReqId];
    }

    if (Object.keys(changes).length === 0) {
      return { kind: 'skipped', reason: 'Dilewati: isinya sama dengan Test Case yang ada.' };
    }

    try {
      await sequelize.transaction({ transaction }, (savepoint) =>
        applyTestCaseUpdate(
          actorId,
          {
            workspaceId,
            testCaseId: existingCase.id,
            qaSubtaskId: params.qaSubtaskId,
            ...changes,
          },
          savepoint,
          { auditMetadata: { importId: params.importId, source: 'spreadsheet_import' } },
        ),
      );
      return { kind: 'updated' };
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (!REFUSED_ROW_ERROR.test(message)) throw error;
      return { kind: 'failed', reason: message.replace(REFUSED_ROW_ERROR, '') };
    }
  }

  async previewImport(
    workspaceId: string,
    actorId: string,
    fileName: string,
    fileBuffer: Buffer | string,
    mimeType = '',
    sheetName?: string,
    columnMapping?: Record<string, string>,
    qaSubtaskId?: string,
  ): Promise<TestCaseImportPreviewResponse> {
    const membership = await requireActiveMember(workspaceId, actorId);
    assertCanImportTestCases(membership.role);

    const isBuffer = Buffer.isBuffer(fileBuffer);
    const contentHash = computeContentHash(fileBuffer);
    const availableSheets = isBuffer ? getSpreadsheetSheets(fileBuffer, mimeType) : ['Sheet1'];
    const selectedSheet =
      sheetName && availableSheets.includes(sheetName) ? sheetName : availableSheets[0] || 'Sheet1';
    const headers = extractSpreadsheetHeaders(fileBuffer, mimeType, selectedSheet);
    const resolvedColumnMapping = resolveSpreadsheetColumnMapping(headers, columnMapping);
    const unmappedHeaders = findUnmappedSpreadsheetHeaders(headers, columnMapping);
    const ignoredHeaders = findIgnoredSpreadsheetHeaders(headers).filter(
      (header) => !columnMapping?.[header.trim()],
    );
    // Tanpa subtask QA, Requirement cukup ada dan aktif di Workspace; dengan subtask QA, Requirement
    // harus tertaut ke Feature subtask itu. Baris di luar itu ditolak dan perlu disesuaikan QA.
    const qaScope = qaSubtaskId ? await this.loadQaScope(workspaceId, actorId, qaSubtaskId) : null;

    const parsedRows = isBuffer
      ? parseXlsxContent(fileBuffer, selectedSheet, resolvedColumnMapping)
      : parseCsvContent(fileBuffer.toString(), resolvedColumnMapping);

    if (parsedRows.length === 0) {
      throw new Error('BAD_REQUEST: The uploaded file contains no valid data rows or headers.');
    }

    if (parsedRows.length > MAX_IMPORT_ROWS) {
      throw new Error(`BAD_REQUEST: Spreadsheet exceeds maximum limit of ${MAX_IMPORT_ROWS} rows.`);
    }

    const [requirements, existingTestCases] = await Promise.all([
      RequirementModel.findAll({
        where: { workspaceId },
        attributes: ['id', 'code', 'title', 'status'],
      }),
      TestCaseModel.findAll({
        where: { workspaceId },
        attributes: ['id', 'externalReference', 'status'],
      }),
    ]);

    const reqByCode = new Map<string, { id: string; status: string }>();
    for (const req of requirements) {
      reqByCode.set(req.code.trim().toUpperCase(), { id: req.id, status: req.status });
    }

    const existingByExtRef = new Map<string, { id: string; status: string }>();
    for (const tc of existingTestCases) {
      if (tc.externalReference) {
        existingByExtRef.set(tc.externalReference.trim().toUpperCase(), {
          id: tc.id,
          status: tc.status,
        });
      }
    }

    const seenExtRefsInFile = new Set<string>();
    const dryRunRows: TestCaseImportDryRunRow[] = [];
    const defaultedFieldsByRow = new Map<number, DefaultedField[]>();
    let validCount = 0;
    let invalidCount = 0;
    let duplicateCount = 0;

    for (const row of parsedRows) {
      const errors = unmappedHeaders.map(
        (header) =>
          `Column "${header}" is not recognized. Map it to a Test Case field before importing row ${row.rowNumber}.`,
      );
      const data = row.data;

      const extRefRaw = (data.external_reference || '').trim();
      const extRef = extRefRaw.length > 0 ? extRefRaw : null;
      const title = (data.title || '').trim();
      const reqCode = (data.requirement_code || '').trim();
      const stepsRaw = data.steps || '';
      const expectedResult = (data.expected_result || '').trim() || null;
      const testData = (data.test_data || '').trim() || null;
      const preconditions = (data.preconditions || '').trim() || null;

      // Normalize Priority
      let priority: 'high' | 'medium' | 'low' = 'medium';
      const rawPriority = normalizePriorityAlias((data.priority || '').trim().toLowerCase());
      if (rawPriority === 'high' || rawPriority === 'medium' || rawPriority === 'low') {
        priority = rawPriority;
      } else if (rawPriority.length > 0) {
        errors.push(`Invalid priority "${data.priority}". Allowed: high, medium, low.`);
      }

      // Normalize Scenario Kind
      let scenarioKind: 'positive' | 'negative' | 'edge' = 'positive';
      let rawScenario = (data.scenario_kind || '').trim().toLowerCase();
      let rawTypeInput = (data.test_type || '').trim().toLowerCase();
      // Spreadsheet tim memakai kolom "Type" untuk jenis skenario (Positive/Negative/Edge) dan
      // label area uji (UI, Functional, ...). Nilai skenario di kolom itu dibaca sebagai skenario.
      if (!rawScenario && ['positive', 'negative', 'edge'].includes(rawTypeInput)) {
        rawScenario = rawTypeInput;
        rawTypeInput = '';
      } else if (IGNORED_TEST_TYPE_LABELS.has(rawTypeInput)) {
        rawTypeInput = '';
      }
      if (rawScenario === 'positive' || rawScenario === 'negative' || rawScenario === 'edge') {
        scenarioKind = rawScenario;
      } else if (rawScenario.length > 0) {
        errors.push(
          `Invalid scenario kind "${data.scenario_kind}". Allowed: positive, negative, edge.`,
        );
      }

      // Normalize Test Type
      let testType: 'manual' | 'e2e' | 'integration' | 'unit' = 'manual';
      const rawType = rawTypeInput;
      if (['manual', 'e2e', 'integration', 'unit'].includes(rawType)) {
        testType = rawType as typeof testType;
      } else if (rawType.length > 0) {
        errors.push(
          `Invalid test type "${data.test_type}". Allowed: manual, e2e, integration, unit.`,
        );
      }

      // Validate Title
      if (!title) {
        errors.push('Test Case Title is required.');
      } else if (title.length > 255) {
        errors.push('Test Case Title must not exceed 255 characters.');
      }

      // Validate Requirement Code
      let resolvedReqId: string | null = null;
      if (!reqCode) {
        errors.push('Requirement Code is required (e.g. REQ-001).');
      } else {
        const found = reqByCode.get(reqCode.toUpperCase());
        if (!found) {
          errors.push(
            `Requirement "${reqCode}" tidak ada di aplikasi. Baris tidak diimpor; sesuaikan kode Requirement di spreadsheet.`,
          );
        } else if (found.status !== 'active') {
          errors.push(
            `Requirement "${reqCode}" is not active (${found.status}). Only active requirements can be mapped.`,
          );
        } else if (qaScope && !qaScope.requirementIds.has(found.id)) {
          errors.push(
            `Requirement "${reqCode}" tidak ditautkan ke Feature ini. Baris tidak diimpor; sesuaikan kode Requirement di spreadsheet.`,
          );
        } else {
          resolvedReqId = found.id;
        }
      }

      // Steps parsing
      let steps: string[] = [];
      if (stepsRaw.length > 0) {
        steps = stepsRaw
          .split(/\r?\n/)
          .map((s) => s.trim().replace(/^(?:\d+[.)]|[-•*])\s+/, ''))
          .filter((s) => s.length > 0);
      }

      // Check external reference duplicates
      let isDuplicate = false;
      let existingTestCaseId: string | null = null;
      if (extRef) {
        const normalized = extRef.toUpperCase();
        if (seenExtRefsInFile.has(normalized)) {
          isDuplicate = true;
          errors.push(`Duplicate external reference "${extRef}" appears multiple times in file.`);
        } else {
          seenExtRefsInFile.add(normalized);
        }

        const dbMatch = existingByExtRef.get(normalized);
        if (dbMatch) {
          isDuplicate = true;
          existingTestCaseId = dbMatch.id;
        }
      }

      if (isDuplicate) duplicateCount++;
      const isValid = errors.length === 0;
      if (isValid) validCount++;
      else invalidCount++;

      const defaultedFields: DefaultedField[] = [];
      if (!rawPriority) defaultedFields.push('priority');
      if (!rawScenario) defaultedFields.push('scenarioKind');
      if (!rawType) defaultedFields.push('testType');
      defaultedFieldsByRow.set(row.rowNumber, defaultedFields);

      dryRunRows.push({
        sourceRowNumber: row.rowNumber,
        externalReference: extRef,
        title,
        requirementCode: reqCode,
        resolvedRequirementId: resolvedReqId,
        testType,
        priority,
        scenarioKind,
        preconditions,
        steps,
        expectedResult,
        testData,
        status: 'draft',
        isValid,
        validationErrors: errors,
        isDuplicate,
        existingTestCaseId,
      });
    }

    const importSessionId = uuidv4();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    // Save server-side staging record
    await sequelize.transaction(async (transaction) => {
      await TestCaseImportModel.create(
        {
          id: importSessionId,
          workspaceId,
          actorId,
          sourceFileName: fileName,
          contentHash,
          templateVersion: '1.0',
          mode: 'create_only',
          status: 'in_progress',
          totalRows: dryRunRows.length,
          createdRows: 0,
          updatedRows: 0,
          skippedRows: 0,
          failedRows: 0,
        },
        { transaction },
      );

      for (const row of dryRunRows) {
        await TestCaseImportRowModel.create(
          {
            importId: importSessionId,
            sourceRowNumber: row.sourceRowNumber,
            externalReference: row.externalReference,
            parsedPayload: {
              ...row,
              sheetName: selectedSheet,
              defaultedFields: defaultedFieldsByRow.get(row.sourceRowNumber) ?? [],
            },
            outcome: row.isValid ? (row.isDuplicate ? 'skipped' : 'created') : 'failed',
            validationErrors: row.validationErrors.length > 0 ? row.validationErrors : null,
            testCaseId: row.existingTestCaseId || null,
          },
          { transaction },
        );
      }
    });

    return {
      importSessionId,
      fileName,
      contentHash,
      templateVersion: '1.0',
      totalRows: dryRunRows.length,
      validRows: validCount,
      invalidRows: invalidCount,
      duplicateRows: duplicateCount,
      availableSheets,
      selectedSheet,
      headers,
      columnMapping: resolvedColumnMapping,
      unmappedHeaders,
      ignoredHeaders,
      allowedRequirementCodes: qaScope
        ? requirements
            .filter((req) => req.status === 'active' && qaScope.requirementIds.has(req.id))
            .map((req) => req.code)
            .sort()
        : [],
      expiresAt: expiresAt.toISOString(),
      rows: dryRunRows,
    };
  }

  /**
   * Koreksi manual kode Requirement baris pratinjau. Hanya mengubah data staging sesi impor
   * ini (sheet asli tidak disentuh); kode baru divalidasi dengan aturan yang sama seperti
   * pratinjau (ada, aktif, dan tertaut ke Feature subtask QA).
   */
  async updateStagedRowRequirement(
    workspaceId: string,
    actorId: string,
    input: UpdateImportRowRequirementInput,
  ): Promise<UpdateImportRowRequirementResponse> {
    const membership = await requireActiveMember(workspaceId, actorId);
    assertCanImportTestCases(membership.role);

    const reqCode = input.requirementCode.trim();
    const requirement = await RequirementModel.findOne({
      where: { workspaceId, code: { [Op.iLike]: reqCode } },
      attributes: ['id', 'code', 'status'],
    });
    if (!requirement) {
      throw new Error(`BAD_REQUEST: Requirement "${reqCode}" tidak ada di aplikasi.`);
    }
    if (requirement.status !== 'active') {
      throw new Error(`BAD_REQUEST: Requirement "${requirement.code}" tidak aktif.`);
    }
    const qaScope = input.qaSubtaskId
      ? await this.loadQaScope(workspaceId, actorId, input.qaSubtaskId)
      : null;
    if (qaScope && !qaScope.requirementIds.has(requirement.id)) {
      throw new Error(
        `BAD_REQUEST: Requirement "${requirement.code}" tidak ditautkan ke Feature ini.`,
      );
    }

    return sequelize.transaction(async (transaction) => {
      const staged = await TestCaseImportModel.findOne({
        where: { id: input.importSessionId, workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!staged) throw new Error('NOT_FOUND: Import session not found or invalid.');
      if (staged.actorId !== actorId) {
        throw new Error('FORBIDDEN: You do not own this import session.');
      }
      if (staged.status !== 'in_progress') {
        throw new Error('BAD_REQUEST: Sesi impor ini sudah selesai.');
      }

      const rows = await TestCaseImportRowModel.findAll({
        where: { importId: input.importSessionId },
        order: [['sourceRowNumber', 'ASC']],
        transaction,
      });
      const targets = new Set(input.sourceRowNumbers);
      const updatedRows: TestCaseImportDryRunRow[] = [];
      let validRows = 0;
      let invalidRows = 0;
      let duplicateRows = 0;

      for (const row of rows) {
        const payload = row.parsedPayload as TestCaseImportDryRunRow;
        if (targets.has(row.sourceRowNumber)) {
          const remaining = (payload.validationErrors || []).filter(
            (message) => !message.startsWith('Requirement'),
          );
          const isValid = remaining.length === 0;
          const next: TestCaseImportDryRunRow = {
            ...payload,
            requirementCode: requirement.code,
            resolvedRequirementId: requirement.id,
            validationErrors: remaining,
            isValid,
          };
          await row.update(
            {
              parsedPayload: next,
              outcome: isValid ? (next.isDuplicate ? 'skipped' : 'created') : 'failed',
              validationErrors: remaining.length > 0 ? remaining : null,
            },
            { transaction },
          );
          updatedRows.push(next);
          if (next.isValid) validRows++;
          else invalidRows++;
          if (next.isDuplicate) duplicateRows++;
        } else {
          if (payload.isValid) validRows++;
          else invalidRows++;
          if (payload.isDuplicate) duplicateRows++;
        }
      }

      if (updatedRows.length !== targets.size) {
        throw new Error('BAD_REQUEST: Ada baris yang bukan bagian dari sesi impor ini.');
      }
      return { rows: updatedRows, validRows, invalidRows, duplicateRows };
    });
  }

  async commitImport(
    actorId: string,
    input: CommitTestCaseImportInput,
  ): Promise<TestCaseImportResult> {
    const { workspaceId, importSessionId, contentHash, mode } = input;

    const result = await sequelize.transaction(
      async (transaction): Promise<TestCaseImportResult | 'expired'> => {
        const membership = await requireActiveMember(workspaceId, actorId, transaction);
        assertCanImportTestCases(membership.role);

        // Verify server-side staged session with row lock

        const stagedImport = await TestCaseImportModel.findOne({
          where: { id: importSessionId, workspaceId },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        if (!stagedImport) {
          throw new Error('NOT_FOUND: Import session not found or invalid.');
        }

        if (stagedImport.actorId !== actorId) {
          throw new Error('FORBIDDEN: You do not own this import session.');
        }

        if (stagedImport.contentHash !== contentHash) {
          throw new Error(
            'BAD_REQUEST: Content hash mismatch. The uploaded file has been modified.',
          );
        }

        // Idempotent replay: if session is already completed, return existing final result without re-executing
        if (stagedImport.status === 'completed') {
          const failedRowRecords = await TestCaseImportRowModel.findAll({
            where: { importId: importSessionId, outcome: 'failed' },
            order: [['sourceRowNumber', 'ASC']],
            transaction,
          });
          const replayErrors: TestCaseImportRowError[] = failedRowRecords.map((r) => ({
            rowNumber: r.sourceRowNumber,
            externalReference: r.externalReference,
            error: (r.validationErrors || []).join('; ') || 'Row failed validation.',
          }));
          return {
            importId: stagedImport.id,
            workspaceId,
            sourceFileName: stagedImport.sourceFileName,
            mode: stagedImport.mode as TestCaseImportMode,
            status: 'completed' as const,
            totalRows: stagedImport.totalRows,
            createdRows: stagedImport.createdRows,
            updatedRows: stagedImport.updatedRows,
            skippedRows: stagedImport.skippedRows,
            failedRows: stagedImport.failedRows,
            createdAt: iso(stagedImport.createdAt),
            completedAt: iso(stagedImport.completedAt || stagedImport.createdAt),
            errors: replayErrors,
          };
        }

        if (stagedImport.status === 'failed') {
          throw new Error(
            'BAD_REQUEST: This import session has failed and cannot be committed. Please preview a new import.',
          );
        }

        if (stagedImport.status !== 'in_progress') {
          throw new Error('BAD_REQUEST: Import session is not in a valid state to commit.');
        }

        const elapsed = Date.now() - new Date(stagedImport.createdAt).getTime();
        if (elapsed > SESSION_TTL_MS) {
          await stagedImport.update(
            { status: 'failed', completedAt: new Date(), failedRows: stagedImport.totalRows },
            { transaction },
          );
          return 'expired';
        }

        // Re-fetch current database requirements & test cases in this workspace
        const [requirements, existingTestCases] = await Promise.all([
          RequirementModel.findAll({
            where: { workspaceId },
            attributes: ['id', 'code', 'status'],
            transaction,
          }),
          TestCaseModel.findAll({
            where: { workspaceId },
            ...(mode === 'update' ? {} : { attributes: ['id', 'externalReference', 'status'] }),
            transaction,
          }),
        ]);

        const reqByCode = new Map<string, { id: string; status: string }>();
        for (const req of requirements) {
          reqByCode.set(req.code.trim().toUpperCase(), { id: req.id, status: req.status });
        }

        const existingByExtRef = new Map<string, TestCaseModel>();
        for (const tc of existingTestCases) {
          if (tc.externalReference) {
            existingByExtRef.set(tc.externalReference.trim().toUpperCase(), tc);
          }
        }

        const qaScope = input.qaSubtaskId
          ? await this.loadQaScope(workspaceId, actorId, input.qaSubtaskId, transaction)
          : null;
        const scopedReqIds = qaScope ? qaScope.requirementIds : null;

        const stagedRows = await TestCaseImportRowModel.findAll({
          where: { importId: importSessionId },
          order: [['sourceRowNumber', 'ASC']],
          transaction,
        });

        let createdRows = 0;
        let updatedRows = 0;
        let skippedRows = 0;
        let failedRows = 0;
        const errors: TestCaseImportRowError[] = [];

        for (const stagedRow of stagedRows) {
          const payload = (stagedRow.parsedPayload || {}) as StagedImportRow;
          const extRef = (payload.externalReference || '').trim() || null;
          const title = (payload.title || '').trim();
          const reqCode = (payload.requirementCode || '').trim();

          // If the row already failed during preview dry-run, reject it consistently
          if (
            stagedRow.outcome === 'failed' ||
            (stagedRow.validationErrors && stagedRow.validationErrors.length > 0)
          ) {
            failedRows++;
            const errorMsg =
              (stagedRow.validationErrors || []).join('; ') ||
              'Row failed validation during preview.';
            errors.push({
              rowNumber: stagedRow.sourceRowNumber,
              externalReference: extRef,
              error: errorMsg,
            });
            continue;
          }

          // Strict server-side re-validation
          const rowValidationErrors: string[] = [];

          if (!title) {
            rowValidationErrors.push('Test Case Title is required.');
          } else if (title.length > 255) {
            rowValidationErrors.push('Test Case Title must not exceed 255 characters.');
          }

          let resolvedReqId: string | null = null;
          if (!reqCode) {
            rowValidationErrors.push('Requirement Code is required (e.g. REQ-001).');
          } else {
            const req = reqByCode.get(reqCode.toUpperCase());
            if (!req) {
              rowValidationErrors.push(
                `Requirement code "${reqCode}" not found in this workspace.`,
              );
            } else if (req.status !== 'active') {
              rowValidationErrors.push(
                `Requirement "${reqCode}" is not active (${req.status}). Only active requirements can be mapped.`,
              );
            } else {
              resolvedReqId = req.id;
              if (scopedReqIds && !scopedReqIds.has(resolvedReqId)) {
                rowValidationErrors.push(
                  `Requirement "${reqCode}" belum ditautkan ke subtask di Feature ini.`,
                );
              }
            }
          }

          // Strict Priority
          let priority: 'high' | 'medium' | 'low' = 'medium';
          const rawPriority = (payload.priority || '').trim().toLowerCase();
          if (rawPriority === 'high' || rawPriority === 'medium' || rawPriority === 'low') {
            priority = rawPriority;
          } else if (rawPriority.length > 0) {
            rowValidationErrors.push(
              `Invalid priority "${payload.priority}". Allowed: high, medium, low.`,
            );
          }

          // Strict Scenario Kind
          let scenarioKind: 'positive' | 'negative' | 'edge' = 'positive';
          const rawScenario = (payload.scenarioKind || '').trim().toLowerCase();
          if (rawScenario === 'positive' || rawScenario === 'negative' || rawScenario === 'edge') {
            scenarioKind = rawScenario;
          } else if (rawScenario.length > 0) {
            rowValidationErrors.push(
              `Invalid scenario kind "${payload.scenarioKind}". Allowed: positive, negative, edge.`,
            );
          }

          // Strict Test Type
          let testType: 'manual' | 'e2e' | 'integration' | 'unit' = 'manual';
          const rawType = (payload.testType || '').trim().toLowerCase();
          if (['manual', 'e2e', 'integration', 'unit'].includes(rawType)) {
            testType = rawType as typeof testType;
          } else if (rawType.length > 0) {
            rowValidationErrors.push(
              `Invalid test type "${payload.testType}". Allowed: manual, e2e, integration, unit.`,
            );
          }

          if (rowValidationErrors.length > 0 || !resolvedReqId) {
            failedRows++;
            const errorMsg = rowValidationErrors.join('; ') || 'Row failed validation.';
            errors.push({
              rowNumber: stagedRow.sourceRowNumber,
              externalReference: extRef,
              error: errorMsg,
            });
            await stagedRow.update(
              { outcome: 'failed', validationErrors: rowValidationErrors },
              { transaction },
            );
            continue;
          }

          // Check duplicate
          let existingCase: TestCaseModel | undefined;
          if (extRef) {
            existingCase = existingByExtRef.get(extRef.toUpperCase());
          }

          if (existingCase) {
            if (mode === 'create_only') {
              skippedRows++;
              await stagedRow.update(
                {
                  outcome: 'skipped',
                  validationErrors: ['Skipped: external reference already exists in workspace.'],
                  testCaseId: existingCase.id,
                },
                { transaction },
              );
            } else {
              // Reuse the edit rules: an executed active Test Case gets a new revision that needs a
              // retest. A savepoint keeps one refused row from undoing the others.
              const outcome = await this.updateFromRow({
                actorId,
                existingCase,
                payload,
                resolvedReqId,
                importId: stagedImport.id,
                qaSubtaskId: input.qaSubtaskId,
                transaction,
              });
              if (outcome.kind === 'failed') {
                failedRows++;
                errors.push({
                  rowNumber: stagedRow.sourceRowNumber,
                  externalReference: extRef,
                  error: outcome.reason,
                });
              } else if (outcome.kind === 'skipped') {
                skippedRows++;
              } else {
                updatedRows++;
              }
              await stagedRow.update(
                {
                  outcome: outcome.kind,
                  validationErrors: outcome.kind === 'updated' ? null : [outcome.reason],
                  testCaseId: existingCase.id,
                },
                { transaction },
              );
            }
          } else {
            // ADR-058: imported rows carry no Acceptance Criterion, so they start as drafts.
            const createdCase = await TestCaseModel.create(
              {
                workspaceId,
                externalReference: extRef,
                title,
                description: null,
                testType,
                priority,
                status: 'draft',
                preconditions: payload.preconditions || null,
                steps: payload.steps || [],
                expectedResult: payload.expectedResult || null,
                testData: payload.testData || null,
                scenarioKind,
                source: 'spreadsheet_import',
                createdBy: actorId,
              },
              { transaction },
            );

            if (createdCase.externalReference) {
              existingByExtRef.set(createdCase.externalReference.toUpperCase(), createdCase);
            }

            await TestCaseRequirementModel.create(
              {
                workspaceId,
                testCaseId: createdCase.id,
                requirementId: resolvedReqId,
                linkedBy: actorId,
              },
              { transaction },
            );

            const initialVersion = await TestCaseVersionModel.create(
              {
                workspaceId,
                testCaseId: createdCase.id,
                revision: 1,
                lifecycleStatus: 'draft',
                definitionSnapshot: snapshotTestCase(createdCase, [resolvedReqId]),
                authoredBy: actorId,
                origin: 'native_revision',
              },
              { transaction },
            );

            await TestCaseActivityModel.create(
              {
                workspaceId,
                testCaseId: createdCase.id,
                testCaseVersionId: initialVersion.id,
                actorId,
                action: 'test_case_created',
                metadata: {
                  importId: stagedImport.id,
                  source: 'spreadsheet_import',
                  externalReference: createdCase.externalReference,
                  revision: 1,
                },
              },
              { transaction },
            );

            createdRows++;
            await stagedRow.update(
              {
                outcome: 'created',
                validationErrors: null,
                testCaseId: createdCase.id,
              },
              { transaction },
            );
          }
        }

        const completedAt = new Date();
        const importStatus =
          failedRows > 0 && createdRows === 0 && updatedRows === 0 ? 'failed' : 'completed';
        await stagedImport.update(
          {
            mode,
            status: importStatus,
            createdRows,
            updatedRows,
            skippedRows,
            failedRows,
            completedAt,
          },
          { transaction },
        );

        return {
          importId: stagedImport.id,
          workspaceId,
          sourceFileName: stagedImport.sourceFileName,
          mode,
          status: importStatus,
          totalRows: stagedRows.length,

          createdRows,
          updatedRows,
          skippedRows,
          failedRows,
          createdAt: iso(stagedImport.createdAt),
          completedAt: iso(completedAt),
          errors,
        };
      },
    );

    if (result === 'expired') {
      throw new Error(
        'BAD_REQUEST: Import preview session has expired. Please re-upload the file.',
      );
    }

    return result;
  }

  async listImportAudits(workspaceId: string, actorId: string): Promise<TestCaseImportAudit[]> {
    const membership = await requireActiveMember(workspaceId, actorId);
    assertCanReadTestCaseImports(membership.role);

    const imports = await TestCaseImportModel.findAll({
      where: { workspaceId },
      include: [{ model: UserModel, as: 'importer', attributes: ['id', 'name', 'email'] }],
      order: [['createdAt', 'DESC']],
      limit: 50,
    });

    return imports.map((imp) => {
      const importer = (imp as TestCaseImportModel & { importer?: UserModel }).importer;
      return {
        id: imp.id,
        workspaceId: imp.workspaceId,
        actorId: imp.actorId,
        actorName: importer?.name || importer?.email || null,
        sourceFileName: imp.sourceFileName,
        contentHash: imp.contentHash,
        templateVersion: imp.templateVersion,
        mode: imp.mode,
        status: imp.status,
        totalRows: imp.totalRows,
        createdRows: imp.createdRows,
        updatedRows: imp.updatedRows,
        skippedRows: imp.skippedRows,
        failedRows: imp.failedRows,
        createdAt: iso(imp.createdAt),
        completedAt: imp.completedAt ? iso(imp.completedAt) : null,
      };
    });
  }

  async getImportErrorReportCsv(
    workspaceId: string,
    importId: string,
    actorId: string,
  ): Promise<string> {
    const membership = await requireActiveMember(workspaceId, actorId);
    assertCanReadTestCaseImports(membership.role);

    const importRecord = await TestCaseImportModel.findOne({
      where: { id: importId, workspaceId },
    });
    if (!importRecord) {
      throw new Error('NOT_FOUND: Import record not found.');
    }

    const failedRows = await TestCaseImportRowModel.findAll({
      where: { importId, outcome: 'failed' },
      order: [['sourceRowNumber', 'ASC']],
    });

    const headers = ['Row Number', 'External Reference', 'Errors'];
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...failedRows.map((r) =>
        [
          String(r.sourceRowNumber),
          escapeCsv(r.externalReference || ''),
          escapeCsv(
            Array.isArray(r.validationErrors) ? r.validationErrors.join('; ') : 'Validation error',
          ),
        ].join(','),
      ),
    ];

    return lines.join('\n');
  }
}

export const testCaseImportService = new TestCaseImportService();
