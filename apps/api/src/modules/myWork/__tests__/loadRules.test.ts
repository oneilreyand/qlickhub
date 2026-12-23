import assert from 'node:assert';
import { describe, test } from 'node:test';
import {
  buildLoadLedger,
  computeDailyLoad,
  isReturnedByQa,
  loadInWindow,
  workingWeek,
  type LoadPerson,
  type LoadTask,
} from '../loadRules.js';

/**
 * ROLE-WORKLOAD WL-1 (ADR-056): the load rule with numbers worked out by hand.
 * 2030-01-07 is a Monday; capacity is 15 points per week unless a test says otherwise.
 */
const MON = '2030-01-07';
const TUE = '2030-01-08';
const WED = '2030-01-09';
const THU = '2030-01-10';
const FRI = '2030-01-11';
const SAT = '2030-01-12';
const SUN = '2030-01-13';
const NEXT_MON = '2030-01-14';
const NEXT_TUE = '2030-01-15';
const NEXT_SUN = '2030-01-20';

const calendar = { workingDays: [1, 2, 3, 4, 5], holidays: new Set<string>() };
const closedOn = (...dates: string[]) => ({ ...calendar, holidays: new Set(dates) });

const task = (over: Partial<LoadTask> = {}): LoadTask => ({
  taskId: 'task',
  workspaceId: 'ws-a',
  status: 'todo',
  effort: 'm',
  startDate: MON,
  dueDate: FRI,
  calendar,
  ...over,
});

const person = (over: Partial<LoadPerson> = {}): LoadPerson => {
  const personCalendars = over.personCalendars ?? [calendar];
  return {
    today: MON,
    tasks: [],
    timeOff: new Set(),
    weeklyCapacityPoints: 15,
    ...over,
    personCalendars,
  };
};

const thisWeek = (input: LoadPerson) => loadInWindow(buildLoadLedger(input), MON, SUN);
const nextWeek = (input: LoadPerson) => loadInWindow(buildLoadLedger(input), NEXT_MON, NEXT_SUN);
/** Every share of a Subtask from today on, over the next two years. */
const leftOf = (input: LoadPerson) =>
  buildLoadLedger(input)
    .entries.flatMap((entry) => entry.shares)
    .filter(([date]) => date >= input.today)
    .reduce((sum, [, part]) => sum + part, 0);

describe('Examples of the approved plan (ROLE-WORKLOAD AC-1.1)', () => {
  test('Monday, one XL overdue since last week: 8 ÷ 15 = 53%, not 0%', () => {
    const load = thisWeek(
      person({ tasks: [task({ effort: 'xl', startDate: '2029-12-31', dueDate: '2030-01-04' })] }),
    );
    assert.deepStrictEqual([load.points, load.capacityPoints, load.percent], [8, 15, 53]);
  });

  test('Developer, Friday closed: 3 overdue + 5 this week = 8 ÷ 12 = 67%', () => {
    const closed = closedOn(FRI);
    const load = thisWeek(
      person({
        personCalendars: [closed],
        tasks: [
          task({ startDate: '2030-01-02', dueDate: '2030-01-04', calendar: closed }),
          task({ effort: 'l', dueDate: FRI, calendar: closed }),
        ],
      }),
    );
    assert.strictEqual(Math.round(load.points * 1e6) / 1e6, 8);
    assert.deepStrictEqual([load.capacityPoints, load.percent], [12, 67]);
  });

  test('QA, Friday closed: 6 ready to test count, 5 waiting for Developers do not → 50%', () => {
    const closed = closedOn(FRI);
    const load = thisWeek(
      person({
        personCalendars: [closed],
        tasks: [
          task({ taskId: 'ready-1', dueDate: WED, calendar: closed }),
          task({ taskId: 'ready-2', dueDate: THU, calendar: closed }),
          task({ taskId: 'waits', effort: 'l', calendar: closed, waitingForDeveloper: true }),
        ],
      }),
    );
    assert.strictEqual(load.percent, 50);
    assert.deepStrictEqual(load.waitingForDeveloperTaskIds, ['waits']);
  });

  test('Wednesday, one M not started, due Friday: 3 ÷ 9 = 33%', () => {
    const load = thisWeek(person({ today: WED, tasks: [task()] }));
    assert.deepStrictEqual([load.capacityPoints, load.percent], [9, 33]);
  });

  test('Monday, Friday closed, one M scheduled Friday–Sunday: 3 ÷ 12 = 25%, not 0%', () => {
    const closed = closedOn(FRI);
    const input = person({
      personCalendars: [closed],
      tasks: [task({ startDate: FRI, dueDate: SUN, calendar: closed })],
    });
    assert.strictEqual(thisWeek(input).percent, 25);
    assert.deepStrictEqual(
      buildLoadLedger(input).entries[0].shares,
      [[THU, 1]],
      'placed on the last working day before the due date',
    );
  });
});

