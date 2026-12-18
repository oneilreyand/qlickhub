import React, { useEffect, useId, useMemo, useState } from 'react';
import type {
  AssignableWorkspaceRole,
  DeveloperSpecialty,
  RoleTemplate,
  WorkspaceMemberAssignment,
} from '@qlick/contracts';
import { Modal } from '../molecules/Modal';
import { Select } from '../atoms/Select';
import { Checkbox } from '../atoms/Checkbox';
import { Alert } from '../atoms/Alert';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { Textarea } from '../atoms/Textarea';
import type { WorkspaceItem } from '../../../lib/api/workspaceService';
import { parseEmails } from './memberAccessLabels';

/**
 * MEMBER-ACCESS-HUB P7 (AC-2.2, AC-4.1, AC-5.3, desain 04): one form to invite one or more people
 * to several Workspaces, optionally from a role template and with temporary access. Each email is
 * sent as its own invitation by the page; nothing here changes data by itself.
 */
export interface InviteSubmission {
  emails: string[];
  assignments: WorkspaceMemberAssignment[];
  /** Last day of access (YYYY-MM-DD) for temporary access; null = no limit. */
  expiresOn: string | null;
}

export interface InviteMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaces: WorkspaceItem[];
  isSubmitting: boolean;
  /** Resolves with the emails that failed so they stay in the form for another try. */
  onSubmit: (submission: InviteSubmission) => Promise<{ failedEmails: string[] }>;
  templates?: RoleTemplate[];
  /** MEMBER-ACCESS-HUB P4: save the chosen Workspaces and roles as a template. */
  onSaveTemplate?: (name: string, assignments: WorkspaceMemberAssignment[]) => Promise<boolean>;
  /** Today as YYYY-MM-DD (tests); defaults to the browser's date. */
  today?: string;
  /**
   * OWNER-ONLY-ADMIN-ROLE (AUTH-018): Workspaces where the actor is Owner. Elsewhere the Admin role
   * is not offered (the server refuses it). Omitted = no restriction shown.
   */
  ownedWorkspaceIds?: string[];
}

type DraftRole = AssignableWorkspaceRole | '';
interface Draft {
  selected: boolean;
  role: DraftRole;
  specialties: DeveloperSpecialty[];
}

const MAX_EMAILS = 20;

const ROLE_OPTIONS: { value: AssignableWorkspaceRole; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'po', label: 'Product Owner' },
  { value: 'dev', label: 'Developer' },
  { value: 'qa', label: 'QA' },
  { value: 'support', label: 'Support (CS)' },
];
const ROLE_LABEL = Object.fromEntries(ROLE_OPTIONS.map((o) => [o.value, o.label])) as Record<
  AssignableWorkspaceRole,
  string
>;
const SPECIALTIES: { value: DeveloperSpecialty; label: string }[] = [
  { value: 'frontend', label: 'Frontend' },
  { value: 'backend', label: 'Backend' },
  { value: 'mobile', label: 'Mobile' },
  { value: 'fullstack', label: 'Fullstack' },
];

const localToday = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

function templateSummary(template: RoleTemplate): string {
  const roles = [...new Set(template.entries.map((entry) => ROLE_LABEL[entry.role]))];
  return `${roles.join(', ')} di ${template.entries.length} workspace`;
}

