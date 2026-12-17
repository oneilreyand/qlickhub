import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type {
  TicketDetail,
  TicketNoteKind,
  TicketStatus,
  TicketToBugInput,
} from '@qlick/contracts';
import { LinkTicketBugModal } from '../components/ui/organisms/LinkTicketBugModal';
import { TicketToBugModal, type PickerOption } from '../components/ui/organisms/TicketToBugModal';
import { TicketDetailView } from '../components/ui/organisms/tickets/TicketDetailView';
import { bugService } from '../lib/api/bugService';
import { taskService } from '../lib/api/taskService';
import { ticketService } from '../lib/api/ticketService';
import { workspaceService } from '../lib/api/workspaceService';
import { BUG_STATUS_LABELS, TICKET_STATUS_LABELS } from '../lib/utils/bugLabels';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { enqueueSnackbar } from '../store/uiSlice';

const NOTE_KIND_LABELS: Record<TicketNoteKind, string> = {
  note: 'Catatan internal',
  reply: 'Balasan ke user',
};

/** TK-P2 (AC-5.3): Support records and follows tickets; QA, Owner, and Admin work them into Bugs. */
const BUG_LINK_ROLES = ['owner', 'admin', 'qa'];

/**
 * USER-TICKETS TK-P1–P3: route/data/permission orchestrator for `/tickets/:number`.
 */
export const TicketDetailPage: React.FC = () => {
  const { number } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const activeWorkspaceId = useAppSelector((state) => state.workspace.activeWorkspaceId);
  const canLinkBugs = useAppSelector((state) => {
    const { workspaces } = state.workspace;
    const active = workspaces.find((workspace) => workspace.id === activeWorkspaceId);
    return BUG_LINK_ROLES.includes((active?.role || active?.myRole || '').toLowerCase());
  });

  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [bugModal, setBugModal] = useState<'to-bug' | 'link' | null>(null);
  const [bugModalError, setBugModalError] = useState<string | null>(null);
  const [features, setFeatures] = useState<PickerOption[]>([]);
  const [developers, setDevelopers] = useState<PickerOption[]>([]);
  const [openBugs, setOpenBugs] = useState<PickerOption[]>([]);

  const load = useCallback(async () => {
    if (!activeWorkspaceId || !number) return;
    setError(null);
    try {
      setTicket(await ticketService.getTicket(activeWorkspaceId, Number(number)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tiket gagal dimuat.');
    }
  }, [activeWorkspaceId, number]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeStatus = async (status: TicketStatus, reason?: string): Promise<boolean> => {
    if (!activeWorkspaceId || !ticket) return false;
    setIsBusy(true);
    try {
      setTicket(
        await ticketService.changeStatus(activeWorkspaceId, ticket.number, {
          status,
          ...(reason ? { closeReason: reason } : {}),
        }),
      );
      dispatch(enqueueSnackbar(`Status tiket: ${TICKET_STATUS_LABELS[status]}`, 'success'));
      return true;
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Status gagal diubah.', 'error'),
      );
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const openBugModal = async (kind: 'to-bug' | 'link') => {
    if (!activeWorkspaceId) return;
    setBugModalError(null);
    setBugModal(kind);
    try {
      if (kind === 'to-bug') {
        const [tasks, members] = await Promise.all([
          taskService.listTasks(activeWorkspaceId, { rootOnly: true, limit: 100 }),
          workspaceService.getMembers(activeWorkspaceId),
        ]);
        setFeatures(
          tasks.tasks
            .filter((task) => task.status !== 'done' && task.status !== 'canceled')
            .map((task) => ({ id: task.id, label: task.title })),
        );
        setDevelopers(
          members
            .filter((member) => member.role === 'dev')
            .map((member) => ({
              id: member.userId,
              label: member.user?.name || member.user?.email || member.userId,
            })),
        );
      } else {
        const linked = new Set(ticket?.linkedBugs.map((bug) => bug.id));
        const bugs = await bugService.listBugs(activeWorkspaceId);
        setOpenBugs(
          bugs
            .filter((bug) => bug.status !== 'rejected' && !linked.has(bug.id))
            .map((bug) => ({
              id: bug.id,
              label: `${bug.title} · ${BUG_STATUS_LABELS[bug.status]}`,
            })),
        );
      }
    } catch (err) {
      setBugModalError(err instanceof Error ? err.message : 'Data pilihan gagal dimuat.');
    }
  };

  const runBugAction = async (action: () => Promise<TicketDetail>, done: string) => {
    setIsBusy(true);
    setBugModalError(null);
    try {
      setTicket(await action());
      setBugModal(null);
      dispatch(enqueueSnackbar(done, 'success'));
    } catch (err) {
      setBugModalError(err instanceof Error ? err.message : 'Aksi gagal.');
    } finally {
      setIsBusy(false);
    }
  };

  const addNote = async (kind: TicketNoteKind, body: string): Promise<boolean> => {
    if (!activeWorkspaceId || !ticket) return false;
    setIsBusy(true);
    try {
      setTicket(
        await ticketService.addNote(activeWorkspaceId, ticket.number, {
          kind,
          body,
        }),
      );
      dispatch(enqueueSnackbar(`${NOTE_KIND_LABELS[kind]} tersimpan`, 'success'));
      return true;
    } catch (err) {
      dispatch(
        enqueueSnackbar(err instanceof Error ? err.message : 'Catatan gagal disimpan.', 'error'),
      );
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <TicketDetailView
      ticket={ticket}
      error={error}
      canLinkBugs={canLinkBugs}
      isBusy={isBusy}
      onBack={() => navigate('/tickets')}
      onChangeStatus={changeStatus}
      onOpenBugModal={(kind) => void openBugModal(kind)}
      onAddNote={addNote}
      modals={
        ticket && canLinkBugs ? (
          <>
            <TicketToBugModal
              isOpen={bugModal === 'to-bug'}
              ticket={ticket}
              features={features}
              developers={developers}
              isSaving={isBusy}
              error={bugModalError}
              onClose={() => setBugModal(null)}
              onSubmit={(input: TicketToBugInput) =>
                void runBugAction(
                  () => ticketService.toBug(activeWorkspaceId!, ticket.number, input),
                  'Bug dibuat dan ditautkan',
                )
              }
            />
            <LinkTicketBugModal
              isOpen={bugModal === 'link'}
              bugs={openBugs}
              isSaving={isBusy}
              error={bugModalError}
              onClose={() => setBugModal(null)}
              onSubmit={(bugId) =>
                void runBugAction(
                  () => ticketService.linkBug(activeWorkspaceId!, ticket.number, { bugId }),
                  'Tiket digabung ke bug',
                )
              }
            />
          </>
        ) : null
      }
    />
  );
};
