import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, FileDown, RefreshCw } from 'lucide-react';
import type { LeaderTeamReport, LeaderTeamReportPeriod } from '@qlick/contracts';
import { leaderService } from '../../../../lib/api/leaderService';
import { Alert } from '../../atoms/Alert';
import { Button } from '../../atoms/Button';
import { Skeleton } from '../../atoms/Skeleton';
import { AccessRestricted } from '../AccessRestricted';
import { LeaderTeamReportView, type TeamReportSectionKey } from './LeaderTeamReportView';
import { sectionLines } from './labels';
import {
  buildTeamReportCards,
  buildTeamReportOnTime,
  buildTeamReportSections,
  buildTeamReportText,
  periodLabel,
  teamReportFooter,
  teamReportOnTimeLine,
  TEAM_REPORT_SECTION_TITLES,
  type TeamReportSections,
} from '../../../../features/leader/teamReportText';

/**
 * LEADER-PIPELINE-HUB P11 (AC-11.1, AC-11.2, desain 09): weekly/monthly team report with period
 * navigation, editable sections, "Salin teks" and "Unduh PDF" (browser print). Scheduled sending
 * is out of scope (K2), so there is no "Jadwalkan kirim" button.
 */
type State =
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'error'; message: string }
  | { status: 'ready'; report: LeaderTeamReport };

interface LeaderTeamReportTabProps {
  workspaceIds?: string[];
}

const PERIODS: { value: LeaderTeamReportPeriod; label: string }[] = [
  { value: 'weekly', label: 'Mingguan' },
  { value: 'monthly', label: 'Bulanan' },
];
const SECTION_KEYS = Object.keys(TEAM_REPORT_SECTION_TITLES) as TeamReportSectionKey[];
const PRINT_FLAG = 'team-report';

export const LeaderTeamReportTab: React.FC<LeaderTeamReportTabProps> = ({ workspaceIds }) => {
  const [period, setPeriod] = useState<LeaderTeamReportPeriod>('weekly');
  const [date, setDate] = useState<string | undefined>(undefined);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [sections, setSections] = useState<TeamReportSections | null>(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const key = workspaceIds?.join(',') ?? '';

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const report = await leaderService.getTeamReport(
        key ? key.split(',') : undefined,
        period,
        date,
      );
      setState({ status: 'ready', report });
      setSections(buildTeamReportSections(report));
      setEditing(false);
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      setState(
        status === 403
          ? { status: 'denied' }
          : {
              status: 'error',
              message: error instanceof Error ? error.message : 'Laporan tim gagal dimuat.',
            },
      );
    }
  }, [key, period, date]);

  useEffect(() => {
    void load();
  }, [load]);

  const report = state.status === 'ready' ? state.report : null;
  const generated = useMemo(() => (report ? buildTeamReportSections(report) : null), [report]);
  const edited =
    !!generated && !!sections && SECTION_KEYS.some((k) => generated[k] !== sections[k]);

  const choosePeriod = (value: LeaderTeamReportPeriod) => {
    setPeriod(value);
    setDate(undefined);
  };

  const copyText = async () => {
    if (!report || !sections) return;
    try {
      await navigator.clipboard.writeText(buildTeamReportText(report, sections));
      setCopied('done');
    } catch {
      setCopied('failed');
    }
    window.setTimeout(() => setCopied('idle'), 2500);
  };

  const printPdf = () => {
    document.body.dataset.printing = PRINT_FLAG;
    const clear = () => {
      delete document.body.dataset.printing;
      window.removeEventListener('afterprint', clear);
    };
    window.addEventListener('afterprint', clear);
    window.print();
  };

  const navButton =
    'inline-flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Jenis laporan"
            className="inline-flex items-center gap-1 rounded-full border border-stone-200/80 bg-white/80 p-1.5 shadow-xs dark:border-stone-800 dark:bg-stone-900/80"
          >
            {PERIODS.map((item) => {
              const active = item.value === period;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => choosePeriod(item.value)}
                  className={`min-h-[36px] rounded-full px-4 text-xs font-semibold transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-stone-400 ${
                    active
                      ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Periode sebelumnya"
              className={navButton}
              disabled={!report}
              onClick={() => report && setDate(report.period.previousDate)}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span
              aria-live="polite"
              className="min-w-[9rem] text-center text-sm font-semibold text-stone-900 dark:text-white"
            >
              {report ? periodLabel(report.period) : '…'}
            </span>
            <button
              type="button"
              aria-label="Periode berikutnya"
              className={navButton}
              disabled={!report?.period.nextDate}
              onClick={() => report?.period.nextDate && setDate(report.period.nextDate)}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!report}
            leftIcon={
              copied === 'done' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />
            }
            onClick={() => void copyText()}
          >
            {copied === 'done'
              ? 'Teks disalin'
              : copied === 'failed'
                ? 'Gagal menyalin'
                : 'Salin teks'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!report}
            leftIcon={<FileDown className="h-4 w-4" />}
            onClick={printPdf}
          >
            Unduh PDF
          </Button>
        </div>
      </div>

      {state.status === 'loading' && (
        <div aria-busy="true" aria-live="polite" className="space-y-4">
          <Skeleton variant="rectangular" className="h-28" />
          <Skeleton variant="rectangular" className="h-80" />
        </div>
      )}
      {state.status === 'denied' && (
        <AccessRestricted
          title="Leader Hub khusus Owner dan Admin"
          description="Anda belum menjadi Owner atau Admin di workspace mana pun. Minta Owner workspace menambahkan peran Anda."
        />
      )}
      {state.status === 'error' && (
        <div className="space-y-3">
          <Alert tone="error" title="Laporan tim gagal dimuat">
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
      {report && sections && (
        <>
          <LeaderTeamReportView
            cards={buildTeamReportCards(report)}
            onTime={buildTeamReportOnTime(report)}
            sections={SECTION_KEYS.map((k) => ({
              key: k,
              title: TEAM_REPORT_SECTION_TITLES[k],
              text: sections[k],
            }))}
            footer={teamReportFooter(report)}
            editing={editing}
            edited={edited}
            onToggleEdit={() => setEditing((value) => !value)}
            onChangeSection={(k, text) => setSections({ ...sections, [k]: text })}
            onReset={() => generated && setSections(generated)}
          />
          {/* Print-only copy of the report (index.css hides everything else while printing). */}
          <div data-print-area={PRINT_FLAG} aria-hidden="true" className="hidden print:block">
            <h1>
              Laporan tim {report.period.type === 'weekly' ? 'mingguan' : 'bulanan'} —{' '}
              {periodLabel(report.period)}
            </h1>
            <p>{report.workspaces.map((workspace) => workspace.name).join(', ')}</p>
            <ul>
              {buildTeamReportCards(report).map((card) => (
                <li key={card.label}>
                  {card.label}: {card.value} ({card.hint})
                </li>
              ))}
              <li>{teamReportOnTimeLine(report)}</li>
            </ul>
            {SECTION_KEYS.map((k) => (
              <section key={k}>
                <h2>{TEAM_REPORT_SECTION_TITLES[k]}</h2>
                <ul>
                  {sectionLines(sections[k]).map((line, index) => (
                    <li key={`${k}-${index}`}>{line}</li>
                  ))}
                </ul>
              </section>
            ))}
            <p>{teamReportFooter(report)}</p>
          </div>
        </>
      )}
    </div>
  );
};
