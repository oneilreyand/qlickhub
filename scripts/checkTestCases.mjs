import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Test Case catalogue in docs/test-cases (TEST-002, ADR-064): parsing, validation, and the CSV that the
// Qlick Hub import reads. Markdown is the only source; the CSV is generated on request.

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CATALOGUE_DIRECTORY = 'docs/test-cases';
export const TEST_CASE_ID = /\b[A-Z]{3}-\d{2,}\b/g;

const KINDS = { Positif: 'positive', Negatif: 'negative', Batas: 'edge' };
const PRIORITIES = { Tinggi: 'high', Sedang: 'medium', Rendah: 'low' };
const REQUIRED = [
  'Requirement',
  'Jenis',
  'Prioritas',
  'Dijalankan',
  'Asal',
  'Prasyarat',
  'Hasil yang diharapkan',
];
const AUTOMATED_TEST = /^`([^`]+)` — "(.+)"$/;
const unescape = (text) => text.replace(/\\([\\_*`[\]])/g, '$1').trim();

export function parseTestCases(markdown, file = '') {
  return markdown
    .split(/^### /m)
    .slice(1)
    .map((block) => {
      const body = block.split(/^## /m)[0];
      const [heading, ...lines] = body.split('\n');
      const [id, ...title] = heading.split(' — ');
      const fields = {};
      const automated = [];
      const steps = [];
      let last = null;
      for (const line of lines) {
        const field = line.match(/^- \*\*(.+?):\*\* (.*)$/);
        const step = line.match(/^\d+\. (.+)$/);
        if (field) {
          last = field[1];
          if (last === 'Tes otomatis') automated.push(field[2]);
          else fields[last] = unescape(field[2]);
        } else if (step) {
          last = 'step';
          steps.push(unescape(step[1]));
        } else if (/^ +\S/.test(line) && last) {
          const more = ` ${line.trim()}`;
          if (last === 'step') steps[steps.length - 1] += more;
          else if (last === 'Tes otomatis') automated[automated.length - 1] += more;
          else fields[last] += more;
        }
      }
      return { id: id.trim(), title: unescape(title.join(' — ')), fields, automated, steps, file };
    });
}

/** `readFile(repoRelativePath)` returns content or null. */
export function validateTestCases(testCases, readFile) {
  const errors = [];
  const seen = new Set();
  for (const testCase of testCases) {
    const label = `${testCase.file} ${testCase.id}`;
    if (!/^[A-Z]{3}-\d{2,}$/.test(testCase.id)) errors.push(`${label} needs an ID such as AKS-01.`);
    if (seen.has(testCase.id)) errors.push(`${label} repeats an ID.`);
    seen.add(testCase.id);
    if (!testCase.title) errors.push(`${label} has no title.`);
    for (const name of REQUIRED) {
      if (!testCase.fields[name]) errors.push(`${label} is missing "${name}".`);
    }
    if (testCase.steps.length === 0) errors.push(`${label} has no steps.`);
    if (testCase.fields.Jenis && !KINDS[testCase.fields.Jenis]) {
      errors.push(`${label} "Jenis" must be ${Object.keys(KINDS).join(', ')}.`);
    }
    if (testCase.fields.Prioritas && !PRIORITIES[testCase.fields.Prioritas]) {
      errors.push(`${label} "Prioritas" must be ${Object.keys(PRIORITIES).join(', ')}.`);
    }
    const mode = testCase.fields.Dijalankan;
    if (mode && !['Manual', 'Otomatis'].includes(mode)) {
      errors.push(`${label} "Dijalankan" must be Manual or Otomatis.`);
    }
    if (mode === 'Otomatis' && testCase.automated.length === 0) {
      errors.push(`${label} is Otomatis but names no "Tes otomatis".`);
    }
    for (const reference of testCase.automated) {
      const match = reference.match(AUTOMATED_TEST);
      if (!match) {
        errors.push(`${label} must write "Tes otomatis" as \`path\` — "test name".`);
        continue;
      }
      const content = readFile(match[1]);
      if (content === null) errors.push(`${label} points to a missing test file: ${match[1]}.`);
      else if (!content.includes(match[2])) {
        errors.push(`${label} points to a test that is not in ${match[1]}: "${match[2]}".`);
      }
    }
  }
  return errors;
}

/**
 * The Test Case line of a Quick Card or a Feature's testing.md: known IDs, or "Tidak perlu — reason".
 */
export function validateTestCaseLine(content, label, knownIds) {
  const line = content.match(/^\*\*Test Case:\*\*[ \t]*(.*(?:\n(?!\n|\*\*|#).+)*)$/m)?.[1]?.trim();
  if (!line || /<[^>\n]+>/.test(line)) {
    return [
      `${label} must state "**Test Case:** <ID>" from ${CATALOGUE_DIRECTORY}, or "**Test Case:** Tidak perlu — <reason>" (TEST-002).`,
    ];
  }
  const exempt = line.match(/^Tidak perlu\b\s*(?:—|-|:)?\s*([\s\S]*)$/);
  if (exempt) {
    return exempt[1].trim().length >= 10
      ? []
      : [`${label} says "Tidak perlu" without a reason (TEST-002).`];
  }
  const ids = line.match(TEST_CASE_ID) ?? [];
  if (ids.length === 0) return [`${label} names no Test Case ID (TEST-002).`];
  return ids
    .filter((id) => !knownIds.has(id))
    .map((id) => `${label} names ${id}, which is not in ${CATALOGUE_DIRECTORY} (TEST-002).`);
}

const CSV_HEADERS = [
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

export function toImportCsv(testCases) {
  const cell = (value) => `"${value.replace(/"/g, '""')}"`;
  const rows = testCases.map(({ id, title, fields, automated, steps }) => {
    const isAutomated = fields.Dijalankan === 'Otomatis';
    const note = isAutomated
      ? `OTOMATIS, tidak perlu dijalankan manual. Tes: ${automated
          .map((item) => item.match(AUTOMATED_TEST)?.[2])
          .join('; ')}.\n`
      : '';
    return [
      id,
      title,
      fields.Requirement,
      steps.map((step, index) => `${index + 1}. ${step}`).join('\n'),
      fields['Hasil yang diharapkan'],
      fields['Data uji'] ?? '',
      PRIORITIES[fields.Prioritas],
      KINDS[fields.Jenis],
      isAutomated ? 'integration' : 'manual',
      `${note}${fields.Prasyarat}`,
    ];
  });
  return `${[CSV_HEADERS, ...rows].map((row) => row.map(cell).join(',')).join('\n')}\n`;
}

function readRepositoryFile(relativeFile) {
  const absolute = path.join(repositoryRoot, relativeFile);
  return fs.existsSync(absolute) ? fs.readFileSync(absolute, 'utf8') : null;
}

export function loadCatalogue(root = repositoryRoot) {
  const directory = path.join(root, CATALOGUE_DIRECTORY);
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory)
    .filter((name) => name.endsWith('.md') && name !== 'README.md')
    .sort()
    .flatMap((name) =>
      parseTestCases(
        fs.readFileSync(path.join(directory, name), 'utf8'),
        `${CATALOGUE_DIRECTORY}/${name}`,
      ),
    );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const testCases = loadCatalogue();
  const errors = validateTestCases(testCases, readRepositoryFile);
  if (errors.length > 0) {
    console.error(`Test Case check failed with ${errors.length} error(s):`);
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    const automated = testCases.filter((item) => item.fields.Dijalankan === 'Otomatis').length;
    const summary = `${testCases.length} Test Cases (${testCases.length - automated} manual, ${automated} automated)`;
    const exportIndex = process.argv.indexOf('--export');
    const target = exportIndex === -1 ? null : process.argv[exportIndex + 1];
    if (exportIndex !== -1 && !target) {
      console.error('Usage: npm run tc:export -- <file.csv>');
      process.exitCode = 1;
    } else if (target) {
      fs.writeFileSync(path.resolve(process.env.INIT_CWD ?? '.', target), toImportCsv(testCases));
      console.log(`Exported ${summary} to ${target}.`);
    } else {
      console.log(`Test Case check passed: ${summary}.`);
    }
  }
}
