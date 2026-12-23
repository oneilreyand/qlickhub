import { describe, expect, it } from 'vitest';
import { diffTestCaseDefinition } from '../testCaseDefinitionDiff';
import type { TestCaseEditorValues } from '../../../components/ui/organisms/myTasks/TestCaseEditor';

const base: TestCaseEditorValues = {
  title: 'Bayar dengan QRIS',
  criterionIds: ['ac-1'],
  scenarioKind: 'positive',
  priority: 'medium',
  criticalRisk: false,
  preconditions: '',
  testData: '',
  steps: ['Buka halaman bayar', 'Pilih QRIS'],
  notes: '',
  expectedResult: 'Kode QR tampil',
};

describe('diffTestCaseDefinition', () => {
  it('sends criticalRisk only when the flag changed (QA-012)', () => {
    expect(diffTestCaseDefinition(base, { ...base, criticalRisk: true })).toEqual({
      criticalRisk: true,
    });
  });

  it('returns nothing when the definition is unchanged, so no revision is created', () => {
    expect(diffTestCaseDefinition(base, { ...base, steps: [...base.steps] })).toEqual({});
  });

  it('sends only the fields that changed', () => {
    expect(
      diffTestCaseDefinition(base, {
        ...base,
        title: 'Bayar dengan QRIS (ubah)',
        steps: ['Buka halaman bayar'],
        testData: 'Kartu uji 4111',
      }),
    ).toEqual({
      title: 'Bayar dengan QRIS (ubah)',
      steps: ['Buka halaman bayar'],
      testData: 'Kartu uji 4111',
    });
  });

  it('clears an optional field with null', () => {
    expect(
      diffTestCaseDefinition(
        { ...base, expectedResult: 'Kode QR tampil' },
        { ...base, expectedResult: '' },
      ),
    ).toEqual({ expectedResult: null });
  });

  it('sends the notes as the description, and null when they are emptied', () => {
    const withNotes = { ...base, notes: 'Given harga naik' };
    expect(diffTestCaseDefinition(withNotes, { ...withNotes })).toEqual({});
    expect(diffTestCaseDefinition(withNotes, { ...base, notes: 'Given turun' })).toEqual({
      description: 'Given turun',
    });
    expect(diffTestCaseDefinition(withNotes, base)).toEqual({ description: null });
  });

  it('ignores the Acceptance Criteria, which are saved separately on a draft revision', () => {
    expect(diffTestCaseDefinition(base, { ...base, criterionIds: ['ac-2'] })).toEqual({});
  });
});
