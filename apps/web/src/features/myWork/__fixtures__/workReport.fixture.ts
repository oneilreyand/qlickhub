/**
 * FIXTURE — contoh data untuk Component Gallery dan unit test saja (ROLE-REPORTS).
 *
 * Bentuknya persis kontrak API (`MyWorkReportSchema`), jadi mapper ikut teruji. Nama, angka, dan
 * tanggal fiktif dan mengikuti gambar UI di `docs/features/ROLE-REPORTS/design/`. "Hari ini" adalah
 * Selasa 22 Desember 2026. Jangan diimpor dari halaman produksi.
 */
import type {
  MyWorkItem,
  MyWorkReport,
  ReportAction,
  ReportCompleted,
  ReportFeatureProgress,
  ReportRoleSection,
  ReportTestProgress,
  ReportWaiting,
  WorkspaceRole,
} from '@qlick/contracts';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const FIXTURE_WS = {
  payment: { id: '11111111-1111-4111-8111-111111111111', name: 'Payment' },
  mobile: { id: '22222222-2222-4222-8222-222222222222', name: 'Mobile App' },
};
type Ws = keyof typeof FIXTURE_WS;
const placed = (ws: Ws) => ({
  workspaceId: FIXTURE_WS[ws].id,
  workspaceName: FIXTURE_WS[ws].name,
});

type EntryOver = Partial<Omit<ReportAction, 'code'>>;
function entry(n: number, ws: Ws, featureName: string | null, title: string, over: EntryOver) {
  return {
    id: uuid(n),
    subjectType: 'subtask' as const,
    subjectId: uuid(n),
    title,
    featureId: featureName ? uuid(900) : null,
    featureName,
    ...placed(ws),
    dueDate: null,
    punctuality: null,
    daysLate: null,
    since: null,
    workingDaysSince: null,
    severity: null,
    personName: null,
    note: null,
    detail: null,
    readiness: null,
    ...over,
  };
}
const action = (code: ReportAction['code'], ...args: Parameters<typeof entry>): ReportAction => ({
  code,
  ...entry(...args),
});
const waiting = (
  code: ReportWaiting['code'],
  ...args: Parameters<typeof entry>
): ReportWaiting => ({ code, ...entry(...args) });

const completed = (key: ReportCompleted['key'], count: number, title: string): ReportCompleted => ({
  key,
  count,
  items: Array.from({ length: Math.min(count, 50) }, (_, index) => ({
    id: `${key}-${index}`,
    subjectType: key === 'features' || key === 'release_decisions' ? 'feature' : 'subtask',
    subjectId: uuid(700 + index),
    title: `${title} ${index + 1}`,
    ...placed('payment'),
    date: '2026-12-21',
  })),
});

const section = (
  role: ReportRoleSection['role'],
  workspaceRole: WorkspaceRole,
  over: Partial<ReportRoleSection>,
): ReportRoleSection => ({
  role,
  workspaces: Object.values(FIXTURE_WS).map((ws) => ({ ...ws, role: workspaceRole })),
  cards: [],
  actions: [],
  waiting: [],
  completed: [],
  featureProgress: [],
  readyForRelease: [],
  testProgress: [],
  triageWaiting: null,
  ...over,
});

const item = (
  n: number,
  ws: Ws,
  featureName: string,
  title: string,
  over: Partial<MyWorkItem>,
): MyWorkItem => ({
  taskId: uuid(n),
  kind: 'subtask',
  role: 'developer',
  title,
  featureId: uuid(900),
  featureName,
  ...placed(ws),
  status: 'in_progress',
  effort: 'm',
  startDate: null,
  dueDate: null,
  completedDate: null,
  submittedDate: null,
  waitingOn: null,
  punctuality: 'on_track',
  daysLate: null,
  reasons: [],
  openBlockerCount: 0,
  timeFairness: {
    level: 'not_applicable',
    ratio: null,
    plannedWorkingDays: null,
    medianWorkingDays: null,
    sampleCount: 0,
  },
  ...over,
});

const day = (date: string, payment: number, mobile: number, causeTaskIds: string[] = []) => ({
  date,
  segments: [
    { workspaceId: FIXTURE_WS.payment.id, percent: payment },
    { workspaceId: FIXTURE_WS.mobile.id, percent: mobile },
  ].filter((segment) => segment.percent > 0),
  totalPercent: payment + mobile,
  causeTaskIds,
});

