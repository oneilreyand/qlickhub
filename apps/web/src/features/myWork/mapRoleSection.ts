import type {
  ReportAction,
  ReportActionCode,
  ReportCardKey,
  ReportCompletedKey,
  ReportFeatureProgress,
  ReportRole,
  ReportRoleSection,
  ReportTestProgress,
  ReportWaiting,
  WorkspaceRole,
} from '@qlick/contracts';
import type {
  FeatureProgressRow,
  ReportEntryView,
  ReportPill,
  ReportSummaryCard,
  ReportTarget,
  RoleSectionViewData,
  TestProgressRow,
} from '../../components/ui/organisms/myWorkReport';
import { BUG_SEVERITY_LABELS } from '../../lib/utils/bugLabels';
import { getBugWorkPath } from '../../lib/utils/taskRoutes';
import { formatDayMonth, joinNames, relativeDay, sentence } from './reportFormat';

/**
 * ROLE-REPORTS (ADR-055): turns one role section of the API into sentences. Which entry is listed,
 * its order and every number come from the backend; this file only chooses words and links.
 */
type Entry = ReportAction | ReportWaiting;

const pill = (label: string, tone: ReportPill['tone']): ReportPill => ({ label, tone });

const TAB_LABEL: Record<ReportRole, string> = {
  planner: 'Feature',
  developer: 'Developer',
  qa: 'QA',
};
const HOLDER_LABEL: Record<ReportRole, string> = {
  planner: 'PO',
  developer: 'Developer',
  qa: 'QA',
};
const WORKSPACE_ROLE_LABEL: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  po: 'PO',
  dev: 'Developer',
  qa: 'QA',
  support: 'Support',
};

/** "Developer di Payment dan Mobile App", one part per role the reader holds. */
export function roleSummary(sections: ReportRoleSection[]): string {
  const byRole = new Map<WorkspaceRole, Map<string, string>>();
  for (const workspace of sections.flatMap((section) => section.workspaces)) {
    const names = byRole.get(workspace.role) ?? new Map<string, string>();
    names.set(workspace.id, workspace.name);
    byRole.set(workspace.role, names);
  }
  return [...byRole]
    .map(([role, names]) => `${WORKSPACE_ROLE_LABEL[role]} di ${joinNames([...names.values()])}`)
    .join(' · ');
}

const CARDS: Record<ReportCardKey, Omit<ReportSummaryCard, 'key' | 'value' | 'total'>> = {
  late: {
    pill: pill('Telat', 'late'),
    hint: 'Di tanganmu, lewat tenggat',
    block: 'items',
    punctuality: 'late',
  },
  at_risk: {
    pill: pill('Berisiko', 'risk'),
    hint: 'Mepet tenggat atau terhambat',
    block: 'items',
    punctuality: 'at_risk',
  },
  waiting: {
    pill: pill('Menunggu orang lain', 'waiting'),
    hint: 'QA, PO, atau pihak luar',
    block: 'side',
  },
  on_time: {
    pill: pill('Tepat waktu', 'good'),
    hint: 'Dari kirim terakhir ke QA',
    block: 'items',
    punctuality: 'on_time',
  },
  to_review: { pill: pill('Perlu direview', 'risk'), hint: 'Subtask Developer', block: 'actions' },
  to_retest: {
    pill: pill('Perlu retest', 'risk'),
    hint: 'Bug yang sudah diperbaiki',
    block: 'actions',
  },
  ready_to_test: {
    pill: pill('Siap diuji', 'good'),
    hint: 'Semua Subtask Dev siap',
    block: 'actions',
  },
  needs_action: {
    pill: pill('Perlu tindakanmu', 'risk'),
    hint: 'Keputusan dan pertanyaan',
    block: 'actions',
  },
  features_late: {
    pill: pill('Feature telat', 'late'),
    hint: 'Lewat tenggat, belum selesai',
    block: 'progress',
  },
  features_at_risk: {
    pill: pill('Feature berisiko', 'risk'),
    hint: 'Bisa meleset dari tenggat',
    block: 'progress',
  },
  ready_for_release: {
    pill: pill('Siap masuk rilis', 'good'),
    hint: 'Disetujui, belum masuk rilis',
    block: 'side',
  },
};

function mapCard(role: ReportRole, card: ReportRoleSection['cards'][number]): ReportSummaryCard {
  const view = { ...card, ...CARDS[card.key] };
  // Only the Developer section has the full list to filter.
  return role === 'developer' || view.block !== 'items'
    ? view
    : { ...view, block: 'progress', punctuality: undefined };
}

