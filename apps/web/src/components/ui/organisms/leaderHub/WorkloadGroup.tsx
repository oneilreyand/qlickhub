import React from 'react';
import {
  LEADER_TEAM_AREA_LABEL,
  type LeaderWorkload,
  type LeaderWorkloadCell,
  type LeaderWorkloadMember,
} from '@qlick/contracts';
import {
  LOAD_ROLE_TITLE,
  checkText,
  fixText,
  groupText,
  leftOutText,
  otherQueueText,
  shortDate,
  workspaceText,
} from '../../../../features/leader/workloadText';
import { LoadStatusChip } from './LoadStatusChip';
import { LoadMeter } from './LoadMeter';
import { LOAD_TONE_TEXT, loadTone } from './loadTone';

/**
 * ROLE-WORKLOAD WL-2 (gambar 6): one group of the "Beban kerja" tab. Developers and QA are never
 * mixed in one order. A table on desktop, one card per person where the table does not fit.
 */
export interface WorkloadGroupProps {
  group: LeaderWorkload['groups'][number];
  members: LeaderWorkloadMember[];
  isNarrow: boolean;
  onOpenMember: (userId: string) => void;
}

const MUTED = 'text-xs text-stone-500 dark:text-stone-400';

const areaLine = (member: LeaderWorkloadMember) =>
  `${LEADER_TEAM_AREA_LABEL[member.area]}, ${member.workspaceCount} workspace`;

const MemberName: React.FC<{
  member: LeaderWorkloadMember;
  onOpenMember: (userId: string) => void;
}> = ({ member, onOpenMember }) => (
  <>
    <button
      type="button"
      onClick={() => onOpenMember(member.userId)}
      aria-label={`Lihat kerjaan ${member.name}`}
      className="cursor-pointer text-left text-sm font-semibold text-stone-900 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white"
    >
      {member.name}
    </button>
    <span className={`block ${MUTED}`}>{areaLine(member)}</span>
  </>
);

const ThisWeek: React.FC<{ member: LeaderWorkloadMember; safeLimit: number }> = ({
  member,
  safeLimit,
}) => {
  const [week] = member.weeks;
  const lines = [workspaceText(member.workspaces), leftOutText(member)].filter(Boolean);
  return (
    <>
      {week.onLeave ? (
        <span className="block text-base font-bold text-stone-900 dark:text-white">Cuti</span>
      ) : (
        <>
          <span
            className={`block text-base font-bold tabular-nums ${LOAD_TONE_TEXT[loadTone(week.percent, safeLimit)]}`}
          >
            {week.percent}%
          </span>
          <LoadMeter
            label={`Beban ${member.name} minggu ini`}
            percent={week.percent}
            safeLimit={safeLimit}
            className="mt-1"
          />
        </>
      )}
      {lines.map((line) => (
        <span key={line} className={`mt-1 block ${MUTED}`}>
          {line}
        </span>
      ))}
    </>
  );
};

const PlannedWeek: React.FC<{
  member: LeaderWorkloadMember;
  week: LeaderWorkloadCell;
  safeLimit: number;
}> = ({ member, week, safeLimit }) => {
  const name = `${member.name}, minggu ${shortDate(week.weekFrom)}`;
  const unmeasured = week.unmeasuredCount ? `, ${week.unmeasuredCount} Subtask belum diukur` : '';
  return (
    <span
      className={`text-sm font-semibold tabular-nums ${week.onLeave ? 'text-stone-600 dark:text-stone-300' : LOAD_TONE_TEXT[loadTone(week.percent, safeLimit)]}`}
    >
      <span className="sr-only">{`${name}: ${week.onLeave ? 'cuti' : `${week.percent}%`}${unmeasured}`}</span>
      <span aria-hidden="true">
        {week.onLeave ? 'Cuti' : `${week.percent}%`}
        {week.unmeasuredCount > 0 && '*'}
      </span>
    </span>
  );
};

const Count: React.FC<{ value: number; detail?: string | null; extra?: string | null }> = ({
  value,
  detail,
  extra,
}) => (
  <>
    <span className="block text-sm font-semibold tabular-nums text-stone-900 dark:text-white">
      {value}
    </span>
    {detail && <span className={`block ${MUTED}`}>{detail}</span>}
    {extra && <span className={`block ${MUTED}`}>{extra}</span>}
  </>
);

/** Work without points: fixes for a Developer; reviews, retests, repeats, and waits for a QA. */
function queueColumns(member: LeaderWorkloadMember) {
  const { fixes, checks } = member;
  const extra = otherQueueText(member);
  return member.role === 'qa'
    ? [
        {
          title: 'Antrean review, retest',
          value: checks.reviews + checks.retests,
          detail: checkText(checks),
          extra,
        },
        { title: 'Uji ulang', value: member.repeatChecks },
        { title: 'Menunggu Dev', value: member.weeks[0].waitingForDeveloperCount },
      ]
    : [{ title: 'Perbaikan', value: fixes.bugs + fixes.returned, detail: fixText(fixes), extra }];
}

