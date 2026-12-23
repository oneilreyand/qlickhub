import React from 'react';
import { Pencil, RotateCcw, Check } from 'lucide-react';
import { Card } from '../../atoms/Card';
import { Button } from '../../atoms/Button';
import { Textarea } from '../../atoms/Textarea';
import type { TeamReportOnTime } from '../../../../features/leader/teamReportText';
import { sectionLines } from './labels';

/**
 * LEADER-PIPELINE-HUB P11 (AC-11.1, desain 09): four count cards and the four report sections, with
 * the on-time figures per group between them (ROLE-REPORTS P2b, AC-5.1).
 * The sections are plain text (one line per point) so a leader can edit them before sharing.
 */
export type TeamReportSectionKey = 'wentWell' | 'blocked' | 'capacity' | 'decisions';

export interface LeaderTeamReportViewProps {
  cards: {
    label: string;
    value: number;
    hint: string;
    tone: 'default' | 'success' | 'danger' | 'warning';
  }[];
  onTime: TeamReportOnTime;
  sections: { key: TeamReportSectionKey; title: string; text: string }[];
  footer: string;
  editing: boolean;
  edited: boolean;
  onToggleEdit: () => void;
  onChangeSection: (key: TeamReportSectionKey, text: string) => void;
  onReset: () => void;
}

/** Room for every line, counting long lines as wrapped (~100 characters per row). */
const textareaRows = (text: string) =>
  Math.max(
    3,
    sectionLines(text).reduce((rows, line) => rows + Math.ceil(line.length / 100), 1),
  );

const toneClass = {
  default: 'text-stone-900 dark:text-white',
  success: 'text-emerald-700 dark:text-emerald-400',
  danger: 'text-rose-700 dark:text-rose-400',
  warning: 'text-amber-700 dark:text-amber-400',
};

const OnTimeCard: React.FC<{ onTime: TeamReportOnTime }> = ({ onTime }) => (
  <Card className="space-y-4 p-5 sm:p-6">
    <h3 className="text-base font-bold text-stone-900 dark:text-white">
      Subtask selesai tepat waktu{' '}
      {onTime.total && (
        <span className="font-semibold text-stone-500 dark:text-stone-400">{onTime.total}</span>
      )}
    </h3>
    <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
      {onTime.groups.map((group) => (
        <div key={group.label} className="min-w-0 space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold text-stone-900 dark:text-white">
              {group.label}
            </span>
            <span className="text-sm text-stone-600 dark:text-stone-400">
              {group.percent !== null && (
                <>
                  <span className="text-xl font-black text-stone-900 dark:text-white">
                    {group.percent}%
                  </span>{' '}
                  ·{' '}
                </>
              )}
              {group.detail}
            </span>
          </div>
          <div aria-hidden="true" className="h-2 rounded-full bg-stone-100 dark:bg-stone-800">
            <div
              className="h-2 rounded-full bg-stone-900 dark:bg-stone-100"
              style={{ width: `${group.percent ?? 0}%` }}
            />
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400">{group.note}</p>
        </div>
      ))}
    </div>
    <div className="space-y-1 rounded-xl bg-stone-100 px-4 py-3 text-[13px] text-stone-700 dark:bg-stone-800 dark:text-stone-300">
      {onTime.notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  </Card>
);

export const LeaderTeamReportView: React.FC<LeaderTeamReportViewProps> = ({
  cards,
  onTime,
  sections,
  footer,
  editing,
  edited,
  onToggleEdit,
  onChangeSection,
  onReset,
}) => (
  <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label} className="min-w-0 space-y-1 p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{card.label}</p>
          <p className={`text-2xl font-black ${toneClass[card.tone]}`}>{card.value}</p>
          <p className="truncate text-[11px] text-stone-500 dark:text-stone-400" title={card.hint}>
            {card.hint}
          </p>
        </Card>
      ))}
    </div>

    <OnTimeCard onTime={onTime} />

    <Card className="max-w-4xl space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {edited && (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={onReset}
          >
            Kembalikan teks otomatis
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          aria-pressed={editing}
          leftIcon={editing ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
          onClick={onToggleEdit}
        >
          {editing ? 'Selesai edit' : 'Edit teks'}
        </Button>
      </div>

      {sections.map((section) => (
        <section
          key={section.key}
          aria-labelledby={`team-report-${section.key}`}
          className="space-y-2"
        >
          <h3
            id={`team-report-${section.key}`}
            className="text-base font-bold text-stone-900 dark:text-white"
          >
            {section.title}
          </h3>
          {editing ? (
            <Textarea
              aria-labelledby={`team-report-${section.key}`}
              rows={textareaRows(section.text)}
              value={section.text}
              onChange={(event) => onChangeSection(section.key, event.target.value)}
              className="text-sm leading-relaxed"
            />
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
              {sectionLines(section.text).map((line, index) => (
                <li key={`${section.key}-${index}`}>{line}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <p className="border-t border-stone-100 pt-4 text-[11px] text-stone-500 dark:border-stone-800 dark:text-stone-400">
        {footer}
      </p>
    </Card>
  </div>
);