/** The page reads the active Workspace, so a target always carries its own. */
const FEATURE_QUERY: Partial<Record<ReportActionCode, string>> = {
  decide_release: '?fokus=rilis',
  approve_brief: '?tahap=prd',
  complete_requirement: '?tahap=prd',
  schedule_feature: '?tahap=task',
};
function pathOf(subjectType: Entry['subjectType'], subjectId: string, query = ''): string {
  if (subjectType === 'bug') return getBugWorkPath(subjectId);
  return subjectType === 'feature'
    ? `/work/features/${subjectId}${query}`
    : `/work/subtasks/${subjectId}`;
}

const contextOf = (entry: Entry, first?: string | null) =>
  [first, first === entry.featureName ? null : entry.featureName, entry.workspaceName]
    .filter(Boolean)
    .join(' · ');

const bugPill = (entry: Entry): ReportPill =>
  entry.severity
    ? pill(
        `Bug · ${BUG_SEVERITY_LABELS[entry.severity]}`,
        entry.severity === 'critical' ? 'late' : 'neutral',
      )
    : pill('Bug', 'neutral');

const workingDays = (entry: Entry) => entry.workingDaysSince ?? 0;
const since = (entry: Entry) => (entry.since ? `sejak ${formatDayMonth(entry.since)}` : null);
const joined = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(', ') || null;

/** Late and at-risk always win over the neutral label of the action itself. */
function schedulePill(entry: Entry, otherwise: ReportPill): ReportPill {
  if (entry.punctuality === 'late') return pill(`Telat ${entry.daysLate} hari`, 'late');
  if (entry.punctuality === 'at_risk') return pill('Berisiko', 'risk');
  return otherwise;
}

const dueText = (entry: Entry, today: string) =>
  entry.dueDate ? `tenggat ${relativeDay(entry.dueDate, today)}` : 'belum ada tenggat';

interface EntryWords {
  title?: string;
  context?: string;
  pill: ReportPill;
  text?: string | null;
  quote?: ReportEntryView['quote'];
  outcome?: ReportEntryView['outcome'];
  actionLabel?: string;
}

const quoteOf = (label: string, entry: Entry) => (entry.note ? { label, text: entry.note } : null);

function actionWords(entry: ReportAction, today: string, startedTests: Set<string>): EntryWords {
  switch (entry.code) {
    case 'fix_review':
      return {
        pill: schedulePill(entry, pill('Perlu perbaikan', 'risk')),
        text: entry.since
          ? `QA minta perbaikan ${formatDayMonth(entry.since)}`
          : 'QA minta perbaikan',
        quote: quoteOf('Catatan QA', entry),
        actionLabel: 'Perbaiki',
      };
    case 'start_subtask':
      return {
        pill: schedulePill(entry, pill('Belum dimulai', 'neutral')),
        text:
          entry.punctuality === 'late' || entry.punctuality === 'at_risk'
            ? `Belum dimulai, ${dueText(entry, today)}`
            : sentence(dueText(entry, today)),
        actionLabel: 'Mulai',
      };
    case 'continue_subtask':
      return {
        pill: schedulePill(entry, pill('Dikerjakan', 'neutral')),
        text: sentence(dueText(entry, today)),
        actionLabel: 'Lanjutkan',
      };
    case 'fix_bug':
      return {
        pill: bugPill(entry),
        text: entry.since ? `Dilaporkan ${relativeDay(entry.since, today)}` : null,
        actionLabel: 'Buka bug',
      };
    case 'answer_question':
      return {
        pill: pill('Pertanyaan tim', 'risk'),
        text: sentence(joined(entry.personName && `dari ${entry.personName}`, since(entry)) ?? ''),
        quote: quoteOf('Pertanyaan', entry),
        actionLabel: 'Jawab',
      };
    case 'resolve_blocker':
      return {
        pill: pill('Hambatan', 'risk'),
        text: sentence(joined('kamu PIC-nya', since(entry)) ?? ''),
        quote: quoteOf('Hambatan', entry),
        actionLabel: 'Buka hambatan',
      };
    case 'review_subtask': {
      const isToday = entry.since === today;
      return {
        title: `Review: ${entry.title}`,
        pill: isToday
          ? pill('Dikirim hari ini', 'neutral')
          : entry.since
            ? pill(`Menunggu ${workingDays(entry)} hari kerja`, 'risk')
            : pill('Menunggu review', 'risk'),
        text: isToday
          ? entry.personName && `Dari ${entry.personName}`
          : entry.since
            ? `Dikirim ${entry.personName ? `${entry.personName} ` : ''}${formatDayMonth(entry.since)}`
            : entry.personName && `Dari ${entry.personName}`,
        actionLabel: 'Review',
      };
    }
    case 'retest_bug':
      return {
        title: `Retest: ${entry.title}`,
        pill: bugPill(entry),
        text: entry.since ? `Perbaikan dikirim ${formatDayMonth(entry.since)}` : null,
        actionLabel: 'Retest',
      };
    case 'test_subtask':
      return {
        title: `Uji: ${entry.featureName ?? entry.title}`,
        context: contextOf({ ...entry, featureName: null }, entry.title),
        pill: schedulePill(entry, pill('Siap diuji', 'good')),
        text: sentence(dueText(entry, today)),
        actionLabel: startedTests.has(entry.subjectId) ? 'Lanjut uji' : 'Mulai uji',
      };
    case 'record_sign_off':
      return {
        title: `Sign-off: ${entry.featureName ?? entry.title}`,
        context: contextOf({ ...entry, featureName: null }, entry.title),
        pill: pill('Siap sign-off', 'good'),
        text: 'Semua syarat uji terpenuhi',
        actionLabel: 'Sign-off',
      };
    case 'decide_release':
      return {
        pill: pill('Putuskan rilis', 'risk'),
        text: entry.detail ?? (entry.since && `QA sign-off ${formatDayMonth(entry.since)}`),
        actionLabel: 'Putuskan',
      };
    case 'approve_brief':
      return {
        pill: pill('Setujui Brief', 'risk'),
        text: 'QA belum bisa mulai siklus uji',
        actionLabel: 'Buka Brief',
      };
    case 'complete_requirement':
      return {
        pill: pill('Lengkapi Requirement', 'risk'),
        text: entry.detail,
        actionLabel: 'Lengkapi',
      };
    case 'schedule_feature':
      return {
        pill: pill('Atur jadwal', 'risk'),
        text: entry.detail,
        actionLabel: 'Atur jadwal',
      };
  }
}

