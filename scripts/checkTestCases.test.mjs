import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTestCases, toImportCsv, validateTestCases } from './checkTestCases.mjs';

const block = (over = {}) => {
  const fields = {
    Requirement: 'REQ-001',
    Jenis: 'Negatif',
    Prioritas: 'Tinggi',
    Dijalankan: 'Otomatis',
    Asal: 'PR #1',
    'Tes otomatis': '`apps/a.test.ts` — "refuses it"',
    Prasyarat: 'Ada "akun" uji.',
    'Hasil yang diharapkan': 'Ditolak.',
    ...over,
  };
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== null)
    .map(([name, value]) => `- **${name}:** ${value}`);
  return `# Judul\n\n## Kelompok\n\n### AKS-01 — Ditolak\n\n${lines.join('\n')}\n\n1. Buka\n2. Kirim\n`;
};
const files = (path) => (path === 'apps/a.test.ts' ? "test('refuses it', () => {});" : null);
const check = (markdown, read = files) => validateTestCases(parseTestCases(markdown, 'x.md'), read);

test('a complete Test Case is valid and becomes an import row', () => {
  assert.deepEqual(check(block()), []);
  const csv = toImportCsv(parseTestCases(block()));
  assert.match(csv, /"AKS-01","Ditolak","REQ-001","1\. Buka\n2\. Kirim","Ditolak\."/);
  assert.match(csv, /"high","negative","integration","OTOMATIS, tidak perlu dijalankan manual/);
  assert.match(csv, /Ada ""akun"" uji\./);
});

test('an automated Test Case whose test is gone or renamed fails', () => {
  assert.match(check(block(), () => null)[0], /missing test file/);
  assert.match(check(block(), () => "test('other')")[0], /points to a test that is not in/);
  assert.match(check(block({ 'Tes otomatis': null }))[0], /names no "Tes otomatis"/);
});

test('missing or unknown values and repeated IDs fail', () => {
  assert.match(check(block({ Prasyarat: null }))[0], /missing "Prasyarat"/);
  assert.match(check(block({ Jenis: 'Aneh' }))[0], /"Jenis" must be/);
  assert.match(check(block({ Dijalankan: 'Nanti' }))[0], /must be Manual or Otomatis/);
  assert.match(check(`${block()}\n${block()}`)[0], /repeats an ID/);
});

test('a value wrapped over several lines is read whole', () => {
  const [testCase] = parseTestCases(block({ Prasyarat: 'Baris satu\n  dan dua.' }));
  assert.equal(testCase.fields.Prasyarat, 'Baris satu dan dua.');
});