describe('Work still left (AC-1.2)', () => {
  test('finished, handed over, and canceled work does not count; returned work does', () => {
    const percentOf = (status: string) =>
      thisWeek(person({ tasks: [task({ status, effort: 'l' })] })).percent;
    assert.deepStrictEqual(
      ['todo', 'in_progress', 'changes_requested', 'in_review', 'done', 'canceled'].map(percentOf),
      [33, 33, 33, 0, 0, 0],
    );
  });

  test('overdue work: full points in what is left of the week, nothing in the next week', () => {
    // Wednesday: XL 8 over Wed–Fri = 8 ÷ 9 = 89%.
    const overdue = task({ effort: 'xl', status: 'in_progress', dueDate: TUE });
    const input = person({ today: WED, tasks: [overdue] });
    assert.strictEqual(thisWeek(input).percent, 89);
    assert.strictEqual(nextWeek(input).percent, 0);
  });

  test('not started keeps all points and gets denser; in progress follows the schedule', () => {
    // L (5) Mon–Fri seen on Thursday, 2 of 5 days left, capacity 6.
    const seenOnThursday = (status: string) =>
      thisWeek(person({ today: THU, tasks: [task({ status, effort: 'l' })] }));
    assert.deepStrictEqual(
      [seenOnThursday('todo').points, seenOnThursday('todo').percent],
      [5, 83],
    );
    assert.deepStrictEqual(
      [seenOnThursday('in_progress').points, seenOnThursday('in_progress').percent],
      [2, 33],
    );
  });

  test('in progress with only days off left in its schedule counts in full, not as nothing', () => {
    // Friday itself is closed and is the due date: what is left goes to Monday.
    const closed = closedOn(FRI);
    const input = person({
      today: FRI,
      personCalendars: [closed],
      tasks: [task({ status: 'in_progress', calendar: closed })],
    });
    assert.deepStrictEqual(
      buildLoadLedger(input).entries[0].shares.filter(([date]) => date >= FRI),
      [[NEXT_MON, 1]],
    );
  });
});

describe('Capacity (AC-1.3)', () => {
  test('a holiday and a day off reduce capacity equally; the same day counts once', () => {
    const capacity = (over: Partial<LoadPerson>) => thisWeek(person(over)).capacityPoints;
    const closed = closedOn(FRI);
    assert.strictEqual(capacity({}), 15);
    assert.strictEqual(capacity({ personCalendars: [closed] }), 12);
    assert.strictEqual(capacity({ timeOff: new Set([FRI]) }), 12);
    assert.strictEqual(capacity({ personCalendars: [closed], timeOff: new Set([FRI]) }), 12);
    assert.strictEqual(
      capacity({ personCalendars: [closed, calendar] }),
      15,
      'the person still works that day in another Workspace',
    );
  });

  test('time off for all that is left of the week: on leave, and overdue work moves after it', () => {
    const input = person({
      today: THU,
      timeOff: new Set([THU, FRI]),
      tasks: [task({ dueDate: WED })],
    });
    const load = thisWeek(input);
    assert.deepStrictEqual([load.onLeave, load.percent], [true, 0]);
    assert.strictEqual(nextWeek(input).percent, 20);
  });

  test('adding holidays or time off never loses points of unfinished work', () => {
    const days = [MON, TUE, WED, THU, FRI, SAT, SUN, NEXT_MON, NEXT_TUE];
    let checked = 0;
    for (const today of days) {
      for (const [index, startDate] of days.entries()) {
        for (const dueDate of days.slice(index)) {
          for (let mask = 0; mask < 2 ** 7; mask += 1) {
            const off = [MON, TUE, WED, THU, FRI, NEXT_MON, NEXT_TUE].filter(
              (_, bit) => mask & (1 << bit),
            );
            const closed = closedOn(...off.filter((_, i) => i % 2 === 0));
            const input = person({
              today,
              personCalendars: [closed],
              timeOff: new Set(off.filter((_, i) => i % 2 === 1)),
              tasks: [task({ startDate, dueDate, calendar: closed })],
            });
            assert.ok(
              Math.abs(leftOf(input) - 1) < 1e-9,
              `todo ${startDate}–${dueDate} on ${today}, off ${off.join(',')}`,
            );
            const started = leftOf({
              ...input,
              tasks: [task({ startDate, dueDate, calendar: closed, status: 'in_progress' })],
            });
            assert.ok(started > 0 && started <= 1 + 1e-9, 'in progress never becomes zero');
            checked += 1;
          }
        }
      }
    }
    assert.strictEqual(checked, 9 * 45 * 128);
  });
});

