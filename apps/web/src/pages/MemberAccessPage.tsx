import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookmarkCheck, FileUp, RefreshCw, UserRoundPlus } from 'lucide-react';
import type {
  AssignableWorkspaceRole,
  DeveloperSpecialty,
  MemberAccessOverview,
  MemberAccessPerson,
} from '@qlick/contracts';
import { Alert } from '../components/ui/atoms/Alert';
import { Button } from '../components/ui/atoms/Button';
import { Skeleton } from '../components/ui/atoms/Skeleton';
import { AccessRestricted } from '../components/ui/organisms/AccessRestricted';
import { Modal } from '../components/ui/molecules/Modal';
import {
  InviteMemberModal,
  type InviteSubmission,
} from '../components/ui/organisms/InviteMemberModal';
import {
  MemberAccessMatrix,
  type MemberAccessFilter,
  type MemberCellTarget,
} from '../components/ui/organisms/MemberAccessMatrix';
import { MemberAccessCellModal } from '../components/ui/organisms/MemberAccessCellModal';
import { RoleTemplatesModal } from '../components/ui/organisms/RoleTemplatesModal';
import { MemberImportDialog } from '../components/ui/organisms/memberAccess/MemberImportDialog';
import { MemberPersonPanel } from '../components/ui/organisms/memberAccess/MemberPersonPanel';
import { useRoleTemplates } from '../features/memberAccess/useRoleTemplates';
import { memberAccessService } from '../lib/api/memberAccessService';
import { workspaceService } from '../lib/api/workspaceService';
import { selectCurrentUserId } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { enqueueSnackbar } from '../store/uiSlice';

type PageState =
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: MemberAccessOverview };

/**
 * MEMBER-ACCESS-HUB P2: "Tim & Akses" (renamed by UX-NAV-CLARITY) — the one place to manage
 * people: who can enter which Workspace across every Workspace the caller manages as Owner/Admin,
 * plus a per-person panel for capacity, time off and password. Changes use the per-Workspace
 * endpoints.
 */
