import {
  type BugEnvironment,
  LEADER_LOAD_SAFE_LIMIT,
  LEADER_PIPELINE_STAGE_LABELS,
  LEADER_TEAM_AREA_LABEL,
  leaderLoadRole,
  type LeaderTeamReport,
} from '@qlick/contracts';

/**
 * LEADER-PIPELINE-HUB P11 (AC-11.1): turns the backend facts of the team report into the four
 * editable sections of desain 09. Only wording happens here: every number comes from the API.
 */
export interface TeamReportSections {
  wentWell: string;
  blocked: string;
  capacity: string;
  decisions: string;
}

export const TEAM_REPORT_SECTION_TITLES: Record<keyof TeamReportSections, string> = {
  wentWell: 'Yang berjalan baik',
  blocked: 'Yang terhambat',
  capacity: 'Kapasitas minggu depan',
  decisions: 'Perlu keputusan',
};

export const EMPTY_SECTION_LINE = 'Tidak ada catatan dari data periode ini.';
const ON_TIME_GOOD_PERCENT = 80;
const MAX_BUG_LINES = 5;
/** Waiting this many working days for review is worth a line of its own. */
const REVIEW_WAIT_DAYS = 2;

const shortDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });
const shortDay = (day: string) => shortDate.format(new Date(`${day}T00:00:00`));
const shortInstant = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone }).format(
    new Date(iso),
  );
const withYear = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const monthYear = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' });
const stripDot = (text: string) => text.trim().replace(/\.+$/, '');

/** "27 Okt – 2 Nov 2026" for a week, "November 2026" for a month. */
export function periodLabel(period: LeaderTeamReport['period']): string {
  if (period.type === 'monthly') return monthYear.format(new Date(`${period.from}T00:00:00`));
  return `${shortDay(period.from)} – ${withYear.format(new Date(`${period.to}T00:00:00`))}`;
}

function weekRangeLabel(from: string, to: string): string {
  return `${shortDay(from)} – ${shortDay(to)}`;
}

const severityLabel = { critical: 'kritis', high: 'tinggi', medium: 'sedang', low: 'rendah' };
const environmentLabel: Record<BugEnvironment, string> = {
  development: 'development',
  staging: 'staging',
  production: 'production',
};