describe('QA work that waits for Developers (AC-1.4)', () => {
  const waiting = (over: Partial<LoadTask>) =>
    person({ tasks: [task({ effort: 'l', waitingForDeveloper: true, ...over })] });

  test('due this week or overdue: only reported as waiting', () => {
    for (const over of [{}, { startDate: '2030-01-02', dueDate: '2030-01-04' }]) {
      const input = waiting(over);
      assert.deepStrictEqual([thisWeek(input).percent, nextWeek(input).percent], [0, 0]);
      assert.deepStrictEqual(thisWeek(input).waitingForDeveloperTaskIds, ['task']);
      assert.deepStrictEqual(nextWeek(input).waitingForDeveloperTaskIds, []);
    }
  });

  test('running into next week: all points are planned from next Monday', () => {
    const input = waiting({ startDate: THU, dueDate: NEXT_TUE });
    assert.strictEqual(thisWeek(input).percent, 0);
    assert.strictEqual(nextWeek(input).percent, 33);
    assert.deepStrictEqual(thisWeek(input).waitingForDeveloperTaskIds, ['task']);
  });

  test('scheduled entirely next week: planned as usual and not reported as waiting yet', () => {
    const input = waiting({ startDate: NEXT_MON, dueDate: NEXT_TUE });
    assert.strictEqual(nextWeek(input).percent, 33);
    assert.deepStrictEqual(thisWeek(input).waitingForDeveloperTaskIds, []);
  });
});

describe('workingWeek', () => {
  test('a weekend or closing holiday belongs to the coming week', () => {
    const week = { from: MON, to: SUN };
    const coming = { from: NEXT_MON, to: NEXT_SUN };
    assert.deepStrictEqual(workingWeek(MON, [calendar]), week);
    assert.deepStrictEqual(workingWeek(FRI, [calendar]), week);
    assert.deepStrictEqual(workingWeek(SAT, [calendar]), coming);
    assert.deepStrictEqual(workingWeek(SUN, [calendar]), coming);
    assert.deepStrictEqual(workingWeek(FRI, [closedOn(FRI)]), coming);
    assert.deepStrictEqual(
      workingWeek(SAT, [calendar, { ...calendar, workingDays: [6] }]),
      week,
      'one Workspace still works on Saturday',
    );
  });

  test('on Saturday overdue work lands in the coming week', () => {
    const input = person({ today: SAT, tasks: [task({ effort: 'xl', dueDate: FRI })] });
    assert.strictEqual(nextWeek(input).percent, 53);
  });
});

describe('A week that is over shows its plan (W6)', () => {
  test('finished work counts as planned, on the whole capacity of that week', () => {
    // Seen the week after: L (5) Mon–Fri done + M (3) Mon–Fri still open = 8 ÷ 15.
    const input = person({
      today: NEXT_MON,
      tasks: [
        task({ taskId: 'done', effort: 'l', status: 'done' }),
        task({ taskId: 'open', status: 'in_progress' }),
      ],
    });
    assert.strictEqual(thisWeek(input).percent, 53);
    // The open one is overdue now: 3 ÷ 15 in the current week.
    assert.strictEqual(nextWeek(input).percent, 20);
  });
});