const base: MyWorkReport = {
  generatedAt: '2026-12-22T08:00:00.000Z',
  period: { from: '2026-12-21', to: '2027-01-03' },
  workspaces: Object.values(FIXTURE_WS),
  counts: {
    on_time: 0,
    finished_late: 0,
    late: 0,
    at_risk: 0,
    waiting_on_others: 0,
    on_track: 0,
    unscheduled: 0,
  },
  items: [],
  load: {
    today: '2026-12-22',
    weeklyCapacityPoints: 15,
    capacitySource: 'workspace_default',
    dailyCapacityPoints: 3,
    days: [
      day('2026-12-21', 60, 0),
      day('2026-12-22', 80, 0),
      day('2026-12-23', 70, 0),
      day('2026-12-24', 50, 0),
      day('2026-12-25', 0, 0),
    ],
    unmeasuredTaskIds: [],
    waitingForDeveloperTaskIds: [],
    returnedTaskIds: [],
    timeOffDates: [],
    holidayDates: ['2026-12-25'],
  },
  crossWorkspace: [],
  roleSections: [],
};

const developerItems: MyWorkItem[] = [
  item(1, 'payment', 'Refund otomatis', 'API refund', {
    status: 'changes_requested',
    startDate: '2026-12-16',
    dueDate: '2026-12-21',
    punctuality: 'late',
    daysLate: 1,
  }),
  item(2, 'mobile', 'Riwayat v2', 'Layar riwayat transaksi', {
    status: 'todo',
    effort: 's',
    startDate: '2026-12-22',
    dueDate: '2026-12-23',
    punctuality: 'at_risk',
    reasons: ['due_soon_not_started'],
  }),
  item(4, 'payment', 'Fondasi akun', 'Auth dan hak akses', {
    status: 'in_review',
    startDate: '2026-12-17',
    dueDate: '2026-12-20',
    submittedDate: '2026-12-18',
    waitingOn: { role: 'qa', ready: null, total: null },
    punctuality: 'waiting_on_others',
  }),
  item(8, 'payment', 'Refund otomatis', 'Validasi nominal', {
    status: 'done',
    effort: 'xs',
    startDate: '2026-12-18',
    dueDate: '2026-12-21',
    submittedDate: '2026-12-21',
    completedDate: '2026-12-22',
    punctuality: 'on_time',
  }),
  item(9, 'mobile', 'Riwayat v2', 'Filter riwayat', {
    status: 'done',
    effort: null,
    startDate: '2026-12-15',
    dueDate: '2026-12-18',
    submittedDate: '2026-12-21',
    completedDate: '2026-12-22',
    punctuality: 'finished_late',
    daysLate: 3,
  }),
];

const developerSection = section('developer', 'dev', {
  cards: [
    { key: 'late', value: 1, total: null },
    { key: 'at_risk', value: 1, total: null },
    { key: 'waiting', value: 4, total: null },
    { key: 'on_time', value: 1, total: 2 },
  ],
  actions: [
    action('fix_review', 1, 'payment', 'Refund otomatis', 'API refund', {
      dueDate: '2026-12-21',
      punctuality: 'late',
      daysLate: 1,
      since: '2026-12-21',
      workingDaysSince: 1,
      note: 'nominal refund salah saat transaksi dibatalkan sebagian.',
    }),
    action('start_subtask', 2, 'mobile', 'Riwayat v2', 'Layar riwayat transaksi', {
      dueDate: '2026-12-23',
      punctuality: 'at_risk',
    }),
    action('fix_bug', 3, 'payment', 'Refund otomatis', 'Nominal refund tidak tampil', {
      subjectType: 'bug',
      severity: 'high',
      since: '2026-12-21',
      workingDaysSince: 1,
    }),
  ],
  waiting: [
    waiting('blocker', 5, 'payment', 'Refund otomatis', 'Sinkron status refund', {
      since: '2026-12-16',
      workingDaysSince: 4,
      personName: 'Dimas',
      note: 'Akses sandbox bank',
    }),
    waiting('qa_review', 4, 'payment', 'Fondasi akun', 'Auth dan hak akses', {
      dueDate: '2026-12-20',
      punctuality: 'waiting_on_others',
      since: '2026-12-18',
      workingDaysSince: 2,
    }),
    waiting('answer', 6, 'payment', 'Fondasi akun', 'Auth dan hak akses', {
      since: '2026-12-17',
      workingDaysSince: 3,
      note: 'Apakah PO boleh mengundang anggota baru?',
    }),
    waiting('qa_retest', 7, 'mobile', 'Notifikasi', 'Notifikasi terkirim dua kali', {
      subjectType: 'bug',
      severity: 'high',
      since: '2026-12-21',
      workingDaysSince: 1,
    }),
  ],
  completed: [completed('subtasks', 2, 'Subtask'), completed('bug_fixes', 2, 'Bug')],
});