const GroupTable: React.FC<WorkloadGroupProps> = ({ group, members, onOpenMember }) => {
  const plannedWeeks = members[0].weeks.slice(1);
  const cell = 'px-3 py-4 align-middle first:pl-5 last:pr-5';
  const head = 'px-3 py-2 font-medium first:pl-5 last:pr-5';
  return (
    <div
      // `relative` keeps absolutely positioned sr-only text inside the scroll box, otherwise it
      // widens the page.
      className="relative overflow-x-auto"
      tabIndex={0}
      role="group"
      aria-label={`Tabel beban ${LOAD_ROLE_TITLE[group.role]}`}
    >
      <table className="w-full text-left">
        <thead className="border-y border-stone-100 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
          <tr>
            <th scope="col" className={head}>
              Anggota
            </th>
            <th scope="col" className={head}>
              Status
            </th>
            <th scope="col" className={head}>
              Minggu ini
            </th>
            {queueColumns(members[0]).map((column) => (
              <th key={column.title} scope="col" className={head}>
                {column.title}
              </th>
            ))}
            {plannedWeeks.map((week) => (
              <th
                key={week.weekFrom}
                scope="col"
                className={`${head} text-right whitespace-nowrap`}
              >
                {shortDate(week.weekFrom)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
          {members.map((member) => (
            <tr key={member.userId}>
              <th scope="row" className={`${cell} max-w-44 min-w-32 font-normal break-words`}>
                <MemberName member={member} onOpenMember={onOpenMember} />
              </th>
              <td className={`${cell} max-w-52 min-w-36`}>
                <LoadStatusChip level={member.status.level} />
                <span className="mt-1.5 block text-xs text-stone-700 dark:text-stone-300">
                  {member.status.message}
                </span>
              </td>
              <td className={`${cell} w-44 min-w-32`}>
                <ThisWeek member={member} safeLimit={group.safeLimit} />
              </td>
              {queueColumns(member).map((column) => (
                <td key={column.title} className={`${cell} max-w-44`}>
                  <Count value={column.value} detail={column.detail} extra={column.extra} />
                </td>
              ))}
              {member.weeks.slice(1).map((week) => (
                <td key={week.weekFrom} className={`${cell} text-right`}>
                  <PlannedWeek member={member} week={week} safeLimit={group.safeLimit} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const MemberCard: React.FC<{
  member: LeaderWorkloadMember;
  safeLimit: number;
  onOpenMember: (userId: string) => void;
}> = ({ member, safeLimit, onOpenMember }) => (
  <li className="min-w-0 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 break-words">
        <MemberName member={member} onOpenMember={onOpenMember} />
      </div>
      <LoadStatusChip level={member.status.level} />
    </div>
    <p className="mt-2 mb-2 text-sm text-stone-700 dark:text-stone-300">{member.status.message}</p>
    <ThisWeek member={member} safeLimit={safeLimit} />
    <dl className="mt-3 space-y-2 text-sm">
      {queueColumns(member).map(({ title, value, detail, extra }) => (
        <div key={title} className="flex items-baseline justify-between gap-4">
          <dt className="shrink-0 text-stone-500 dark:text-stone-400">{title}</dt>
          <dd className="text-right font-semibold text-stone-900 tabular-nums dark:text-white">
            {[value, value > 0 && detail, extra].filter((part) => part || part === 0).join(' · ')}
          </dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4">
        <dt className="shrink-0 text-stone-500 dark:text-stone-400">Berikutnya</dt>
        <dd className="flex flex-wrap justify-end gap-x-3 gap-y-1">
          {member.weeks.slice(1).map((week) => (
            <span key={week.weekFrom} className="whitespace-nowrap">
              <span aria-hidden="true" className={MUTED}>
                {shortDate(week.weekFrom)}{' '}
              </span>
              <PlannedWeek member={member} week={week} safeLimit={safeLimit} />
            </span>
          ))}
        </dd>
      </div>
    </dl>
  </li>
);

export const WorkloadGroup: React.FC<WorkloadGroupProps> = (props) => {
  const { group, members, isNarrow, onOpenMember } = props;
  const titleId = `leader-workload-${group.role}`;
  const heading = (
    <>
      <h2 id={titleId} className="text-lg font-bold text-stone-900 dark:text-white">
        {LOAD_ROLE_TITLE[group.role]}
      </h2>
      <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
        {groupText(group, members.length)}
      </p>
    </>
  );
  if (isNarrow) {
    return (
      <section aria-labelledby={titleId}>
        {heading}
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {members.map((member) => (
            <MemberCard
              key={member.userId}
              member={member}
              safeLimit={group.safeLimit}
              onOpenMember={onOpenMember}
            />
          ))}
        </ul>
      </section>
    );
  }
  return (
    <section
      aria-labelledby={titleId}
      className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-xs dark:border-stone-800/80 dark:bg-[#1C1A19]"
    >
      <div className="px-5 pt-5 pb-4">{heading}</div>
      <GroupTable {...props} />
    </section>
  );
};
