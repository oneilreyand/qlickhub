import { describe, expect, it } from 'vitest';
import type { LeaderTeamReport } from '@qlick/contracts';
import {
  buildTeamReportCards,
  buildTeamReportOnTime,
  buildTeamReportSections,
  buildTeamReportText,
  EMPTY_SECTION_LINE,
  periodLabel,
  teamReportOnTimeLine,
} from '../teamReportText';

import { teamReport } from '../__fixtures__/teamReport';
describe('team report text (LEADER-PIPELINE-HUB P11, AC-11.1)', () => {
  it('builds the four sections from backend facts only', () => {
    const sections = buildTeamReportSections(teamReport);
    expect(sections.wentWell.split('\n')).toEqual([
      'Top-up dirilis 28 Okt, tidak ada bug production sejak rilis.',
      '2 hambatan selesai dalam periode ini (rata-rata 1,5 hari).',
    ]);
    expect(sections.blocked.split('\n')).toEqual([
      'Refund otomatis — di tahap Dev, Menunggu akses sandbox bank (PIC Dimas, 4 hari), dan 1 hambatan lain.',
      'Audit log — berisiko di tahap PRD: 3 pertanyaan klarifikasi belum dijawab PO.',
      // Audit log is already listed above, Notifikasi only waits one working day.
      'Limit transaksi — 1 Subtask menunggu review QA 2 hari kerja.',
      'Hanya 78% Subtask selesai tepat waktu (4 terlambat dari 18).',
    ]);
    expect(sections.capacity.split('\n')).toEqual([
      'Di atas batas aman: QA 104% (batas 60%), Backend 96% (batas 80%). QA melebihi kapasitas.',
      'Arif (Mobile) cuti sepanjang minggu 2 Nov – 8 Nov.',
    ]);
    expect(sections.decisions.split('\n')).toEqual([
      'API refund (Refund otomatis) terhambat 4 hari — eskalasi, ganti PIC, atau geser tenggat?',
      'Bug kritis di production: QRIS gagal callback (Pembayaran QRIS, 2 hari) — prioritaskan perbaikan?',
      'QA melebihi kapasitas minggu depan (104%) — pindahkan pekerjaan atau tunda?',
    ]);
  });

  it('judges next week with the same safe limits as Beban kerja (TEAM-REPORT-SAFE-LIMIT)', () => {
    const capacity = (backend: number, qa: number) =>
      buildTeamReportSections({
        ...teamReport,
        nextWeek: {
          ...teamReport.nextWeek,
          areas: [
            { key: 'backend', label: 'Backend', percent: backend, memberCount: 1 },
            { key: 'qa', label: 'QA', percent: qa, memberCount: 1 },
          ],
          onLeave: [],
        },
      }).capacity;

    // 75% is fine for a Developer and above the limit for QA.
    expect(capacity(75, 75)).toBe('Di atas batas aman: QA 75% (batas 60%).');
    // On the limit is still safe, as in `loadStatus`.
    expect(capacity(80, 60)).toBe(
      'Semua area dalam batas aman: Backend 80% (batas 80%), QA 60% (batas 60%).',
    );
    expect(capacity(81, 101)).toBe(
      'Di atas batas aman: QA 101% (batas 60%), Backend 81% (batas 80%). QA melebihi kapasitas.',
    );
  });

  it('says so when a section has no data', () => {
    const empty: LeaderTeamReport = {
      ...teamReport,
      released: [],
      subtasksDone: {
        count: 0,
        onTime: 0,
        late: 0,
        withoutDueDate: 0,
        onTimePercent: null,
        developer: { onTime: 0, late: 0, percent: null },
        qa: { onTime: 0, late: 0, percent: null },
        lateAfterDeveloper: 0,
        submittedDateUnknown: 0,
      },
      waitingReview: { count: 0, oldestWorkingDays: null, features: [] },
      blockedFeatures: [],
      blockersResolved: { count: 0, averageDays: null },
      atRiskFeatures: [],
      openCriticalHighBugs: [],
      nextWeek: { ...teamReport.nextWeek, areas: [], onLeave: [] },
    };
    const sections = buildTeamReportSections(empty);
    expect(Object.values(sections)).toEqual(Array(4).fill(EMPTY_SECTION_LINE));
    expect(buildTeamReportCards(empty).map((card) => card.hint)).toEqual([
      'Belum ada rilis',
      'Tidak ada yang menunggu',
      'Tidak ada hambatan',
      'Tidak ada',
    ]);
    expect(buildTeamReportOnTime(empty).total).toBeNull();
    expect(teamReportOnTimeLine(empty)).toBe('Subtask selesai tepat waktu: belum ada yang dinilai');
  });

  it('cards follow desain 09', () => {
    expect(
      buildTeamReportCards(teamReport).map((card) => [card.label, card.value, card.hint]),
    ).toEqual([
      ['Feature dirilis', 1, 'Top-up'],
      ['Menunggu review QA', 3, 'Paling lama 2 hari kerja'],
      ['Hambatan aktif', 2, '1 lebih dari 3 hari'],
      ['Bug kritis/tinggi terbuka', 1, 'Pembayaran QRIS'],
    ]);
  });

  it('ROLE-REPORTS AC-5.1: on time per group, without calling a review wait late', () => {
    expect(buildTeamReportOnTime(teamReport)).toEqual({
      total: '14 dari 18',
      groups: [
        {
          label: 'Developer',
          percent: 92,
          detail: '11 dari 12',
          note: 'Dari kirim terakhir ke QA',
        },
        {
          label: 'QA',
          percent: 50,
          detail: '3 dari 6',
          note: '2 telat karena Developer siap setelah tenggat',
        },
      ],
      notes: [
        'Waktu tunggu review tidak dihitung sebagai telat Developer. Periode lalu dihitung dengan cara yang sama.',
        '1 Subtask Developer dinilai dari tanggal selesai, karena tanggal kirimnya tidak tercatat.',
      ],
    });
  });

  it('copies the edited text with period, cards and footer', () => {
    const sections = { ...buildTeamReportSections(teamReport), decisions: 'Geser tenggat Refund?' };
    const text = buildTeamReportText(teamReport, sections);
    expect(text.split('\n').slice(0, 2)).toEqual([
      'Laporan tim mingguan — 26 Okt – 1 Nov 2026',
      'Workspace: Payment',
    ]);
    expect(text).toContain('Hambatan aktif: 2 (1 lebih dari 3 hari)');
    expect(text).toContain(
      'Subtask selesai tepat waktu: 14 dari 18 (Developer 11 dari 12, QA 3 dari 6)',
    );
    expect(text).toContain('Perlu keputusan\n- Geser tenggat Refund?');
    expect(text).toMatch(
      /Dibuat otomatis dari data qlickHub, 3 Nov 2026.*Bisa diedit sebelum dikirim\.$/,
    );
    expect(
      periodLabel({ ...teamReport.period, type: 'monthly', from: '2026-11-01', to: '2026-11-30' }),
    ).toBe('November 2026');
  });
});
