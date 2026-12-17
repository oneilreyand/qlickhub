import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { MAX_IMPORT_ROWS } from '@qlick/contracts';

export interface ParsedSpreadsheetRow {
  rowNumber: number;
  data: Record<string, string>;
}

const xmlTagPrefix = '(?:[A-Za-z_][\\w.-]*:)?';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function decodeXmlText(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Standard RFC 4180 CSV parser supporting quoted values, embedded newlines, and escaped quotes.
 */
export function parseCsvContent(
  content: string,
  columnMapping?: Record<string, string>,
): ParsedSpreadsheetRow[] {
  const cleanContent = content.replace(/^\uFEFF/, ''); // strip BOM
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuote = false;

  for (let i = 0; i < cleanContent.length; i++) {
    const char = cleanContent[i];
    const nextChar = cleanContent[i + 1];

    if (insideQuote) {
      if (char === '"') {
        if (nextChar === '"') {
          currentField += '"';
          i++; // skip escaped quote
        } else {
          insideQuote = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        insideQuote = true;
      } else if (char === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\r') {
        if (nextChar === '\n') i++;
        currentRow.push(currentField.trim());
        currentField = '';
        if (currentRow.some((field) => field.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
      } else if (char === '\n') {
        currentRow.push(currentField.trim());
        currentField = '';
        if (currentRow.some((field) => field.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
      } else {
        currentField += char;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((field) => field.length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length < 2) return [];

  const rawHeaders = rows[0];
  const headers = rawHeaders.map((h) => resolveHeader(h, columnMapping));
  const parsedRows: ParsedSpreadsheetRow[] = [];

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
    if (parsedRows.length >= MAX_IMPORT_ROWS) {
      throw new Error(`BAD_REQUEST: Spreadsheet exceeds maximum limit of ${MAX_IMPORT_ROWS} rows.`);
    }

    const row = rows[rowIndex];
    const data: Record<string, string> = {};
    let hasAnyValue = false;
    for (let colIndex = 0; colIndex < headers.length; colIndex++) {
      const header = headers[colIndex];
      const value = row[colIndex] || '';
      if (value.length > 0) hasAnyValue = true;
      if (header) data[header] = value;
    }
    if (hasAnyValue) {
      parsedRows.push({
        rowNumber: rowIndex + 1, // 1-indexed (row 1 is header)
        data,
      });
    }
  }

  return parsedRows;
}

/**
 * Lightweight ZIP / XLSX extractor for reading shared strings and worksheet xml.
 */
function unzipBuffer(buffer: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  let offset = 0;

  while (offset < buffer.length - 4) {
    const signature = buffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) {
      break;
    }

    const compressionMethod = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLength = buffer.readUInt16LE(offset + 26);
    const extraFieldLength = buffer.readUInt16LE(offset + 28);

    const fileName = buffer.toString('utf8', offset + 30, offset + 30 + fileNameLength);
    const fileDataOffset = offset + 30 + fileNameLength + extraFieldLength;
    const compressedData = buffer.subarray(fileDataOffset, fileDataOffset + compressedSize);

    let fileContent: Buffer;
    if (compressionMethod === 0) {
      fileContent = compressedData;
    } else if (compressionMethod === 8) {
      try {
        fileContent = inflateRawSync(compressedData);
      } catch {
        fileContent = Buffer.alloc(0);
      }
    } else {
      fileContent = Buffer.alloc(0);
    }

    files.set(fileName, fileContent);
    offset = fileDataOffset + compressedSize;
  }

  return files;
}

/**
 * Discover available sheet names in an XLSX file.
 */
export function getSpreadsheetSheets(buffer: Buffer, mimeType = ''): string[] {
  if (
    mimeType.includes('csv') ||
    (!mimeType.includes('spreadsheet') &&
      !mimeType.includes('excel') &&
      !mimeType.includes('openxmlformats'))
  ) {
    // Check if buffer looks like zip
    if (buffer.length < 4 || buffer.readUInt32LE(0) !== 0x04034b50) {
      return ['Sheet1'];
    }
  }

  try {
    const files = unzipBuffer(buffer);
    const workbookXml = files.get('xl/workbook.xml')?.toString('utf8') || '';
    if (!workbookXml) return ['Sheet1'];

    const sheetNames: string[] = [];
    const sheetRegex = new RegExp(`<${xmlTagPrefix}sheet\\s+[^>]*name="([^"]+)"[^>]*>`, 'g');
    let match: RegExpExecArray | null;
    while ((match = sheetRegex.exec(workbookXml)) !== null) {
      sheetNames.push(match[1]);
    }

    return sheetNames.length > 0 ? sheetNames : ['Sheet1'];
  } catch {
    return ['Sheet1'];
  }
}

function parseSharedStringsXml(sharedStringsXml: string): string[] {
  const sharedStrings: string[] = [];
  const siRegex = new RegExp(`<${xmlTagPrefix}si>(.*?)</${xmlTagPrefix}si>`, 'gs');
  let siMatch: RegExpExecArray | null;
  while ((siMatch = siRegex.exec(sharedStringsXml)) !== null) {
    const textMatches =
      siMatch[1].match(
        new RegExp(`<${xmlTagPrefix}t(?:\\s+[^>]*)?>(.*?)</${xmlTagPrefix}t>`, 'gs'),
      ) || [];
    const text = textMatches.map((t) => t.replace(/<[^>]+>/g, '')).join('');
    sharedStrings.push(decodeXmlText(text));
  }
  return sharedStrings;
}

/**
 * Parse an XLSX file buffer into spreadsheet rows with sheet selection and column mapping.

 */
export function parseXlsxContent(
  buffer: Buffer,
  selectedSheetName?: string,
  columnMapping?: Record<string, string>,
): ParsedSpreadsheetRow[] {
  try {
    const files = unzipBuffer(buffer);
    const sharedStringsXml = files.get('xl/sharedStrings.xml')?.toString('utf8') || '';
    const workbookXml = files.get('xl/workbook.xml')?.toString('utf8') || '';
    const relsXml = files.get('xl/_rels/workbook.xml.rels')?.toString('utf8') || '';

    // Determine target worksheet xml file
    let targetWorksheetPath = 'xl/worksheets/sheet1.xml';

    if (selectedSheetName && workbookXml) {
      const sheetRegex = new RegExp(
        `<${xmlTagPrefix}sheet\\s+[^>]*name="${escapeRegExp(selectedSheetName)}"[^>]*r:id="([^"]+)"`,
        'i',
      );
      const sheetMatch = sheetRegex.exec(workbookXml);
      if (sheetMatch && relsXml) {
        const rId = sheetMatch[1];
        const relRegex = new RegExp(
          `<${xmlTagPrefix}Relationship\\s+[^>]*Id="${escapeRegExp(rId)}"[^>]*Target="([^"]+)"`,
          'i',
        );
        const relMatch = relRegex.exec(relsXml);
        if (relMatch) {
          const target = relMatch[1];
          targetWorksheetPath = target.startsWith('worksheets/')
            ? `xl/${target}`
            : target.startsWith('xl/')
              ? target
              : `xl/worksheets/${target}`;
        }
      }
    }

    let worksheetXml = files.get(targetWorksheetPath)?.toString('utf8') || '';
    if (!worksheetXml) {
      worksheetXml =
        files.get('xl/worksheets/sheet1.xml')?.toString('utf8') ||
        files.get('xl/worksheets/sheet.xml')?.toString('utf8') ||
        '';
    }
    if (!worksheetXml) {
      return parseCsvContent(buffer.toString('utf8'), columnMapping);
    }

    const sharedStrings = parseSharedStringsXml(sharedStringsXml);

    // Extract sheet rows

    const rowRegex = new RegExp(
      `<${xmlTagPrefix}row\\s+r="(\\d+)"[^>]*>(.*?)</${xmlTagPrefix}row>`,
      'gs',
    );
    const rawRows: { rowNum: number; cells: Record<string, string> }[] = [];
    let rowMatch: RegExpExecArray | null;

    while ((rowMatch = rowRegex.exec(worksheetXml)) !== null) {
      const rowNum = parseInt(rowMatch[1], 10);
      const rowContent = rowMatch[2];
      const cells: Record<string, string> = {};

      const cellRegex = new RegExp(
        `<${xmlTagPrefix}c\\s+r="([A-Z]+)\\d+"(?:[^>]*?t="([a-zA-Z]+)")?[^>]*>(?:<${xmlTagPrefix}v>(.*?)</${xmlTagPrefix}v>|<${xmlTagPrefix}is><${xmlTagPrefix}t>(.*?)</${xmlTagPrefix}t></${xmlTagPrefix}is>)?</${xmlTagPrefix}c>`,
        'gs',
      );
      let cellMatch: RegExpExecArray | null;

      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        const colLetter = cellMatch[1];
        const cellType = cellMatch[2];
        const rawValue = cellMatch[3] !== undefined ? cellMatch[3] : cellMatch[4] || '';

        let value = rawValue;
        if (cellType === 's') {
          const stringIndex = parseInt(rawValue, 10);
          value = sharedStrings[stringIndex] || '';
        }
        cells[colLetter] = decodeXmlText(value).trim();
      }

      rawRows.push({ rowNum, cells });
    }

    if (rawRows.length < 2) return [];

    // Header row is row 1
    const headerRow = rawRows[0];
    const colToHeader: Record<string, string> = {};
    for (const [col, headerVal] of Object.entries(headerRow.cells)) {
      colToHeader[col] = resolveHeader(headerVal, columnMapping);
    }

    const parsedRows: ParsedSpreadsheetRow[] = [];
    for (let i = 1; i < rawRows.length; i++) {
      if (parsedRows.length >= MAX_IMPORT_ROWS) {
        throw new Error(
          `BAD_REQUEST: Spreadsheet exceeds maximum limit of ${MAX_IMPORT_ROWS} rows.`,
        );
      }

      const { rowNum, cells } = rawRows[i];
      const data: Record<string, string> = {};
      let hasAnyValue = false;
      for (const [col, headerName] of Object.entries(colToHeader)) {
        const val = cells[col] || '';
        if (val.length > 0) hasAnyValue = true;
        if (headerName) data[headerName] = val;
      }
      if (hasAnyValue) {
        parsedRows.push({
          rowNumber: rowNum,
          data,
        });
      }
    }

    return parsedRows;
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes('exceeds maximum limit')) {
      throw err;
    }
    return parseCsvContent(buffer.toString('utf8'), columnMapping);
  }
}

export function computeContentHash(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

export function extractSpreadsheetHeaders(
  content: Buffer | string,
  mimeType = '',
  sheetName?: string,
): string[] {
  if (typeof content === 'string') {
    const cleanContent = content.replace(/^\uFEFF/, '');
    const firstLine = cleanContent.split(/\r?\n/)[0] || '';
    return parseCsvRow(firstLine);
  }
  if (Buffer.isBuffer(content)) {
    try {
      const files = unzipBuffer(content);
      if (files.size > 0) {
        const availableSheets = getSpreadsheetSheets(content, mimeType);
        const selectedSheet =
          sheetName && availableSheets.includes(sheetName)
            ? sheetName
            : availableSheets[0] || 'Sheet1';
        const sheetIndex = Math.max(1, availableSheets.indexOf(selectedSheet) + 1);
        const sheetXml =
          files.get(`xl/worksheets/sheet${sheetIndex}.xml`) ||
          files.get('xl/worksheets/sheet1.xml');
        if (sheetXml) {
          const sharedStrings = parseSharedStringsXml(
            files.get('xl/sharedStrings.xml')?.toString('utf8') || '',
          );
          const xml = sheetXml.toString('utf8');

          const row1Match = xml.match(
            new RegExp(`<${xmlTagPrefix}row[^>]*r="1"[^>]*>([\\s\\S]*?)</${xmlTagPrefix}row>`, 'i'),
          );
          if (row1Match) {
            const cellsContent = row1Match[1];
            const cellRegex = new RegExp(
              `<${xmlTagPrefix}c[^>]*r="([A-Z]+)1"[^>]*(?:t="([^"]*)")?[^>]*>(?:<${xmlTagPrefix}v>([^<]*)</${xmlTagPrefix}v>|<${xmlTagPrefix}is><${xmlTagPrefix}t>([^<]*)</${xmlTagPrefix}t></${xmlTagPrefix}is>)?</${xmlTagPrefix}c>`,
              'gi',
            );
            let cellMatch: RegExpExecArray | null;
            const headers: string[] = [];
            while ((cellMatch = cellRegex.exec(cellsContent)) !== null) {
              const type = cellMatch[2];
              const val = cellMatch[3] || cellMatch[4] || '';
              let text = val;
              if (type === 's') {
                const idx = parseInt(val, 10);
                text = sharedStrings[idx] || '';
              }
              if (text.trim()) headers.push(decodeXmlText(text).trim());
            }
            if (headers.length > 0) return headers;
          }
        }
      }
    } catch {
      // Not a readable workbook; fall back to parsing the content as delimited text below.
    }
    const cleanContent = content.toString('utf8').replace(/^\uFEFF/, '');
    const firstLine = cleanContent.split(/\r?\n/)[0] || '';
    return parseCsvRow(firstLine);
  }
  return [];
}

function parseCsvRow(line: string): string[] {
  const row: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(current.trim());
        current = '';
      } else {
        current += c;
      }
    }
  }
  row.push(current.trim());
  return row.filter((h) => h.length > 0);
}

const canonicalImportFields = new Set([
  'external_reference',
  'title',
  'requirement_code',
  'steps',
  'expected_result',
  'test_data',
  'priority',
  'scenario_kind',
  'test_type',
  'preconditions',
]);

function resolveHeader(raw: string, columnMapping?: Record<string, string>): string {
  const trimmed = raw.trim();
  if (columnMapping && Object.hasOwn(columnMapping, trimmed)) {
    return columnMapping[trimmed] || '';
  }
  return normalizeHeader(trimmed);
}

/** Resolves uploaded headers to supported fields; an empty target requires user action. */
export function resolveSpreadsheetColumnMapping(
  headers: string[],
  columnMapping?: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(
    headers.map((header) => {
      const resolved = resolveHeader(header, columnMapping);
      return [header, canonicalImportFields.has(resolved) ? resolved : ''];
    }),
  );
}

/**
 * Kolom hasil uji dan metadata yang lazim ada di spreadsheet tim. Tidak diimpor: hasil dan bukti
 * dicatat lewat eksekusi di aplikasi. Kolom ini dilewati tanpa membuat baris gagal.
 */
const ignoredSpreadsheetHeaders = new Set([
  'no',
  'status',
  'evidence',
  'evidance',
  'bukti',
  'notes',
  'note',
  'catatan',
  'sprint',
  'date',
  'tanggal',
]);

function isIgnoredSpreadsheetHeader(header: string, columnMapping?: Record<string, string>) {
  if (columnMapping && Object.hasOwn(columnMapping, header.trim())) return false;
  return ignoredSpreadsheetHeaders.has(normalizeHeader(header.trim()));
}

export function findIgnoredSpreadsheetHeaders(
  headers: string[],
  columnMapping?: Record<string, string>,
): string[] {
  return headers.filter((header) => isIgnoredSpreadsheetHeader(header, columnMapping));
}

export function findUnmappedSpreadsheetHeaders(
  headers: string[],
  columnMapping?: Record<string, string>,
): string[] {
  return headers.filter((header) => {
    if (columnMapping && Object.hasOwn(columnMapping, header.trim())) return false;
    if (isIgnoredSpreadsheetHeader(header, columnMapping)) return false;
    return !canonicalImportFields.has(resolveHeader(header));
  });
}

function normalizeHeader(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');

  if (
    clean.includes('case_id') ||
    clean.includes('test_id') ||
    clean === 'id' ||
    clean.includes('external')
  ) {
    return 'external_reference';
  }
  if (clean.includes('title') || clean.includes('name') || clean.includes('summary')) {
    return 'title';
  }
  if (clean.includes('req') || clean.includes('requirement')) {
    return 'requirement_code';
  }
  if (clean.includes('step') || clean.includes('description') || clean.includes('procedure')) {
    return 'steps';
  }
  if (clean.includes('expected') || clean.includes('result')) {
    return 'expected_result';
  }
  if (clean.includes('data')) {
    return 'test_data';
  }
  if (clean.includes('priority')) {
    return 'priority';
  }
  if (clean.includes('scenario') || clean.includes('kind') || clean.includes('positive')) {
    return 'scenario_kind';
  }
  if (clean.includes('type')) {
    return 'test_type';
  }
  if (clean.includes('precondition')) {
    return 'preconditions';
  }

  return clean;
}