export const developerReportFixture: MyWorkReport = {
  ...base,
  items: developerItems,
  counts: {
    ...base.counts,
    late: 1,
    at_risk: 1,
    waiting_on_others: 1,
    on_time: 1,
    finished_late: 1,
  },
  load: {
    ...base.load,
    days: [
      day('2026-12-21', 40, 20),
      day('2026-12-22', 40, 40),
      day('2026-12-23', 60, 60, [uuid(2), uuid(1)]),
      day('2026-12-24', 60, 30),
      day('2026-12-25', 0, 0),
      day('2026-12-28', 40, 30),
      day('2026-12-29', 40, 30),
      day('2026-12-30', 50, 0),
      day('2026-12-31', 30, 0),
      day('2027-01-01', 0, 0),
    ],
    holidayDates: ['2026-12-25', '2027-01-01'],
  },
  roleSections: [developerSection],
};

const testRow = (
  n: number,
  ws: Ws,
  title: string,
  over: Partial<ReportTestProgress>,
): ReportTestProgress => ({
  featureId: uuid(n + 100),
  qaSubtaskId: uuid(n),
  title,
  ...placed(ws),
  dueDate: '2026-12-24',
  developerReady: { done: 3, total: 3 },
  testCases: { done: 0, total: 12 },
  failed: 0,
  untestedCriteria: 0,
  hold: { code: 'cycle_not_started', count: 0 },
  signedOffDate: null,
  ...over,
});

const qaSection = section('qa', 'qa', {
  cards: [
    { key: 'to_review', value: 2, total: null },
    { key: 'to_retest', value: 1, total: null },
    { key: 'ready_to_test', value: 1, total: null },
    { key: 'late', value: 0, total: null },
  ],
  actions: [
    action('review_subtask', 20, 'payment', 'Fondasi akun', 'Auth dan hak akses', {
      subjectId: uuid(30),
      personName: 'Bayu',
      since: '2026-12-18',
      workingDaysSince: 2,
    }),
    action('review_subtask', 21, 'payment', 'Top-up instan', 'Form top-up', {
      subjectId: uuid(33),
      personName: 'Sari',
      since: '2026-12-22',
      workingDaysSince: 0,
    }),
    action('retest_bug', 7, 'mobile', 'Notifikasi', 'Notifikasi terkirim dua kali', {
      subjectType: 'bug',
      severity: 'high',
      since: '2026-12-21',
      workingDaysSince: 1,
    }),
    action('test_subtask', 30, 'payment', 'Fondasi akun', 'Uji fondasi akun', {
      dueDate: '2026-12-24',
      punctuality: 'on_track',
      readiness: { ready: 3, total: 3 },
    }),
  ],
  waiting: [
    waiting('developer_ready', 31, 'payment', 'Refund otomatis', 'Uji refund', {
      dueDate: '2026-12-21',
      punctuality: 'waiting_on_others',
      readiness: { ready: 1, total: 3 },
    }),
    waiting('developer_fix', 24, 'payment', 'Refund otomatis', 'Saldo tidak berubah', {
      subjectType: 'bug',
      severity: 'critical',
      since: '2026-12-15',
      workingDaysSince: 5,
    }),
  ],
  testProgress: [
    testRow(30, 'payment', 'Fondasi akun', { untestedCriteria: 5 }),
    testRow(31, 'payment', 'Refund otomatis', {
      developerReady: { done: 1, total: 3 },
      testCases: { done: 4, total: 18 },
      failed: 2,
      untestedCriteria: 6,
      hold: { code: 'waiting_developer', count: 2 },
    }),
    testRow(32, 'mobile', 'Notifikasi', {
      testCases: { done: 10, total: 10 },
      hold: { code: 'bugs_unverified', count: 1 },
    }),
    testRow(33, 'payment', 'Top-up instan', {
      testCases: { done: 0, total: 8 },
      untestedCriteria: 4,
      hold: { code: 'brief_not_approved', count: 0 },
    }),
    testRow(34, 'payment', 'Pembayaran QRIS', {
      developerReady: { done: 4, total: 4 },
      testCases: { done: 15, total: 15 },
      hold: { code: 'signed_off', count: 0 },
      signedOffDate: '2026-12-21',
    }),
  ],
  completed: [
    completed('test_results', 14, 'Hasil uji'),
    completed('reviews', 3, 'Review'),
    completed('retests', 2, 'Retest'),
    completed('sign_offs', 1, 'Sign-off'),
  ],
  triageWaiting: 0,
});