export const MemberAccessPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector(selectCurrentUserId);
  const storeWorkspaces = useAppSelector((state) => state.workspace.workspaces);
  const [state, setState] = useState<PageState>({ status: 'loading' });
  const [filter, setFilter] = useState<MemberAccessFilter>({ tab: 'all', query: '', role: 'all' });
  const [target, setTarget] = useState<MemberCellTarget | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MemberAccessPerson | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [personId, setPersonId] = useState<string | null>(null);
  const roleTemplates = useRoleTemplates();
  const { load: loadTemplates } = roleTemplates;

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      setState({ status: 'ready', data: await memberAccessService.getOverview() });
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      setState(
        status === 403
          ? { status: 'denied' }
          : {
              status: 'error',
              message: error instanceof Error ? error.message : 'Data akses gagal dimuat.',
            },
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Refresh without the loading state so open dialogs keep their input (P7). */
  const refresh = useCallback(async () => {
    try {
      setState({ status: 'ready', data: await memberAccessService.getOverview() });
    } catch {
      // Keep the current data; the next full load shows the error.
    }
  }, []);

  const data = state.status === 'ready' ? state.data : null;
  const manageable = useMemo(() => {
    const ids = new Set(data?.workspaces.filter((w) => !w.archived).map((w) => w.id) ?? []);
    return storeWorkspaces.filter((workspace) => ids.has(workspace.id));
  }, [data, storeWorkspaces]);

  // AUTH-018: Workspaces where the actor is Owner; only there may the Admin role be granted.
  const ownedWorkspaceIds = useMemo(
    () => data?.workspaces.filter((w) => w.actorRole === 'owner').map((w) => w.id) ?? [],
    [data],
  );

  const notify = (message: string, tone: 'success' | 'error') =>
    dispatch(enqueueSnackbar(message, tone));

  const run = async (action: () => Promise<unknown>, success: string) => {
    setIsSaving(true);
    try {
      await action();
      notify(success, 'success');
      setTarget(null);
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Perubahan gagal disimpan.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const targetWorkspace = data?.workspaces.find((w) => w.id === target?.workspaceId);
  const targetMembership = target?.person.memberships.find(
    (m) => m.workspaceId === target.workspaceId,
  );

  const save = (role: AssignableWorkspaceRole, specialties: DeveloperSpecialty[]) => {
    if (!target || !targetWorkspace) return;
    const { person, workspaceId } = target;
    void run(
      () =>
        targetMembership
          ? workspaceService.updateMemberRole(workspaceId, person.userId, {
              role,
              specialties: role === 'dev' ? specialties : [],
            })
          : workspaceService.addMember(workspaceId, {
              email: person.email,
              assignments: [{ workspaceId, role, specialties: role === 'dev' ? specialties : [] }],
            }),
      targetMembership
        ? `Akses ${person.name} di ${targetWorkspace.name} diperbarui.`
        : `${person.name} ditambahkan ke ${targetWorkspace.name}.`,
    );
  };

  const remove = () => {
    if (!target || !targetWorkspace) return;
    void run(
      () => workspaceService.removeMember(target.workspaceId, target.person.userId),
      `${target.person.name} dikeluarkan dari ${targetWorkspace.name}.`,
    );
  };

  const saveExpiry = (expiresOn: string | null) => {
    if (!target || !targetWorkspace) return;
    void run(
      () =>
        workspaceService.updateMemberExpiry(target.workspaceId, target.person.userId, expiresOn),
      expiresOn
        ? `Akses ${target.person.name} di ${targetWorkspace.name} berlaku sampai ${expiresOn}.`
        : `Batas akses ${target.person.name} di ${targetWorkspace.name} dihapus.`,
    );
  };

  const invitationAction = async (person: MemberAccessPerson, kind: 'resend' | 'cancel') => {
    setBusyUserId(person.userId);
    try {
      if (kind === 'resend') {
        await memberAccessService.resendInvite(person.userId);
        notify(
          `Undangan baru dikirim ke ${person.email}. Tautan lama tidak berlaku lagi.`,
          'success',
        );
      } else {
        const result = await memberAccessService.cancelInvite(person.userId);
        notify(
          `Undangan ${person.email} dibatalkan di ${result.workspaceIds.length} workspace.`,
          'success',
        );
        setCancelTarget(null);
        await load();
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Aksi undangan gagal.', 'error');
    } finally {
      setBusyUserId(null);
    }
  };

  // MEMBER-ACCESS-HUB P7: one invitation per email (the endpoint takes one person); failures
  // stay in the form so they can be fixed and sent again.
  const invite = async ({
    emails,
    assignments,
    expiresOn,
  }: InviteSubmission): Promise<{ failedEmails: string[] }> => {
    setIsInviting(true);
    const failed: { email: string; message: string }[] = [];
    try {
      for (const email of emails) {
        try {
          await workspaceService.addMember(assignments[0].workspaceId, {
            email,
            assignments,
            ...(expiresOn ? { expiresOn } : {}),
          });
        } catch (error) {
          failed.push({
            email,
            message: error instanceof Error ? error.message : 'Undangan gagal dikirim.',
          });
        }
      }
      const sent = emails.length - failed.length;
      if (sent > 0) {
        notify(
          `${sent} undangan terkirim ke ${assignments.length} workspace${expiresOn ? ` (akses sampai ${expiresOn})` : ''}.`,
          'success',
        );
        await refresh();
      }
      if (failed.length > 0) {
        notify(
          `Belum terkirim: ${failed.map((item) => `${item.email} — ${item.message}`).join('; ')}`,
          'error',
        );
      } else {
        setShowInvite(false);
      }
      return { failedEmails: failed.map((item) => item.email) };
    } finally {
      setIsInviting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-black tracking-tight text-stone-900 sm:text-3xl dark:text-white">
            Tim & Akses
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {data
              ? `Atur siapa bisa masuk ke workspace mana. Klik nama untuk kapasitas, cuti, dan kata sandi. Kamu mengelola ${data.workspaces.length} workspace sebagai Owner/Admin.`
              : 'Atur siapa bisa masuk ke workspace mana.'}
          </p>
        </div>
        {data && manageable.length > 0 && (
          <div className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap">
            <Button
              variant="outline"
              leftIcon={<BookmarkCheck className="h-4 w-4" />}
              onClick={() => {
                setShowTemplates(true);
                void loadTemplates();
              }}
              className="min-h-[44px]"
            >
              Template peran
            </Button>
            <Button
              variant="outline"
              leftIcon={<FileUp className="h-4 w-4" />}
              onClick={() => setShowImport(true)}
              className="min-h-[44px]"
            >
              Impor CSV
            </Button>
            <Button
              leftIcon={<UserRoundPlus className="h-4 w-4" />}
              onClick={() => {
                setShowInvite(true);
                void loadTemplates();
              }}
              className="min-h-[44px]"
            >
              Undang anggota
            </Button>
          </div>
        )}
      </header>

      {state.status === 'loading' && (
        <div aria-busy="true" className="space-y-3">
          <span className="sr-only">Memuat data akses…</span>
          <Skeleton variant="rectangular" className="h-12" />
          <Skeleton variant="rectangular" className="h-72" />
        </div>
      )}

      {state.status === 'denied' && (
        <AccessRestricted
          title="Tim & Akses khusus Owner dan Admin"
          description="Kamu belum menjadi Owner atau Admin di workspace mana pun."
        />
      )}

      {state.status === 'error' && (
        <div className="space-y-3">
          <Alert tone="error" title="Data akses gagal dimuat">
            {state.message}
          </Alert>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void load()}
          >
            Coba lagi
          </Button>
        </div>
      )}

      {data && (
        <MemberAccessMatrix
          overview={data}
          filter={filter}
          onFilterChange={setFilter}
          onEditCell={setTarget}
          currentUserId={currentUserId}
          onResendInvite={(person) => void invitationAction(person, 'resend')}
          onCancelInvite={setCancelTarget}
          busyUserId={busyUserId}
          onOpenPerson={(person) => setPersonId(person.userId)}
        />
      )}

      {data && (
        <MemberPersonPanel
          person={data.people.find((p) => p.userId === personId) ?? null}
          overview={data}
          currentUserId={currentUserId}
          onClose={() => setPersonId(null)}
        />
      )}

      <MemberAccessCellModal
        isOpen={Boolean(target)}
        personName={target?.person.name ?? ''}
        workspaceName={targetWorkspace?.name ?? ''}
        current={
          targetMembership && targetMembership.role !== 'owner'
            ? {
                role: targetMembership.role as AssignableWorkspaceRole,
                specialties: targetMembership.specialties,
              }
            : null
        }
        isSaving={isSaving}
        onClose={() => setTarget(null)}
        onSave={save}
        onRemove={remove}
        expiry={
          targetMembership
            ? { expiresAt: targetMembership.expiresAt, expired: targetMembership.expired }
            : undefined
        }
        openWorkCount={targetMembership?.openWorkCount}
        canSetExpiry={
          !targetWorkspace?.archived &&
          targetMembership?.role !== 'owner' &&
          (targetWorkspace?.actorRole === 'owner' || targetMembership?.role !== 'admin')
        }
        onSaveExpiry={saveExpiry}
        canManageAdmin={targetWorkspace?.actorRole === 'owner'}
      />

      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Batalkan undangan?"
        description={
          cancelTarget
            ? `${cancelTarget.email} dikeluarkan dari semua workspace yang kamu kelola dan tautan undangannya tidak berlaku lagi.`
            : undefined
        }
        size="sm"
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setCancelTarget(null)}>
            Kembali
          </Button>
          <Button
            variant="destructive"
            size="sm"
            isLoading={busyUserId !== null}
            onClick={() => cancelTarget && void invitationAction(cancelTarget, 'cancel')}
          >
            Batalkan undangan
          </Button>
        </div>
      </Modal>

      {manageable.length > 0 && (
        <InviteMemberModal
          isOpen={showInvite}
          onClose={() => setShowInvite(false)}
          workspaces={manageable}
          isSubmitting={isInviting}
          onSubmit={invite}
          templates={roleTemplates.templates ?? []}
          onSaveTemplate={roleTemplates.save}
          ownedWorkspaceIds={ownedWorkspaceIds}
        />
      )}

      <RoleTemplatesModal
        isOpen={showTemplates}
        onClose={() => setShowTemplates(false)}
        templates={roleTemplates.templates}
        error={roleTemplates.error}
        deletingId={roleTemplates.deletingId}
        onDelete={(template) => void roleTemplates.remove(template)}
      />

      <MemberImportDialog
        isOpen={showImport}
        onClose={() => setShowImport(false)}
        onImported={() => void load()}
      />
    </div>
  );
};