describe('computeDailyLoad (Laporan Saya)', () => {
  const daily = (over: Partial<LoadPerson>, from = MON, to = FRI) =>
    computeDailyLoad({ ...person(over), from, to, capacitySource: 'override' });

  test('Σ points of the day ÷ daily capacity, per Workspace, with causes above 100%', () => {
    // Capacity 10/week → 2 points/day. A: M (3) Mon–Tue → 75%/day. B: L (5) Tue–Wed → 125%/day.
    const load = daily({
      weeklyCapacityPoints: 10,
      tasks: [
        task({ taskId: 'a', dueDate: TUE }),
        task({ taskId: 'b', workspaceId: 'ws-b', effort: 'l', startDate: TUE, dueDate: WED }),
      ],
    });
    assert.strictEqual(load.dailyCapacityPoints, 2);
    assert.deepStrictEqual(
      load.days.map((day) => [day.date, day.totalPercent]),
      [
        [MON, 75],
        [TUE, 200],
        [WED, 125],
        [THU, 0],
        [FRI, 0],
      ],
    );
    assert.deepStrictEqual(load.days[1].causeTaskIds, ['b', 'a']);
    assert.deepStrictEqual(load.days[1].segments, [
      { workspaceId: 'ws-a', percent: 75 },
      { workspaceId: 'ws-b', percent: 125 },
    ]);
    assert.deepStrictEqual(load.days[0].causeTaskIds, []);
  });

  test('before today the plan, from today on what is left; overdue work starts today', () => {
    // Wednesday. Done M Mon–Fri: planned Mon–Tue only. Overdue L (due Tue): plan Mon–Tue, then
    // 5 points over Wed–Fri.
    const load = daily({
      today: WED,
      tasks: [
        task({ taskId: 'done', status: 'done' }),
        task({ taskId: 'late', effort: 'l', status: 'in_progress', dueDate: TUE }),
      ],
    });
    assert.strictEqual(load.today, WED);
    assert.deepStrictEqual(
      load.days.map((day) => day.totalPercent),
      // (0.6 + 2.5) ÷ 3 = 103%; 5 ÷ 3 ÷ 3 = 56%.
      [103, 103, 56, 56, 56],
    );
  });

  test('the sum of the days left is the week load the leader sees (AC-1.5)', () => {
    const input = person({
      today: TUE,
      timeOff: new Set([FRI]),
      tasks: [
        task({ taskId: 'a', effort: 'xl', status: 'in_progress' }),
        task({ taskId: 'b', effort: 's', startDate: WED, dueDate: NEXT_TUE }),
        task({ taskId: 'c', dueDate: MON }),
      ],
    });
    const days = computeDailyLoad({
      ...input,
      from: TUE,
      to: SUN,
      capacitySource: 'override',
    }).days;
    const mean = days.reduce((sum, day) => sum + day.totalPercent, 0) / days.length;
    assert.ok(Math.abs(mean - thisWeek(input).percent) <= 1);
  });

  test('holidays, time off, unmeasured and canceled work', () => {
    const closed = closedOn(TUE);
    const load = daily(
      {
        timeOff: new Set([WED]),
        tasks: [
          // M over Mon–Wed with Tuesday closed and Wednesday off → all 3 points on Monday.
          task({ taskId: 'a', dueDate: WED, calendar: closed }),
          task({ taskId: 'no-effort', effort: null, dueDate: TUE }),
          task({ taskId: 'gone', status: 'canceled', effort: 'xl' }),
        ],
      },
      MON,
      WED,
    );
    assert.deepStrictEqual(
      load.days.map((day) => [day.date, day.totalPercent]),
      [
        [MON, 100],
        [TUE, 0],
      ],
    );
    assert.deepStrictEqual(load.timeOffDates, [WED]);
    assert.deepStrictEqual(load.unmeasuredTaskIds, ['no-effort']);
    assert.deepStrictEqual(load.holidayDates, [], 'the person works that day elsewhere');
  });

  test('a day is a holiday only when no Workspace of the person works that day', () => {
    const holidays = (personCalendars: LoadPerson['personCalendars']) =>
      daily({ personCalendars }).holidayDates;
    assert.deepStrictEqual(holidays([closedOn(TUE)]), [TUE]);
    assert.deepStrictEqual(holidays([closedOn(TUE), calendar]), []);
  });
});

describe('Fixes and Workspaces (ROLE-WORKLOAD WL-2)', () => {
  test('a Subtask QA returned leaves the percent; on a QA Subtask the status is plain open work', () => {
    assert.strictEqual(isReturnedByQa('changes_requested', 'backend'), true);
    assert.strictEqual(isReturnedByQa('changes_requested', null), true);
    assert.strictEqual(isReturnedByQa('changes_requested', 'qa'), false);
    assert.strictEqual(isReturnedByQa('in_progress', 'backend'), false);

    const returned = task({ status: 'changes_requested', returnedByQa: true });
    const input = person({ tasks: [returned, task({ taskId: 'open', effort: 's' })] });
    const load = thisWeek(input);
    assert.deepStrictEqual([load.points, load.percent, load.unmeasuredTaskIds], [2, 13, []]);
    const own = (from: string, to: string) =>
      computeDailyLoad({ ...input, from, to, capacitySource: 'system_default' }).returnedTaskIds;
    assert.deepStrictEqual(own(MON, SUN), ['task']);
    assert.deepStrictEqual(
      own('2029-12-31', '2030-01-06'),
      [],
      'a past period only shows its plan',
    );
  });

  test('points per Workspace add up to the total', () => {
    const load = thisWeek(
      person({
        tasks: [
          task({ effort: 'l' }),
          task({ taskId: 'b', effort: 's', workspaceId: 'ws-b' }),
          task({ taskId: 'c', effort: 'm', workspaceId: 'ws-b' }),
        ],
      }),
    );
    assert.deepStrictEqual(
      [load.points, load.pointsByWorkspace.get('ws-a'), load.pointsByWorkspace.get('ws-b')],
      [10, 5, 5],
    );
  });
});