export const qaReportFixture: MyWorkReport = { ...base, roleSections: [qaSection] };

const featureRow = (
  n: number,
  ws: Ws,
  title: string,
  over: Partial<ReportFeatureProgress>,
): ReportFeatureProgress => ({
  featureId: uuid(n),
  title,
  ...placed(ws),
  dueDate: '2026-12-28',
  punctuality: 'on_track',
  daysLate: null,
  developer: { done: 1, total: 3 },
  qa: { done: 0, total: 1 },
  holder: 'developer',
  attention: [],
  ...over,
});
const featureEntry = { subjectType: 'feature' as const };

const plannerSection = section('planner', 'po', {
  cards: [
    { key: 'needs_action', value: 4, total: null },
    { key: 'features_late', value: 1, total: null },
    { key: 'features_at_risk', value: 2, total: null },
    { key: 'ready_for_release', value: 2, total: null },
  ],
  actions: [
    action('decide_release', 40, 'payment', null, 'Pembayaran QRIS', {
      ...featureEntry,
      since: '2026-12-21',
      workingDaysSince: 1,
    }),
    action('answer_question', 41, 'payment', 'Fondasi akun', 'Auth dan hak akses', {
      personName: 'Bayu',
      since: '2026-12-17',
      workingDaysSince: 3,
      note: 'Apakah PO boleh mengundang anggota baru?',
    }),
    action('approve_brief', 42, 'payment', null, 'Top-up instan', featureEntry),
    action('complete_requirement', 43, 'mobile', null, 'Onboarding KYC', {
      ...featureEntry,
      detail: '2 Requirement belum aktif.',
    }),
  ],
  featureProgress: [
    featureRow(44, 'payment', 'Refund otomatis', {
      dueDate: '2026-12-21',
      punctuality: 'late',
      daysLate: 1,
      attention: [
        { code: 'open_blocker', count: 2 },
        { code: 'severe_bug', count: 1 },
        { code: 'subtask_late', count: 2 },
      ],
    }),
    featureRow(45, 'mobile', 'Riwayat v2', {
      punctuality: 'at_risk',
      developer: { done: 1, total: 4 },
      attention: [{ code: 'subtask_not_started', count: 1 }],
    }),
    featureRow(32, 'mobile', 'Notifikasi', {
      dueDate: '2026-12-24',
      punctuality: 'at_risk',
      developer: { done: 3, total: 3 },
      holder: 'qa',
      attention: [{ code: 'bug_waiting_retest', count: 1 }],
    }),
    featureRow(40, 'payment', 'Pembayaran QRIS', {
      dueDate: '2026-12-23',
      developer: { done: 4, total: 4 },
      qa: { done: 1, total: 1 },
      holder: 'planner',
      attention: [{ code: 'release_decision', count: 1 }],
    }),
    featureRow(43, 'mobile', 'Onboarding KYC', {
      dueDate: null,
      punctuality: 'unscheduled',
      developer: { done: 0, total: 0 },
      qa: { done: 0, total: 0 },
      holder: 'planner',
      attention: [{ code: 'requirement_incomplete', count: 1 }],
    }),
  ],
  readyForRelease: [
    {
      featureId: uuid(46),
      title: 'Struk digital',
      ...placed('payment'),
      approvedDate: '2026-12-18',
    },
    { featureId: uuid(47), title: 'Batas harian', ...placed('mobile'), approvedDate: '2026-12-21' },
  ],
  completed: [
    completed('features', 2, 'Feature'),
    completed('release_decisions', 2, 'Keputusan'),
    completed('answers', 5, 'Jawaban'),
  ],
});

export const plannerReportFixture: MyWorkReport = { ...base, roleSections: [plannerSection] };

/** A PO who also executes Subtasks. */
export const multiRoleReportFixture: MyWorkReport = {
  ...developerReportFixture,
  roleSections: [plannerSection, developerSection],
};

export const emptyReportFixture: MyWorkReport = {
  ...base,
  load: { ...base.load, days: [], holidayDates: [] },
  roleSections: [
    section('developer', 'dev', {
      cards: developerSection.cards.map((card) => ({
        ...card,
        value: 0,
        total: card.total === null ? null : 0,
      })),
      completed: [completed('subtasks', 0, ''), completed('bug_fixes', 0, '')],
    }),
  ],
};
