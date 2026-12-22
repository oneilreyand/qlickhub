import { describe, expect, it } from 'vitest';
import { MyWorkReportSchema, type MyWorkReport } from '@qlick/contracts';
import { mapMyWorkReport, punctualityLabel } from '../mapMyWorkReport';
import { formatDayRange, joinNames, relativeDay } from '../reportFormat';
import {
  developerReportFixture,
  emptyReportFixture,
  FIXTURE_WS,
  multiRoleReportFixture,
  plannerReportFixture,
  qaReportFixture,
} from '../__fixtures__/workReport.fixture';

const only = (report: MyWorkReport) => mapMyWorkReport(report).sections[0];
const words = (rows: ReturnType<typeof only>['actions']) =>
  rows.map((row) => [row.title, row.pill.label, row.text, row.actionLabel]);

describe('ROLE-REPORTS mapper', () => {
  it('uses fixtures that follow the API contract', () => {
    for (const report of [
      developerReportFixture,
      qaReportFixture,
      plannerReportFixture,
      multiRoleReportFixture,
      emptyReportFixture,
    ]) {
      expect(() => MyWorkReportSchema.parse(report)).not.toThrow();
    }
  });

  it('names the reader’s role per Workspace', () => {
    expect(mapMyWorkReport(developerReportFixture).roleSummary).toBe(
      'Developer di Payment dan Mobile App',
    );
    const [developer] = developerReportFixture.roleSections;
    const mixed = {
      ...developerReportFixture,
      roleSections: [
        { ...developer, workspaces: [{ ...FIXTURE_WS.payment, role: 'dev' as const }] },
        { ...developer, workspaces: [{ ...FIXTURE_WS.mobile, role: 'qa' as const }] },
      ],
    };
    expect(mapMyWorkReport(mixed).roleSummary).toBe('Developer di Payment · QA di Mobile App');
  });

  it('Developer: what to do first, and which side of the due date the hand-off was', () => {
    const view = only(developerReportFixture);
    expect(words(view.actions)).toEqual([
      ['API refund', 'Telat 1 hari', 'QA minta perbaikan 21 Des', 'Perbaiki'],
      ['Layar riwayat transaksi', 'Berisiko', 'Belum dimulai, tenggat besok', 'Mulai'],
      ['Nominal refund tidak tampil', 'Bug · Major', 'Dilaporkan kemarin', 'Buka bug'],
    ]);
    expect(view.actions[0].quote?.label).toBe('Catatan QA');
    expect(words(view.side.entries)).toEqual([
      ['Sinkron status refund', 'Terhambat 4 hari kerja', 'Akses sandbox bank, PIC Dimas', null],
      ['Auth dan hak akses', 'Menunggu review QA', '2 hari kerja', null],
      ['Auth dan hak akses', 'Menunggu jawaban', 'sejak 17 Des', null],
      ['Notifikasi terkirim dua kali', 'Menunggu retest QA', '1 hari kerja', null],
    ]);
    expect(view.side.entries[1].outcome).toEqual({
      text: 'Dikirim 18 Des, sebelum tenggat 20 Des',
      tone: 'good',
    });
    expect(view.side.entries[3].context).toBe('Bug · Notifikasi · Mobile App');
  });

  it('Developer: a late or unrecorded hand-off, and late blocked work, are said plainly', () => {
    const [developer] = developerReportFixture.roleSections;
    const [blocker, review] = developer.waiting;
    const outcome = (over: Partial<typeof review>) =>
      only({
        ...developerReportFixture,
        roleSections: [{ ...developer, waiting: [{ ...review, ...over }] }],
      }).side.entries[0].outcome;
    expect(outcome({ since: '2026-12-21', daysLate: 1 })).toEqual({
      text: 'Dikirim 21 Des, lewat 1 hari dari tenggat 20 Des',
      tone: 'late',
    });
    expect(
      outcome({ ...blocker, dueDate: '2026-12-18', punctuality: 'late', daysLate: 4 }),
    ).toEqual({ text: 'Telat 4 hari dari tenggat 18 Des', tone: 'late' });
    expect(outcome({ since: null })?.text).toBe('Tanggal kirim ke QA tidak tercatat');
  });

  it('QA: a review opens the reader’s own QA Subtask; waiting for Developer is not late', () => {
    const view = only(qaReportFixture);
    expect(words(view.actions)).toEqual([
      ['Review: Auth dan hak akses', 'Menunggu 2 hari kerja', 'Dikirim Bayu 18 Des', 'Review'],
      ['Review: Form top-up', 'Dikirim hari ini', 'Dari Sari', 'Review'],
      ['Retest: Notifikasi terkirim dua kali', 'Bug · Major', 'Perbaikan dikirim 21 Des', 'Retest'],
      ['Uji: Fondasi akun', 'Siap diuji', 'Tenggat 24 Des', 'Mulai uji'],
    ]);
    const own = qaReportFixture.roleSections[0].testProgress[0].qaSubtaskId;
    expect(view.actions[0].target.path).toBe(`/work/subtasks/${own}`);
    expect(view.side.entries[0]).toMatchObject({
      title: 'Uji: Refund otomatis',
      text: '1 dari 3 Subtask siap',
      outcome: { text: 'Tenggat 21 Des lewat, tetapi tidak dihitung telat', tone: 'neutral' },
    });
    expect(view.testProgress?.map((row) => row.hold.label)).toEqual([
      'Siklus uji belum dimulai',
      'Menunggu 2 Subtask Dev',
      '1 bug belum diverifikasi',
      'Brief belum disetujui PO',
      'Sign-off 21 Des',
    ]);
    expect(view.actionsNote).toMatch(/Tidak ada temuan yang menunggu triase/);
  });

  it('Planner: decisions open the right stage; Rilis opens per Workspace', () => {
    const view = only(plannerReportFixture);
    expect(view.actions.map((row) => row.target.path.replace(/[0-9a-f-]{36}/, ':id'))).toEqual([
      '/work/features/:id?fokus=rilis',
      '/work/subtasks/:id',
      '/work/features/:id?tahap=prd',
      '/work/features/:id?tahap=prd',
    ]);
    expect(view.actions[0].text).toBe('QA sign-off 21 Des');
    expect(view.side.title).toBe('Siap masuk rilis');
    expect(view.side.links).toEqual([
      {
        label: 'Buka Rilis Payment',
        target: { path: '/releases', workspaceId: FIXTURE_WS.payment.id },
      },
      {
        label: 'Buka Rilis Mobile App',
        target: { path: '/releases', workspaceId: FIXTURE_WS.mobile.id },
      },
    ]);
    expect(
      view.featureProgress?.map((row) => [row.title, row.duePill?.label, row.attention]),
    ).toEqual([
      ['Refund otomatis', 'Telat 1 hari', '2 hambatan, 1 bug Critical/Major'],
      ['Riwayat v2', 'Berisiko', '1 Subtask belum dimulai'],
      ['Notifikasi', 'Berisiko', '1 bug menunggu retest'],
      ['Pembayaran QRIS', undefined, 'Menunggu keputusan rilis'],
      ['Onboarding KYC', 'Tanpa tenggat', 'Requirement belum lengkap'],
    ]);
  });

  it('daily load: overload in the fold label, holidays and time off without a percentage', () => {
    const load = mapMyWorkReport(developerReportFixture).dailyLoad;
    expect([load.isOverloaded, load.summary.label]).toEqual([true, 'Rab 23 Des 120%']);
    expect(load.days.find((row) => row.date === '2026-12-25')?.offLabel).toBe('Libur');
    const away = mapMyWorkReport({
      ...qaReportFixture,
      load: { ...qaReportFixture.load, timeOffDates: ['2026-12-28'] },
    }).dailyLoad;
    expect(away.summary.label).toBe('Puncak 80%');
    expect(away.days.at(-1)).toMatchObject({ weekdayLabel: 'Sen', offLabel: 'Cuti' });
  });

  it('labels punctuality with the hand-off date', () => {
    expect(developerReportFixture.items.map(punctualityLabel)).toEqual([
      'Telat 1 hari',
      'Berisiko',
      'Menunggu QA, dikirim 18 Des',
      'Tepat waktu, dikirim 21 Des',
      'Selesai telat 3 hari',
    ]);
  });

  it('writes dates and names the way people read them', () => {
    expect(formatDayRange('2026-12-16', '2026-12-21')).toBe('16 – 21 Des');
    expect(formatDayRange('2026-12-28', '2027-01-03')).toBe('28 Des – 3 Jan');
    expect(formatDayRange('2026-12-21', '2026-12-21')).toBe('21 Des');
    expect(relativeDay('2026-12-22', '2026-12-22')).toBe('hari ini');
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B, dan C');
  });
});