/** The clock of Developer work stops at the hand-off; say on which side of the due date. */
function handOffOutcome(entry: ReportWaiting): ReportEntryView['outcome'] {
  if (!entry.since) return { text: 'Tanggal kirim ke QA tidak tercatat', tone: 'neutral' };
  const sent = `Dikirim ${formatDayMonth(entry.since)}`;
  if (!entry.dueDate) return { text: `${sent}, tanpa tenggat`, tone: 'neutral' };
  if (entry.since > entry.dueDate) {
    return {
      text: `${sent}, lewat ${entry.daysLate} hari dari tenggat ${formatDayMonth(entry.dueDate)}`,
      tone: 'late',
    };
  }
  return entry.since === entry.dueDate
    ? { text: `${sent}, tepat di tenggat`, tone: 'good' }
    : { text: `${sent}, sebelum tenggat ${formatDayMonth(entry.dueDate)}`, tone: 'good' };
}

const waitedText = (entry: Entry) =>
  entry.since === null
    ? null
    : workingDays(entry) === 0
      ? 'Belum sehari kerja'
      : `${workingDays(entry)} hari kerja`;

function waitingWords(entry: ReportWaiting, today: string): EntryWords {
  switch (entry.code) {
    case 'qa_review':
      return {
        pill: pill('Menunggu review QA', 'waiting'),
        text: waitedText(entry),
        outcome: handOffOutcome(entry),
      };
    case 'qa_retest':
      return {
        context: contextOf(entry, 'Bug'),
        pill: pill('Menunggu retest QA', 'waiting'),
        text: waitedText(entry),
      };
    case 'answer':
      return {
        pill: pill('Menunggu jawaban', 'waiting'),
        text: since(entry),
        quote: quoteOf('Pertanyaanmu', entry),
      };
    case 'blocker':
      return {
        pill: pill(
          workingDays(entry) === 0 ? 'Terhambat' : `Terhambat ${workingDays(entry)} hari kerja`,
          'risk',
        ),
        text: joined(entry.note, entry.personName && `PIC ${entry.personName}`),
        outcome:
          entry.punctuality === 'late'
            ? {
                text: `Telat ${entry.daysLate} hari dari tenggat ${formatDayMonth(entry.dueDate!)}`,
                tone: 'late',
              }
            : null,
      };
    case 'developer_ready': {
      const isPastDue = entry.dueDate !== null && entry.dueDate < today;
      return {
        title: `Uji: ${entry.featureName ?? entry.title}`,
        context: contextOf({ ...entry, featureName: null }, entry.title),
        pill: pill('Menunggu Developer', 'waiting'),
        text: entry.readiness
          ? `${entry.readiness.ready} dari ${entry.readiness.total} Subtask siap`
          : null,
        outcome: {
          text: isPastDue
            ? `Tenggat ${formatDayMonth(entry.dueDate!)} lewat, tetapi tidak dihitung telat`
            : sentence(dueText(entry, today)),
          tone: 'neutral',
        },
      };
    }
    case 'developer_fix':
      return entry.subjectType === 'bug'
        ? {
            context: contextOf(entry, 'Bug laporanmu'),
            pill: bugPill(entry),
            text:
              workingDays(entry) === 0
                ? 'Baru dilaporkan'
                : `${workingDays(entry)} hari kerja di Developer`,
          }
        : {
            pill: pill('Diperbaiki Developer', 'waiting'),
            text: sentence(joined(entry.personName, since(entry)) ?? ''),
          };
    case 'brief_approval':
      return {
        title: `Uji: ${entry.featureName ?? entry.title}`,
        context: contextOf({ ...entry, featureName: null }, entry.title),
        pill: pill('Menunggu Brief disetujui', 'waiting'),
        text: 'Siklus uji belum bisa dimulai',
      };
  }
}

