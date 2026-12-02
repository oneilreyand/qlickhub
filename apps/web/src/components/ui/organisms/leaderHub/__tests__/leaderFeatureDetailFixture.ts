import type { LeaderFeatureDetail } from '@qlick/contracts';

export const FEATURE = '22222222-2222-4222-a222-222222222222';
export const SUBTASK_BLOCKED = '11111111-1111-4111-a111-111111111111';
export const SUBTASK_LATE = '11111111-1111-4111-a111-111111111112';
export const BLOCKER = '55555555-5555-4555-a555-555555555555';
export const WS = '33333333-3333-4333-a333-333333333333';
export const PIC = '44444444-4444-4444-a444-444444444444';

export const featureDetail = (): LeaderFeatureDetail => ({
  generatedAt: '2026-12-02T00:00:00.000Z',
  feature: {
    id: FEATURE,
    title: 'Refund otomatis',
    workspaceId: WS,
    workspaceName: 'Payment',
    ownerName: 'Dina',
    ownerRole: 'po',
    targetDate: '2026-12-12',
    health: 'blocked',
    currentStage: 'dev',
    currentStageSince: '2026-11-24',
    stages: {
      plan: { state: 'done' },
      prd: { state: 'done' },
      task: { state: 'done' },
      dev: { state: 'held', days: 8 },
      review: { state: 'pending' },
      qa: { state: 'pending' },
      release: { state: 'pending' },
      prodVerify: { state: 'untracked' },
      monitor: { state: 'untracked' },
    },
  },
  reasons: [
    {
      code: 'open_blocker',
      message: 'Subtask "API refund" terhambat 4 hari: menunggu API bank.',
      taskId: SUBTASK_BLOCKED,
      blockerId: BLOCKER,
      bugId: null,
    },
    {
      code: 'subtask_late',
      message: 'Subtask "UI riwayat" lewat jatuh tempo 2 hari.',
      taskId: SUBTASK_LATE,
      blockerId: null,
      bugId: null,
    },
  ],
  subtasks: [
    {
      id: SUBTASK_BLOCKED,
      title: 'API refund',
      deliveryArea: 'backend',
      assigneeId: PIC,
      assigneeName: 'Rina',
      effort: 'l',
      startDate: '2026-11-24',
      dueDate: '2026-12-04',
      status: 'in_progress',
      note: 'blocked',
    },
    {
      id: SUBTASK_LATE,
      title: 'UI riwayat',
      deliveryArea: 'frontend',
      assigneeId: null,
      assigneeName: null,
      effort: null,
      startDate: null,
      dueDate: null,
      status: 'todo',
      note: 'unscheduled',
    },
  ],
  openBlockers: [
    {
      id: BLOCKER,
      taskId: SUBTASK_BLOCKED,
      taskTitle: 'API refund',
      featureId: FEATURE,
      workspaceId: WS,
      workspaceName: 'Payment',
      category: 'dependency',
      description: 'Menunggu API bank',
      ageDays: 4,
      picUserId: PIC,
      picName: 'Rina',
      lastPingedAt: null,
      nextPingAvailableAt: null,
    },
  ],
});
