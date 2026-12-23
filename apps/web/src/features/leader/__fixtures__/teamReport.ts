import type { LeaderTeamReport } from '@qlick/contracts';

/** LEADER-PIPELINE-HUB P11 test data, shaped like desain 09. */
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const teamReport: LeaderTeamReport = {
  generatedAt: '2026-11-03T01:00:00.000Z',
  timeZone: 'Asia/Jakarta',
  period: {
    type: 'weekly',
    from: '2026-10-26',
    to: '2026-11-01',
    isCurrent: false,
    previousDate: '2026-10-25',
    nextDate: '2026-11-02',
  },
  workspaces: [{ id: id(1), name: 'Payment' }],
  released: [
    {
      featureId: id(2),
      title: 'Top-up',
      workspaceName: 'Payment',
      releasedAt: '2026-10-28T03:00:00.000Z',
      productionBugsSinceRelease: 0,
    },
  ],
  subtasksDone: {
    count: 18,
    onTime: 14,
    late: 4,
    withoutDueDate: 0,
    onTimePercent: 78,
    developer: { onTime: 11, late: 1, percent: 92 },
    qa: { onTime: 3, late: 3, percent: 50 },
    lateAfterDeveloper: 2,
    submittedDateUnknown: 1,
  },
  waitingReview: {
    count: 3,
    oldestWorkingDays: 2,
    features: [
      {
        featureId: id(9),
        title: 'Limit transaksi',
        workspaceName: 'Payment',
        count: 1,
        oldestWorkingDays: 2,
      },
      {
        featureId: id(6),
        title: 'Audit log',
        workspaceName: 'Payment',
        count: 1,
        oldestWorkingDays: 2,
      },
      {
        featureId: id(10),
        title: 'Notifikasi',
        workspaceName: 'Payment',
        count: 1,
        oldestWorkingDays: 1,
      },
    ],
  },
  blockedFeatures: [
    {
      featureId: id(3),
      title: 'Refund otomatis',
      workspaceName: 'Payment',
      currentStage: 'dev',
      blockers: [
        {
          id: id(4),
          taskTitle: 'API refund',
          category: 'external',
          description: 'Menunggu akses sandbox bank.',
          picName: 'Dimas',
          ageDays: 4,
          overThreeDays: true,
        },
        {
          id: id(5),
          taskTitle: 'Form refund',
          category: 'dependency',
          description: 'Menunggu API',
          picName: 'Sari',
          ageDays: 1,
          overThreeDays: false,
        },
      ],
    },
  ],
  blockersResolved: { count: 2, averageDays: 1.5 },
  atRiskFeatures: [
    {
      featureId: id(6),
      title: 'Audit log',
      workspaceName: 'Payment',
      health: 'at_risk',
      currentStage: 'prd',
      reason: '3 pertanyaan klarifikasi belum dijawab PO.',
    },
  ],
  openCriticalHighBugs: [
    {
      id: id(7),
      title: 'QRIS gagal callback',
      severity: 'critical',
      environment: 'production',
      featureId: id(8),
      featureTitle: 'Pembayaran QRIS',
      ageDays: 2,
    },
  ],
  nextWeek: {
    from: '2026-11-02',
    to: '2026-11-08',
    areas: [
      { key: 'backend', label: 'Backend', percent: 96, memberCount: 3 },
      { key: 'qa', label: 'QA', percent: 104, memberCount: 2 },
      { key: 'frontend', label: 'Frontend', percent: 60, memberCount: 2 },
    ],
    onLeave: [{ name: 'Arif', area: 'mobile' }],
  },
};