function entryView(entry: Entry, words: EntryWords): ReportEntryView {
  const query = FEATURE_QUERY[entry.code as ReportActionCode];
  return {
    id: `${entry.code}:${entry.id}`,
    title: words.title ?? entry.title,
    context: words.context ?? contextOf(entry),
    pill: words.pill,
    text: words.text || null,
    quote: words.quote ?? null,
    outcome: words.outcome ?? null,
    actionLabel: words.actionLabel ?? null,
    target: {
      path: pathOf(entry.subjectType, entry.subjectId, query),
      workspaceId: entry.workspaceId,
    },
  };
}

function holdPill({ hold, signedOffDate }: ReportTestProgress): ReportPill {
  const { count } = hold;
  switch (hold.code) {
    case 'waiting_developer':
      return count
        ? pill(`Menunggu ${count} Subtask Dev`, 'waiting')
        : pill('Belum ada Subtask Dev', 'waiting');
    case 'brief_not_approved':
      return pill('Brief belum disetujui PO', 'waiting');
    case 'cycle_not_started':
      return pill('Siklus uji belum dimulai', 'risk');
    case 'bugs_unverified':
      return pill(`${count} bug belum diverifikasi`, 'risk');
    case 'tests_failed':
      return pill(`${count} Test Case gagal`, 'late');
    case 'tests_remaining':
      return pill(`${count} Test Case belum diuji`, 'risk');
    case 'criteria_untested':
      return pill(`${count} AC belum diuji`, 'risk');
    case 'evidence_missing':
      return pill(`${count} hasil uji tanpa evidence`, 'risk');
    case 'ready_to_sign_off':
      return pill('Siap sign-off', 'good');
    case 'signed_off':
      return pill(signedOffDate ? `Sign-off ${formatDayMonth(signedOffDate)}` : 'Sign-off', 'good');
  }
}

const mapTestProgress = (row: ReportTestProgress): TestProgressRow => ({
  id: row.qaSubtaskId,
  title: row.title,
  workspaceName: row.workspaceName,
  developerReady: row.developerReady,
  testCases: row.testCases,
  failed: row.failed,
  untestedCriteria: row.untestedCriteria,
  hold: holdPill(row),
  target: { path: `/work/subtasks/${row.qaSubtaskId}`, workspaceId: row.workspaceId },
});

const ATTENTION: Record<ReportFeatureProgress['attention'][number]['code'], (n: number) => string> =
  {
    open_blocker: (n) => `${n} hambatan`,
    severe_bug: (n) => `${n} bug Critical/Major`,
    release_decision: () => 'menunggu keputusan rilis',
    unanswered_question: (n) => `${n} pertanyaan belum dijawab`,
    brief_not_approved: () => 'Brief belum disetujui',
    requirement_incomplete: () => 'Requirement belum lengkap',
    subtask_late: (n) => `${n} Subtask telat`,
    subtask_not_started: (n) => `${n} Subtask belum dimulai`,
    bug_waiting_retest: (n) => `${n} bug menunggu retest`,
    not_broken_down: () => 'belum dipecah jadi Subtask',
  };