export const InviteMemberModal: React.FC<InviteMemberModalProps> = ({
  isOpen,
  onClose,
  workspaces,
  isSubmitting,
  onSubmit,
  templates = [],
  onSaveTemplate,
  today,
  ownedWorkspaceIds,
}) => {
  const canGrantAdmin = (workspaceId: string) =>
    !ownedWorkspaceIds || ownedWorkspaceIds.includes(workspaceId);
  const formId = useId();
  const [emailText, setEmailText] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [templateId, setTemplateId] = useState('');
  const [skippedTemplateEntries, setSkippedTemplateEntries] = useState(0);
  const [temporary, setTemporary] = useState(false);
  const [expiresOn, setExpiresOn] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const minDate = today ?? localToday();

  useEffect(() => {
    if (!isOpen) return;
    setEmailText('');
    // One Workspace: preselect it; several: let the inviter choose.
    setDrafts(
      Object.fromEntries(
        workspaces.map((workspace) => [
          workspace.id,
          { selected: workspaces.length === 1, role: '', specialties: [] } satisfies Draft,
        ]),
      ),
    );
    setTemplateId('');
    setSkippedTemplateEntries(0);
    setTemporary(false);
    setExpiresOn('');
    setTemplateName('');
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const emails = useMemo(() => parseEmails(emailText), [emailText]);
  const draftOf = (workspaceId: string): Draft =>
    drafts[workspaceId] ?? { selected: false, role: '', specialties: [] };
  const assignments: WorkspaceMemberAssignment[] = workspaces
    .filter((workspace) => draftOf(workspace.id).selected)
    .map((workspace) => {
      const draft = draftOf(workspace.id);
      return {
        workspaceId: workspace.id,
        role: draft.role as AssignableWorkspaceRole,
        specialties: draft.role === 'dev' ? draft.specialties : [],
      };
    });

  const problems: string[] = [];
  if (emails.valid.length === 0) problems.push('Isi minimal satu email.');
  if (emails.invalid.length > 0) problems.push(`Email tidak valid: ${emails.invalid.join(', ')}.`);
  if (emails.valid.length > MAX_EMAILS) problems.push(`Maksimal ${MAX_EMAILS} email sekali kirim.`);
  if (assignments.length === 0) problems.push('Pilih minimal satu workspace.');
  if (assignments.some((assignment) => !assignment.role)) {
    problems.push('Pilih peran di setiap workspace yang dipilih.');
  }
  if (assignments.some((a) => a.role === 'dev' && a.specialties.length === 0)) {
    problems.push('Developer perlu minimal satu spesialisasi.');
  }
  if (temporary && !expiresOn) problems.push('Isi tanggal berakhir untuk akses sementara.');
  if (temporary && expiresOn && expiresOn < minDate) {
    problems.push('Tanggal berakhir tidak boleh sebelum hari ini.');
  }
  const assignmentsReady =
    assignments.length > 0 &&
    assignments.every((a) => a.role && (a.role !== 'dev' || a.specialties.length > 0));

  const update = (workspaceId: string, change: Partial<Draft>) => {
    setDrafts((current) => ({
      ...current,
      [workspaceId]: { ...draftOf(workspaceId), ...change },
    }));
  };

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    const template = templates.find((item) => item.id === id);
    if (!template) return;
    const visible = new Set(workspaces.map((workspace) => workspace.id));
    const usable = template.entries.filter(
      (entry) =>
        entry.available &&
        visible.has(entry.workspaceId) &&
        (entry.role !== 'admin' || canGrantAdmin(entry.workspaceId)),
    );
    setSkippedTemplateEntries(template.entries.length - usable.length);
    const byWorkspace = new Map(usable.map((entry) => [entry.workspaceId, entry]));
    setDrafts(
      Object.fromEntries(
        workspaces.map((workspace) => {
          const entry = byWorkspace.get(workspace.id);
          return [
            workspace.id,
            entry
              ? { selected: true, role: entry.role, specialties: [...entry.specialties] }
              : { selected: false, role: '', specialties: [] },
          ];
        }),
      ),
    );
  };

  const submit = async () => {
    if (problems.length > 0) return;
    const { failedEmails } = await onSubmit({
      emails: emails.valid,
      assignments,
      expiresOn: temporary ? expiresOn : null,
    });
    if (failedEmails.length > 0) setEmailText(failedEmails.join(', '));
  };

  const saveTemplate = async () => {
    if (!onSaveTemplate || !templateName.trim() || !assignmentsReady) return;
    setIsSavingTemplate(true);
    try {
      if (await onSaveTemplate(templateName.trim(), assignments)) setTemplateName('');
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const peopleCount = emails.valid.length;
  const primaryLabel =
    peopleCount > 0 && assignments.length > 0
      ? `Kirim undangan (${peopleCount} orang · ${assignments.length} workspace)`
      : 'Kirim undangan';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Undang anggota"
      description="Satu undangan, langsung masuk ke workspace yang kamu pilih."
      size="lg"
      primaryActionLabel={primaryLabel}
      onPrimaryAction={() => void submit()}
      isPrimaryLoading={isSubmitting}
      isPrimaryDisabled={problems.length > 0 || isSubmitting}
      secondaryActionLabel="Batal"
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor={`${formId}-emails`}
            className="block text-sm font-semibold text-stone-900 dark:text-white"
          >
            Email
          </label>
          <Textarea
            id={`${formId}-emails`}
            rows={2}
            value={emailText}
            onChange={(event) => setEmailText(event.target.value)}
            placeholder="nadia@contoh.id, yoga@contoh.id"
            aria-describedby={`${formId}-emails-hint`}
            className="border-stone-300 bg-white px-3 py-2.5 text-sm placeholder:text-stone-400 focus:border-stone-500 focus:ring-stone-300 dark:border-stone-700 dark:bg-stone-900 dark:text-white dark:focus:ring-stone-700"
          />
          <p
            id={`${formId}-emails-hint`}
            className={`text-xs ${emails.invalid.length ? 'text-rose-700 dark:text-rose-400' : 'text-stone-500 dark:text-stone-400'}`}
          >
            Bisa lebih dari satu, pisahkan dengan koma. {emails.valid.length} email valid
            {emails.invalid.length ? ` · tidak valid: ${emails.invalid.join(', ')}` : ''}.
          </p>
        </div>

        {templates.length > 0 && (
          <div className="space-y-1.5">
            <Select
              id={`${formId}-template`}
              label="Mulai dari template (opsional)"
              value={templateId}
              onChange={(event) => applyTemplate(event.target.value)}
            >
              <option value="">Tanpa template</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name} — {templateSummary(template)}
                </option>
              ))}
            </Select>
            {skippedTemplateEntries > 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                {skippedTemplateEntries} workspace di template dilewati karena tidak lagi kamu
                kelola atau sudah diarsipkan.
              </p>
            )}
          </div>
        )}

        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-semibold text-stone-900 dark:text-white">
            Workspace dan peran
          </legend>
          {workspaces.length === 0 && (
            <Alert title="Tidak ada workspace yang bisa kamu kelola">
              Kamu perlu menjadi Owner atau Admin sebuah workspace untuk mengundang anggota.
            </Alert>
          )}
          {workspaces.map((workspace) => {
            const draft = draftOf(workspace.id);
            const roleId = `${formId}-role-${workspace.id}`;
            return (
              <div
                key={workspace.id}
                className={`rounded-xl border px-4 py-1.5 transition-colors ${
                  draft.selected
                    ? 'border-[#B1E743] bg-[#B1E743]/10 dark:border-[#B1E743]/60 dark:bg-[#B1E743]/5'
                    : 'border-stone-200 dark:border-stone-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  <Checkbox
                    id={`${formId}-ws-${workspace.id}`}
                    label={workspace.name}
                    checked={draft.selected}
                    onChange={(event) => update(workspace.id, { selected: event.target.checked })}
                  />
                  {draft.selected ? (
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={roleId}
                        className="text-sm text-stone-500 dark:text-stone-400"
                      >
                        Peran
                      </label>
                      <div className="min-w-[160px]">
                        <Select
                          id={roleId}
                          aria-label={`Peran di ${workspace.name}`}
                          value={draft.role}
                          onChange={(event) =>
                            update(workspace.id, {
                              role: event.target.value as DraftRole,
                              specialties: event.target.value === 'dev' ? draft.specialties : [],
                            })
                          }
                          className="min-h-[40px]"
                        >
                          <option value="">Pilih peran</option>
                          {ROLE_OPTIONS.filter(
                            (option) => option.value !== 'admin' || canGrantAdmin(workspace.id),
                          ).map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  ) : (
                    <span className="text-sm text-stone-500 dark:text-stone-400">
                      Tidak dipilih
                    </span>
                  )}
                </div>
                {draft.selected && draft.role === 'dev' && (
                  <div
                    role="group"
                    aria-label={`Spesialisasi di ${workspace.name}`}
                    className="flex flex-wrap items-center gap-1.5 pb-2.5"
                  >
                    <span className="mr-1 text-xs text-stone-500 dark:text-stone-400">
                      Spesialisasi
                    </span>
                    {SPECIALTIES.map((specialty) => {
                      const on = draft.specialties.includes(specialty.value);
                      return (
                        <button
                          key={specialty.value}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            update(workspace.id, {
                              specialties: on
                                ? draft.specialties.filter((s) => s !== specialty.value)
                                : [...draft.specialties, specialty.value],
                            })
                          }
                          className={`min-h-[36px] rounded-full border px-3 text-xs font-semibold transition-colors ${
                            on
                              ? 'border-stone-900 bg-stone-900 text-white dark:border-white dark:bg-white dark:text-stone-900'
                              : 'border-stone-300 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                          }`}
                        >
                          {specialty.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3 dark:border-stone-800">
          <Checkbox
            id={`${formId}-temporary`}
            label="Akses sementara"
            checked={temporary}
            onChange={(event) => setTemporary(event.target.checked)}
          />
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${formId}-expires`}
              className="text-sm text-stone-500 dark:text-stone-400"
            >
              Berakhir
            </label>
            <div className="min-w-[150px]">
              <Input
                id={`${formId}-expires`}
                type="date"
                min={minDate}
                value={expiresOn}
                disabled={!temporary}
                onChange={(event) => setExpiresOn(event.target.value)}
                className="min-h-[40px] rounded-lg border-stone-300 bg-white px-2.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
              />
            </div>
          </div>
        </div>
        {temporary && (
          <p className="-mt-3 text-xs text-stone-500 dark:text-stone-400">
            Akses berakhir di akhir hari itu (zona waktu workspace) di setiap workspace yang
            dipilih. Bisa diperpanjang atau dihapus dari sel matriks.
          </p>
        )}

        <p className="rounded-xl bg-stone-100 px-3.5 py-2.5 text-xs text-stone-600 dark:bg-stone-800/60 dark:text-stone-300">
          Email undangan berisi tautan untuk menyetel password. Status tampil sebagai{' '}
          <strong>Menunggu aktivasi</strong> sampai user masuk pertama kali. Orang yang sudah punya
          akun langsung mendapat akses.
        </p>

        {onSaveTemplate && assignmentsReady && (
          <details className="rounded-xl border border-stone-200 px-4 py-2 dark:border-stone-800">
            <summary className="cursor-pointer py-1 text-sm font-semibold text-stone-800 dark:text-stone-200">
              Simpan pilihan workspace dan peran sebagai template
            </summary>
            <div className="flex flex-col gap-2 py-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Input
                  id={`${formId}-template-name`}
                  label="Nama template"
                  value={templateName}
                  maxLength={60}
                  onChange={(event) => setTemplateName(event.target.value)}
                />
              </div>
              <Button
                variant="outline"
                onClick={() => void saveTemplate()}
                isLoading={isSavingTemplate}
                disabled={!templateName.trim()}
              >
                Simpan template
              </Button>
            </div>
          </details>
        )}

        {problems.length > 0 && (emailText.trim() || assignments.length > 0) && (
          <ul className="space-y-0.5 text-xs text-stone-500 dark:text-stone-400" aria-live="polite">
            {problems.map((problem) => (
              <li key={problem}>• {problem}</li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
};
