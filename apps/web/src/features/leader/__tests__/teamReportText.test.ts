import { describe, expect, it } from 'vitest';
import type { LeaderTeamReport } from '@qlick/contracts';
import {
  buildTeamReportCards,
  buildTeamReportSections,
  buildTeamReportText,
  EMPTY_SECTION_LINE,
  periodLabel,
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
      'Hanya 78% Subtask selesai tepat waktu (4 terlambat dari 18).',
    ]);
    expect(sections.capacity.split('\n')).toEqual([
      'Tim QA di 104%, Backend di 96% — QA melebihi kapasitas.',
      'Arif (Mobile) cuti sepanjang minggu 2 Nov – 8 Nov.',
    ]);
    expect(sections.decisions.split('\n')).toEqual([
      'API refund (Refund otomatis) terhambat 4 hari — eskalasi, ganti PIC, atau geser tenggat?',
      'Bug kritis di production: QRIS gagal callback (Pembayaran QRIS, 2 hari) — prioritaskan perbaikan?',
      'QA melebihi kapasitas minggu depan (104%) — pindahkan pekerjaan atau tunda?',
    ]);
  });

  it('says so when a section has no data', () => {
    const empty: LeaderTeamReport = {
      ...teamReport,
      released: [],
      subtasksDone: { count: 0, onTime: 0, late: 0, withoutDueDate: 0, onTimePercent: null },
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
      'Belum ada Subtask selesai',
      'Tidak ada hambatan',
      'Tidak ada',
    ]);
  });

  it('cards follow desain 09', () => {
    expect(
      buildTeamReportCards(teamReport).map((card) => [card.label, card.value, card.hint]),
    ).toEqual([
      ['Feature dirilis', 1, 'Top-up'],
      ['Subtask selesai', 18, '78% tepat waktu'],
      ['Hambatan aktif', 2, '1 lebih dari 3 hari'],
      ['Bug kritis/tinggi terbuka', 1, 'Pembayaran QRIS'],
    ]);
  });

  it('copies the edited text with period, cards and footer', () => {
    const sections = { ...buildTeamReportSections(teamReport), decisions: 'Geser tenggat Refund?' };
    const text = buildTeamReportText(teamReport, sections);
    expect(text.split('\n').slice(0, 2)).toEqual([
      'Laporan tim mingguan — 26 Okt – 1 Nov 2026',
      'Workspace: Payment',
    ]);
    expect(text).toContain('Hambatan aktif: 2 (1 lebih dari 3 hari)');
    expect(text).toContain('Perlu keputusan\n- Geser tenggat Refund?');
    expect(text).toMatch(
      /Dibuat otomatis dari data qlickHub, 3 Nov 2026.*Bisa diedit sebelum dikirim\.$/,
    );
    expect(
      periodLabel({ ...teamReport.period, type: 'monthly', from: '2026-11-01', to: '2026-11-30' }),
    ).toBe('November 2026');
  });
});