export function buildTeamReportSections(report: LeaderTeamReport): TeamReportSections {
  const { subtasksDone } = report;
  const wentWell: string[] = [];
  const blocked: string[] = [];
  const capacity: string[] = [];
  const decisions: string[] = [];

  for (const release of report.released) {
    const day = shortInstant(release.releasedAt, report.timeZone);
    wentWell.push(
      release.productionBugsSinceRelease === 0
        ? `${release.title} dirilis ${day}, tidak ada bug production sejak rilis.`
        : `${release.title} dirilis ${day}, ${release.productionBugsSinceRelease} bug production sejak rilis.`,
    );
  }
  const measured = subtasksDone.onTime + subtasksDone.late;
  if (subtasksDone.onTimePercent !== null && subtasksDone.onTimePercent >= ON_TIME_GOOD_PERCENT) {
    wentWell.push(
      `${subtasksDone.count} Subtask selesai, ${subtasksDone.onTimePercent}% tepat waktu.`,
    );
  }
  if (report.blockersResolved.count > 0) {
    const average =
      report.blockersResolved.averageDays === null
        ? ''
        : ` (rata-rata ${report.blockersResolved.averageDays.toLocaleString('id-ID')} hari)`;
    wentWell.push(`${report.blockersResolved.count} hambatan selesai dalam periode ini${average}.`);
  }

  for (const feature of report.blockedFeatures) {
    const [first, ...rest] = feature.blockers;
    if (!first) continue;
    const stage = feature.currentStage
      ? `di tahap ${LEADER_PIPELINE_STAGE_LABELS[feature.currentStage]}, `
      : '';
    const more = rest.length ? `, dan ${rest.length} hambatan lain` : '';
    blocked.push(
      `${feature.title} — ${stage}${stripDot(first.description)} (PIC ${first.picName}, ${first.ageDays} hari)${more}.`,
    );
  }
  for (const feature of report.atRiskFeatures) {
    const state = feature.health === 'blocked' ? 'terhambat' : 'berisiko';
    const reason = feature.reason ? `: ${stripDot(feature.reason)}` : '';
    blocked.push(
      `${feature.title} — ${state} di tahap ${LEADER_PIPELINE_STAGE_LABELS[feature.currentStage]}${reason}.`,
    );
  }
  const alreadyListed = new Set(
    [...report.blockedFeatures, ...report.atRiskFeatures].map((feature) => feature.featureId),
  );
  for (const feature of report.waitingReview.features) {
    if (alreadyListed.has(feature.featureId)) continue;
    if ((feature.oldestWorkingDays ?? 0) < REVIEW_WAIT_DAYS) continue;
    blocked.push(
      `${feature.title} — ${feature.count} Subtask menunggu review QA ${feature.oldestWorkingDays} hari kerja.`,
    );
  }
  if (subtasksDone.onTimePercent !== null && subtasksDone.onTimePercent < ON_TIME_GOOD_PERCENT) {
    blocked.push(
      `Hanya ${subtasksDone.onTimePercent}% Subtask selesai tepat waktu (${subtasksDone.late} terlambat dari ${measured}).`,
    );
  }

  const { areas, onLeave } = report.nextWeek;
  // Same limits as "Beban kerja" (ADR-056), so the report and that tab cannot disagree.
  const safeLimit = (area: (typeof areas)[number]) =>
    LEADER_LOAD_SAFE_LIMIT[leaderLoadRole(area.key)];
  const listAreas = (items: typeof areas) =>
    items.map((area) => `${area.label} ${area.percent}% (batas ${safeLimit(area)}%)`).join(', ');
  const high = areas
    .filter((area) => area.percent > safeLimit(area))
    .sort((a, b) => b.percent - a.percent);
  const over = high.filter((area) => area.percent > 100);
  if (high.length) {
    const overText = over.length
      ? ` ${over.map((area) => area.label).join(', ')} melebihi kapasitas.`
      : '';
    capacity.push(`Di atas batas aman: ${listAreas(high)}.${overText}`);
  } else if (areas.length) {
    capacity.push(`Semua area dalam batas aman: ${listAreas(areas)}.`);
  }
  const range = weekRangeLabel(report.nextWeek.from, report.nextWeek.to);
  for (const person of onLeave) {
    capacity.push(
      `${person.name} (${LEADER_TEAM_AREA_LABEL[person.area]}) cuti sepanjang minggu ${range}.`,
    );
  }

  for (const feature of report.blockedFeatures) {
    for (const blocker of feature.blockers.filter((item) => item.overThreeDays)) {
      decisions.push(
        `${blocker.taskTitle} (${feature.title}) terhambat ${blocker.ageDays} hari — eskalasi, ganti PIC, atau geser tenggat?`,
      );
    }
  }
  const bugs = report.openCriticalHighBugs;
  for (const bug of bugs.slice(0, MAX_BUG_LINES)) {
    decisions.push(
      `Bug ${severityLabel[bug.severity]} di ${environmentLabel[bug.environment]}: ${bug.title} (${bug.featureTitle}, ${bug.ageDays} hari) — prioritaskan perbaikan?`,
    );
  }
  if (bugs.length > MAX_BUG_LINES) {
    decisions.push(`Dan ${bugs.length - MAX_BUG_LINES} bug kritis/tinggi terbuka lainnya.`);
  }
  for (const area of over) {
    decisions.push(
      `${area.label} melebihi kapasitas minggu depan (${area.percent}%) — pindahkan pekerjaan atau tunda?`,
    );
  }

  const join = (lines: string[]) => (lines.length ? lines : [EMPTY_SECTION_LINE]).join('\n');
  return {
    wentWell: join(wentWell),
    blocked: join(blocked),
    capacity: join(capacity),
    decisions: join(decisions),
  };
}

export interface TeamReportCard {
  label: string;
  value: number;
  hint: string;
  tone: 'default' | 'success' | 'danger' | 'warning';
}