/** The most important facts; the Feature page has the rest. */
const ATTENTION_LIMIT = 2;

function featurePill(row: ReportFeatureProgress): ReportPill | null {
  if (row.punctuality === 'late') return pill(`Telat ${row.daysLate} hari`, 'late');
  if (row.punctuality === 'at_risk') return pill('Berisiko', 'risk');
  return row.dueDate ? null : pill('Tanpa tenggat', 'missing');
}

const mapFeatureProgress = (row: ReportFeatureProgress): FeatureProgressRow => ({
  id: row.featureId,
  title: row.title,
  workspaceName: row.workspaceName,
  dueLabel: row.dueDate ? formatDayMonth(row.dueDate) : null,
  duePill: featurePill(row),
  developer: row.developer,
  qa: row.qa,
  holderLabel: HOLDER_LABEL[row.holder],
  attention: sentence(
    row.attention
      .slice(0, ATTENTION_LIMIT)
      .map(({ code, count }) => ATTENTION[code](count))
      .join(', ') || 'tidak ada',
  ),
  target: { path: `/work/features/${row.featureId}`, workspaceId: row.workspaceId },
});

const COMPLETED_NOUN: Record<ReportCompletedKey, string> = {
  subtasks: 'Subtask',
  bug_fixes: 'perbaikan bug',
  test_results: 'hasil uji',
  reviews: 'review',
  retests: 'retest',
  sign_offs: 'sign-off',
  features: 'Feature',
  release_decisions: 'keputusan rilis',
  answers: 'pertanyaan dijawab',
};

const triageNote = (count: number | null) =>
  count === null
    ? null
    : count === 0
      ? 'Tidak ada temuan yang menunggu triase QA di workspace.'
      : `${count} temuan menunggu triase QA. Daftarnya ada di Bug & Tiket.`;

function readyForRelease(section: ReportRoleSection): RoleSectionViewData['side'] {
  const workspaces = new Map(
    section.readyForRelease.map((row) => [row.workspaceId, row.workspaceName]),
  );
  return {
    title: 'Siap masuk rilis',
    emptyText: 'Tidak ada Feature yang menunggu dimasukkan ke rilis.',
    entries: section.readyForRelease.map((row) => ({
      id: row.featureId,
      title: row.title,
      context: row.workspaceName,
      pill: pill('Rilis disetujui', 'good'),
      text: formatDayMonth(row.approvedDate),
      quote: null,
      outcome: null,
      actionLabel: null,
      target: { path: `/work/features/${row.featureId}`, workspaceId: row.workspaceId },
    })),
    // The Rilis page shows one Workspace at a time.
    links: [...workspaces].map(([workspaceId, name]): { label: string; target: ReportTarget } => ({
      label: workspaces.size > 1 ? `Buka Rilis ${name}` : 'Buka halaman Rilis',
      target: { path: '/releases', workspaceId },
    })),
  };
}

export function mapRoleSection(section: ReportRoleSection, today: string): RoleSectionViewData {
  const startedTests = new Set(
    section.testProgress.filter((row) => row.testCases.done > 0).map((row) => row.qaSubtaskId),
  );
  return {
    role: section.role,
    tabLabel: TAB_LABEL[section.role],
    cards: section.cards.map((card) => mapCard(section.role, card)),
    actions: section.actions.map((row) => entryView(row, actionWords(row, today, startedTests))),
    actionsNote:
      section.role === 'planner'
        ? 'Keputusan di daftar ini milik semua PO di workspace.'
        : triageNote(section.triageWaiting),
    side:
      section.role === 'planner'
        ? readyForRelease(section)
        : {
            title: 'Menunggu orang lain',
            emptyText: 'Tidak ada kerjaanmu yang menunggu orang lain.',
            entries: section.waiting.map((row) => entryView(row, waitingWords(row, today))),
            links: [],
          },
    testProgress: section.role === 'qa' ? section.testProgress.map(mapTestProgress) : null,
    featureProgress:
      section.role === 'planner' ? section.featureProgress.map(mapFeatureProgress) : null,
    completed: section.completed
      .filter((group) => group.count > 0)
      .map((group) => ({
        key: group.key,
        count: group.count,
        noun: COMPLETED_NOUN[group.key],
        items: group.items.map((item) => ({
          id: item.id,
          title: item.title,
          meta: `${item.workspaceName} · ${formatDayMonth(item.date)}`,
          target: {
            path: pathOf(item.subjectType, item.subjectId),
            workspaceId: item.workspaceId,
          },
        })),
      })),
  };
}
