import React, { useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import type {
  TestCasePriority,
  TestCaseScenarioKind,
  Task,
  DeliveryTraceRequirementNode,
} from '@qlick/contracts';
import { Alert } from '../../atoms/Alert';
import { Button } from '../../atoms/Button';
import { Checkbox } from '../../atoms/Checkbox';
import { Input } from '../../atoms/Input';
import { Select } from '../../atoms/Select';
import { Textarea } from '../../atoms/Textarea';
import { TaskDetailPageFrame } from '../taskDetail/TaskDetailPageFrame';

const cardClass =
  'rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-[#1C1A19]';
const cardTitleClass = 'text-base font-bold text-stone-900 dark:text-stone-100';

const SCENARIOS: Array<{ value: TestCaseScenarioKind; label: string }> = [
  { value: 'positive', label: 'Positif' },
  { value: 'negative', label: 'Negatif' },
  { value: 'edge', label: 'Edge' },
];

export interface TestCaseEditorValues {
  title: string;
  criterionIds: string[];
  scenarioKind: TestCaseScenarioKind;
  priority: TestCasePriority;
  /** QA-012: the Test Case covers a critical risk agreed for the Feature. */
  criticalRisk: boolean;
  preconditions: string;
  testData: string;
  steps: string[];
  expectedResult: string;
  /** Catatan bebas pada Test Case, misalnya Given/When/Then dari data yang dipindahkan. */
  notes: string;
}

export interface TestCaseEditorProps {
  subtask: Task;
  requirements: DeliveryTraceRequirementNode[];
  /** Hanya QA yang ditugaskan pada subtask ini yang boleh menyimpan. */
  canSubmit: boolean;
  isSaving: boolean;
  error?: string | null;
  onBack: () => void;
  onSubmit: (values: TestCaseEditorValues, runAfterSave: boolean) => void;
  /** `edit`: ubah Test Case yang sudah ada (QA-TEST-CASE-EDIT-SYNC). */
  mode?: 'create' | 'edit';
  /**
   * Mode edit: requirement yang AC-nya masih bisa dipilih. AC hanya bisa dipetakan pada revisi
   * draf dan hanya dari requirement Test Case itu (TEST-CASE-DRAFT-AC). Kosong = AC terkunci.
   */
  editableRequirementIds?: string[];
  initialValues?: TestCaseEditorValues;
  /** Mode edit: Test Case sudah pernah dijalankan, jadi menyimpan membuat revisi baru. */
  hasRuns?: boolean;
}

/**
 * Halaman tambah/ubah Test Case (desain "QA · Tambah Test Case"): judul, AC yang diuji (minimal
 * satu), skenario, prioritas, prasyarat, data uji, langkah, dan hasil diharapkan.
 */
export const TestCaseEditor: React.FC<TestCaseEditorProps> = ({
  subtask,
  requirements,
  canSubmit,
  isSaving,
  error,
  onBack,
  onSubmit,
  mode = 'create',
  editableRequirementIds,
  initialValues,
  hasRuns = false,
}) => {
  const isEdit = mode === 'edit';
  const areCriteriaLocked = isEdit && !editableRequirementIds;
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [criterionIds, setCriterionIds] = useState<string[]>(initialValues?.criterionIds ?? []);
  const [scenarioKind, setScenarioKind] = useState<TestCaseScenarioKind>(
    initialValues?.scenarioKind ?? 'positive',
  );
  const [priority, setPriority] = useState<TestCasePriority>(initialValues?.priority ?? 'medium');
  const [criticalRisk, setCriticalRisk] = useState(initialValues?.criticalRisk ?? false);
  const [preconditions, setPreconditions] = useState(initialValues?.preconditions ?? '');
  const [testData, setTestData] = useState(initialValues?.testData ?? '');
  const [steps, setSteps] = useState<string[]>(
    initialValues?.steps && initialValues.steps.length > 0 ? initialValues.steps : [''],
  );
  const [expectedResult, setExpectedResult] = useState(initialValues?.expectedResult ?? '');
  const [notes, setNotes] = useState(initialValues?.notes ?? '');
  const [touched, setTouched] = useState(false);

  const criteria = useMemo(
    () =>
      requirements
        .filter(
          (node) => !editableRequirementIds || editableRequirementIds.includes(node.requirement.id),
        )
        .flatMap((node) =>
          node.acceptanceCriteria
            .filter((criterion) => criterion.status === 'active')
            .map((criterion) => ({
              id: criterion.id,
              requirementId: node.requirement.id,
              requirementCode: node.requirement.code,
              code: criterion.code,
              text: criterion.text,
            })),
        ),
    [requirements, editableRequirementIds],
  );

  const titleMissing = !title.trim();
  const criteriaMissing = !areCriteriaLocked && criterionIds.length === 0;
  const hasProblem = titleMissing || criteriaMissing;

  const toggleCriterion = (id: string) =>
    !areCriteriaLocked &&
    setCriterionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );

  const submit = (runAfterSave: boolean) => {
    setTouched(true);
    if (hasProblem) return;
    onSubmit(
      {
        title: title.trim(),
        criterionIds,
        scenarioKind,
        priority,
        criticalRisk,
        preconditions: preconditions.trim(),
        testData: testData.trim(),
        steps: steps.map((step) => step.trim()).filter(Boolean),
        expectedResult: expectedResult.trim(),
        notes: notes.trim(),
      },
      runAfterSave,
    );
  };

  return (
    <TaskDetailPageFrame
      title={isEdit ? 'Ubah Test Case' : 'Tambah Test Case'}
      eyebrow={`${isEdit ? 'UBAH TEST CASE' : 'TEST CASE BARU'}${requirements.length > 0 ? ` · ${requirements.map((node) => node.requirement.code).join(', ')}` : ''}`}
      meta={`Untuk subtask uji: ${subtask.title}`}
      onClose={onBack}
      backLabel="Kembali"
    >
      {(!canSubmit || error || (isEdit && hasRuns)) && (
        <div className="mb-4 space-y-2">
          {!canSubmit && (
            <Alert tone="warning">
              Hanya QA yang ditugaskan pada subtask ini yang dapat{' '}
              {isEdit ? 'mengubah' : 'menambah'} Test Case. Anda dapat melihat halaman ini, tetapi
              tidak dapat menyimpan.
            </Alert>
          )}
          {isEdit && hasRuns && (
            <Alert tone="warning">
              Test Case ini sudah pernah dijalankan. Menyimpan perubahan membuat revisi baru, dan
              hasil sebelumnya perlu diuji ulang sebelum memenuhi syarat persetujuan.
            </Alert>
          )}
          {error && <Alert tone="error">{error}</Alert>}
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby="tc-basic" className={`${cardClass} space-y-4 p-5`}>
            <h2 id="tc-basic" className="sr-only">
              Informasi dasar
            </h2>
            <Input
              id="tc-title"
              label="Judul"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              error={touched && titleMissing ? 'Judul wajib diisi.' : undefined}
            />

            <fieldset>
              <legend className="mb-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
                Menguji AC
              </legend>
              {isEdit && (
                <p className="mb-2 text-xs text-stone-600 dark:text-stone-400">
                  {areCriteriaLocked
                    ? 'AC yang diuji tidak bisa diubah setelah Test Case aktif. Buat Test Case baru bila perlu menguji AC lain.'
                    : 'Pilih minimal satu AC. Pilihan ini terkunci setelah Test Case diaktifkan.'}
                </p>
              )}
              {criteria.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  Feature ini belum punya acceptance criteria aktif. Minta PO menambahkannya dulu.
                </p>
              ) : (
                <div className="space-y-3">
                  {requirements.map((node) => {
                    const group = criteria.filter(
                      (criterion) => criterion.requirementId === node.requirement.id,
                    );
                    if (group.length === 0) return null;
                    return (
                      <div key={node.requirement.id}>
                        <p className="mb-1.5 text-xs text-stone-600 dark:text-stone-400">
                          <span className="font-semibold text-stone-800 dark:text-stone-200">
                            {node.requirement.code}
                          </span>
                          {node.requirement.title ? ` · ${node.requirement.title}` : ''}
                        </p>
                        <div className="space-y-1.5">
                          {group.map((criterion) => {
                            const selected = criterionIds.includes(criterion.id);
                            return (
                              <button
                                key={criterion.id}
                                type="button"
                                aria-pressed={selected}
                                aria-label={`${criterion.requirementCode} ${criterion.code}`}
                                disabled={areCriteriaLocked}
                                onClick={() => toggleCriterion(criterion.id)}
                                className={`flex min-h-11 w-full items-start gap-3 rounded-xl border px-3 py-2 text-left text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                                  selected
                                    ? 'border-[#B1E743] bg-[#F1F9DC] text-[#3F6212] dark:bg-[#253014] dark:text-[#B1E743]'
                                    : 'border-stone-300 text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                    selected
                                      ? 'border-[#3F6212] bg-[#3F6212] text-white'
                                      : 'border-stone-400 dark:border-stone-600'
                                  }`}
                                >
                                  {selected && <Check className="h-3 w-3" />}
                                </span>
                                <span className="w-12 shrink-0 font-semibold">
                                  {criterion.code}
                                </span>
                                <span className="min-w-0 break-words font-normal">
                                  {criterion.text}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {touched && criteriaMissing && criteria.length > 0 && (
                <p role="alert" className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                  Pilih minimal satu AC yang diuji.
                </p>
              )}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Skenario
                </span>
                <div
                  role="group"
                  aria-label="Skenario"
                  className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800"
                >
                  {SCENARIOS.map((scenario) => (
                    <button
                      key={scenario.value}
                      type="button"
                      aria-pressed={scenarioKind === scenario.value}
                      onClick={() => setScenarioKind(scenario.value)}
                      className={`min-h-10 rounded-lg text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                        scenarioKind === scenario.value
                          ? 'bg-white text-stone-900 shadow-sm dark:bg-stone-950 dark:text-stone-100'
                          : 'text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      {scenario.label}
                    </button>
                  ))}
                </div>
              </div>
              <Select
                id="tc-priority"
                label="Prioritas"
                value={priority}
                onChange={(event) => setPriority(event.target.value as TestCasePriority)}
              >
                <option value="high">Tinggi</option>
                <option value="medium">Sedang</option>
                <option value="low">Rendah</option>
              </Select>
            </div>
            <Checkbox
              id="tc-critical-risk"
              label="Risiko kritis — Test Case ini menguji risiko kritis yang disepakati untuk Feature"
              checked={criticalRisk}
              onChange={(event) => setCriticalRisk(event.target.checked)}
            />
          </section>

          <section aria-labelledby="tc-how" className={`${cardClass} space-y-4 p-5`}>
            <h2 id="tc-how" className={cardTitleClass}>
              Cara uji
            </h2>
            {initialValues?.notes && (
              <Textarea
                id="tc-notes"
                label="Catatan"
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            )}
            <Textarea
              id="tc-preconditions"
              label="Prasyarat"
              rows={2}
              value={preconditions}
              onChange={(event) => setPreconditions(event.target.value)}
            />
            <Input
              id="tc-data"
              label="Data uji"
              value={testData}
              onChange={(event) => setTestData(event.target.value)}
            />
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                Langkah
              </span>
              <div className="space-y-2">
                {steps.map((step, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <span className="w-6 shrink-0 text-right text-sm text-stone-600 dark:text-stone-400">
                      {index + 1}.
                    </span>
                    <Input
                      aria-label={`Langkah ${index + 1}`}
                      value={step}
                      onChange={(event) =>
                        setSteps((prev) =>
                          prev.map((item, i) => (i === index ? event.target.value : item)),
                        )
                      }
                      className="flex-1"
                    />
                    {steps.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Hapus langkah ${index + 1}`}
                        onClick={() => setSteps((prev) => prev.filter((_, i) => i !== index))}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:hover:bg-stone-800"
                      >
                        <X aria-hidden="true" className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                leftIcon={<Plus aria-hidden="true" className="h-4 w-4" />}
                onClick={() => setSteps((prev) => [...prev, ''])}
              >
                Langkah
              </Button>
            </div>
            <Textarea
              id="tc-expected"
              label="Hasil yang diharapkan"
              rows={2}
              value={expectedResult}
              onChange={(event) => setExpectedResult(event.target.value)}
            />
          </section>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              disabled={!canSubmit || isSaving}
              isLoading={isSaving}
              onClick={() => submit(false)}
            >
              {isEdit ? 'Simpan perubahan' : 'Simpan Test Case'}
            </Button>
            {isEdit ? (
              <Button variant="outline" disabled={isSaving} onClick={onBack}>
                Batal
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={!canSubmit || isSaving}
                onClick={() => submit(true)}
              >
                Simpan & jalankan sekarang
              </Button>
            )}
          </div>
        </div>

        <aside aria-label="Cakupan requirement" className={`${cardClass} p-5`}>
          <h3 className={`${cardTitleClass} mb-3`}>Cakupan requirement</h3>
          {requirements.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400">Belum ada requirement.</p>
          ) : (
            <ul className="space-y-2 text-sm text-stone-800 dark:text-stone-200">
              {requirements.map((node) => (
                <li key={node.requirement.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="font-semibold">{node.requirement.code}</span>
                    {node.requirement.title && (
                      <span className="block truncate text-xs text-stone-500 dark:text-stone-400">
                        {node.requirement.title}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-semibold text-[#3F6212] dark:text-[#B1E743]">
                    {node.testCases.length} Test Case
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
            Tambahkan skenario negatif atau edge bila baru ada yang positif.
          </p>
        </aside>
      </div>
    </TaskDetailPageFrame>
  );
};