export function buildTeamReportCards(report: LeaderTeamReport): TeamReportCard[] {
  const blockers = report.blockedFeatures.flatMap((feature) => feature.blockers);
  const overThree = blockers.filter((blocker) => blocker.overThreeDays).length;
  const bugFeatures = [...new Set(report.openCriticalHighBugs.map((bug) => bug.featureTitle))];
  const { waitingReview } = report;
  return [
    {
      label: 'Feature dirilis',
      value: report.released.length,
      hint: report.released.length
        ? report.released.map((release) => release.title).join(', ')
        : 'Belum ada rilis',
      tone: report.released.length ? 'success' : 'default',
    },
    {
      label: 'Menunggu review QA',
      value: waitingReview.count,
      hint: !waitingReview.count
        ? 'Tidak ada yang menunggu'
        : waitingReview.oldestWorkingDays === null
          ? 'Tanggal kirim tidak tercatat'
          : waitingReview.oldestWorkingDays === 0
            ? 'Semua dikirim di hari kerja terakhir'
            : `Paling lama ${waitingReview.oldestWorkingDays} hari kerja`,
      tone: waitingReview.count ? 'warning' : 'default',
    },
    {
      label: 'Hambatan aktif',
      value: blockers.length,
      hint: blockers.length
        ? overThree
          ? `${overThree} lebih dari 3 hari`
          : 'Semua di bawah 3 hari'
        : 'Tidak ada hambatan',
      tone: blockers.length ? 'danger' : 'default',
    },
    {
      label: 'Bug kritis/tinggi terbuka',
      value: report.openCriticalHighBugs.length,
      hint: bugFeatures.length ? bugFeatures.join(', ') : 'Tidak ada',
      tone: report.openCriticalHighBugs.length ? 'warning' : 'default',
    },
  ];
}

export interface TeamReportOnTime {
  /** "15 dari 18", or null when nothing had a due date. */
  total: string | null;
  groups: { label: string; percent: number | null; detail: string; note: string }[];
  /** What the figures leave out or judge differently. */
  notes: string[];
}

/** ROLE-REPORTS P2b (AC-5.1): on time per group, Developer work judged by its hand-off to QA. */
export function buildTeamReportOnTime(report: LeaderTeamReport): TeamReportOnTime {
  const { subtasksDone: done } = report;
  const measured = done.onTime + done.late;
  const group = (
    label: string,
    { onTime, late, percent }: LeaderTeamReport['subtasksDone']['qa'],
    note: string,
  ) => ({
    label,
    percent,
    detail: onTime + late ? `${onTime} dari ${onTime + late}` : 'Belum ada yang dinilai',
    note,
  });
  return {
    total: measured ? `${done.onTime} dari ${measured}` : null,
    groups: [
      group('Developer', done.developer, 'Dari kirim terakhir ke QA'),
      group(
        'QA',
        done.qa,
        done.lateAfterDeveloper
          ? `${done.lateAfterDeveloper} telat karena Developer siap setelah tenggat`
          : 'Dari tanggal selesai',
      ),
    ],
    notes: [
      'Waktu tunggu review tidak dihitung sebagai telat Developer. Periode lalu dihitung dengan cara yang sama.',
      ...(done.submittedDateUnknown
        ? [
            `${done.submittedDateUnknown} Subtask Developer dinilai dari tanggal selesai, karena tanggal kirimnya tidak tercatat.`,
          ]
        : []),
      ...(done.withoutDueDate
        ? [`${done.withoutDueDate} Subtask selesai tanpa tenggat, jadi tidak dinilai.`]
        : []),
    ],
  };
}

/** One line for "Salin teks" and the printed report. */
export function teamReportOnTimeLine(report: LeaderTeamReport): string {
  const { total, groups } = buildTeamReportOnTime(report);
  if (!total) return 'Subtask selesai tepat waktu: belum ada yang dinilai';
  const parts = groups
    .filter((group) => group.percent !== null)
    .map((group) => `${group.label} ${group.detail}`);
  return `Subtask selesai tepat waktu: ${total} (${parts.join(', ')})`;
}

const footerTime = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(new Date(iso));

export function teamReportFooter(report: LeaderTeamReport): string {
  return `Dibuat otomatis dari data qlickHub, ${footerTime(report.generatedAt, report.timeZone)}. Bisa diedit sebelum dikirim.`;
}

/** Plain text for "Salin teks": header, cards, the (edited) sections, footer. */
export function buildTeamReportText(
  report: LeaderTeamReport,
  sections: TeamReportSections,
): string {
  const kind = report.period.type === 'weekly' ? 'mingguan' : 'bulanan';
  const lines = [
    `Laporan tim ${kind} — ${periodLabel(report.period)}`,
    `Workspace: ${report.workspaces.map((workspace) => workspace.name).join(', ') || '—'}`,
    '',
    ...buildTeamReportCards(report).map((card) => `${card.label}: ${card.value} (${card.hint})`),
    teamReportOnTimeLine(report),
  ];
  for (const key of Object.keys(TEAM_REPORT_SECTION_TITLES) as (keyof TeamReportSections)[]) {
    const body = sections[key]
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => (line.startsWith('- ') ? line : `- ${line}`));
    lines.push('', TEAM_REPORT_SECTION_TITLES[key], ...body);
  }
  lines.push('', teamReportFooter(report));
  return lines.join('\n');
}
