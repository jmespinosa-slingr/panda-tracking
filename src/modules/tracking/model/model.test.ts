import { describe, expect, it } from 'vitest';
import type { TimeEntry } from '@/entities/timeEntries/model';
import { formatDuration, formatHours, HOUR_MS, parseDuration } from '@/shared/lib/duration';
import { parseLocalDate } from '@/shared/lib/dates';
import { buildWeeks, daysOf, isSameDay } from './calendar';
import { buildCsv } from './csv';
import { changeTarget, evaluateBatch, newDraft, newTarget } from './drafts';
import { filterChips, filterEntries, NO_FILTERS, visibleWeeks } from './filters';
import { evaluateSchedule, scheduleDates, type DaysOff } from './schedule';
import { groupEntries, monthStats, projectHours, targetProgress } from './stats';
import { buildSuggestions } from './suggestions';
import { elapsed, loggableTime, parseTimers } from './timers';

const project = { id: 'p1', label: 'Acme' };
const entry = (date: string, hours: number, extra: Partial<TimeEntry> = {}): TimeEntry =>
    ({ id: `${date}-${hours}`, date, timeSpent: hours * HOUR_MS, notes: '', project, ...extra });
const TODAY = '2026-06-17';
const calendar = (entries: TimeEntry[], extra: { leaveDays?: string[] } = {}) => buildWeeks({
    year: 2026, month: 5, entries, holidays: new Map([['2026-06-15', 'Güemes']]), leaveDays: [], dailyTargetMs: 8 * HOUR_MS, today: TODAY, ...extra,
});
const noDaysOff: DaysOff = { holidays: new Map(), holidaysLoading: false, holidaysFailed: false, leaveDays: [] };

describe('durations', () => {
    it.each([['1h 30m', 1.5], ['1.5h', 1.5], ['.5h', 0.5], ['45m', 0.75], ['2', 2], ['', 0], ['abc', 0]])('parses %j', (text, hours) => {
        expect(parseDuration(text)).toBe(hours * HOUR_MS);
    });
    it('formats', () => {
        expect(formatDuration(2.5 * HOUR_MS)).toBe('2h30m');
        expect(formatDuration(0)).toBe('0m');
        expect(formatHours(2.5 * HOUR_MS)).toBe('2.5h');
    });
    it('rejects dates that do not exist', () => {
        expect(parseLocalDate('2026-02-30')).toBeNull();
        expect(parseLocalDate('2026-02-28')?.getDate()).toBe(28);
    });
});

describe('calendar', () => {
    it('splits weeks on Mondays and flags days off', () => {
        const weeks = calendar([entry('2026-06-16', 5)], { leaveDays: ['2026-06-12'] });
        expect(weeks.map(week => week.days.length)).toEqual([7, 7, 7, 7, 2]);
        const day = (date: string) => daysOf(weeks).find(item => item.dateStr === date);
        expect(day('2026-06-15')).toMatchObject({ holiday: 'Güemes', isBusinessDay: false, missingMs: 0 });
        expect(day('2026-06-12')).toMatchObject({ isLeave: true, missingMs: 0 });
        expect(day('2026-06-16')).toMatchObject({ missingMs: 3 * HOUR_MS });
        expect(day('2026-06-18')).toMatchObject({ isBusinessDay: true, missingMs: 0 });
    });
    it('tells which days changed after a rebuild', () => {
        const [kept, edited] = [entry('2026-06-01', 8), entry('2026-06-02', 5)];
        const before = daysOf(calendar([kept, edited]));
        const changed = (after: typeof before) => before.filter((day, index) => !isSameDay(day, after[index]!)).map(day => day.dateStr);
        expect(changed(daysOf(calendar([kept, edited])))).toEqual([]);
        expect(changed(daysOf(calendar([kept, { ...edited, notes: 'New' }])))).toEqual(['2026-06-02']);
        expect(changed(daysOf(calendar([kept, edited], { leaveDays: ['2026-06-03'] })))).toEqual(['2026-06-03']);
    });
    it('compares logged and expected time', () => {
        const stats = monthStats(daysOf(calendar([entry('2026-06-01', 8), entry('2026-06-25', 2, { task: { id: 't', label: 'T' } })])), 8 * HOUR_MS, TODAY);
        expect(stats).toMatchObject({ totalMs: 10 * HOUR_MS, loggedToDateMs: 8 * HOUR_MS, expectedToDateMs: 96 * HOUR_MS, missingMs: 88 * HOUR_MS });
        expect(stats.scopes.map(item => item.scope)).toEqual(['global', 'task']);
    });
});

describe('filters', () => {
    const entries = [entry('2026-06-01', 8, { notes: 'Login' }), entry('2026-06-02', 1, { ticket: { id: 's', label: 'Printer' } })];
    it('matches any comma-separated term in notes, project or task', () => {
        expect(filterEntries(entries, { ...NO_FILTERS, filterByNotes: 'print, nothing' })).toEqual([entries[1]]);
        expect(filterEntries(entries, { ...NO_FILTERS, filterByNotes: 'acme' })).toHaveLength(2);
        expect(filterEntries(entries, { ...NO_FILTERS, filterByNotes: ' , ' })).toHaveLength(2);
    });
    it('narrows to the current week and hides weekends', () => {
        const weeks = visibleWeeks(calendar(entries), { ...NO_FILTERS, hideWeekends: true }, 'week', '2026-06-21');
        expect(weeks).toHaveLength(1);
        expect(weeks[0]?.days.map(item => item.day.dateStr)).toEqual(['2026-06-15', '2026-06-16', '2026-06-17', '2026-06-18', '2026-06-19']);
    });
    it('describes active filters', () => {
        const chips = filterChips({ ...NO_FILTERS, filterByProject: 'p1', filterByScope: { global: false, task: false, supportTicket: false } }, () => 'Acme');
        expect(chips.map(chip => chip.label)).toEqual(['Project: Acme', 'Scopes: None']);
    });
    it('exports what is visible', () => {
        const csv = buildCsv(visibleWeeks(calendar([entry('2026-06-01', 8, { notes: 'Say "hi"\nthere' })]), NO_FILTERS, 'month', TODAY));
        expect(csv?.split('\r\n')[1]).toBe('2026-06-01,"Acme","Global","Global to the project","8h","Say ""hi"" there"');
        expect(buildCsv([])).toBeNull();
    });
});

describe('project targets', () => {
    it('gives the remaining capacity to other projects', () => {
        const projects = [{ id: 'p1', name: 'Acme' }, { id: 'p2', name: 'Other' }];
        const hours = projectHours(daysOf(calendar([entry('2026-06-01', 8), entry('2026-06-02', 3, { project: { id: 'p2', label: 'Other' } })])), projects);
        expect(targetProgress(hours, { p1: 8 }, projects, 168)).toMatchObject([
            { name: 'Acme', logged: '8h', target: '8h', percentage: 100, reached: true },
            { name: 'Other projects', logged: '3h', target: '160h', reached: false },
        ]);
        expect(targetProgress(hours, { p1: 200 }, projects, 168).at(-1)?.description).toContain('no target hours remaining');
    });
});

describe('schedules', () => {
    it('skips weekends and days off', () => {
        const dates = scheduleDates({ frequency: 'businessDaily', start: '2026-06-12', end: '2026-06-17' }, date => date === '2026-06-15');
        expect(dates).toEqual(['2026-06-12', '2026-06-16', '2026-06-17']);
    });
    it('repeats from the first business day', () => {
        expect(scheduleDates({ frequency: 'biweekly', start: '2026-06-06', end: '2026-07-10' }, () => false)).toEqual(['2026-06-08', '2026-06-22', '2026-07-06']);
    });
    it('explains why a range is not usable', () => {
        const check = (start: string, end: string, daysOff = noDaysOff) => evaluateSchedule({ frequency: 'businessDaily', start, end }, daysOff).summary;
        expect(check('', '2026-06-01')).toBe('Choose a start and end date.');
        expect(check('2026-06-02', '2026-06-01')).toContain('on or after');
        expect(check('2026-06-06', '2026-06-07')).toContain('No eligible business days');
        expect(check('2026-01-01', '2026-12-31')).toContain('would create 51 requests');
        expect(check('2026-06-01', '2026-06-02', { ...noDaysOff, holidaysFailed: true })).toContain('Could not load public holidays');
    });
});

describe('entry batches', () => {
    const complete = () => newDraft('2026-06-10', newTarget('p1', 'global'), { notes: 'Work' });
    it('warns about the day furthest over target', () => {
        const batch = evaluateBatch([complete(), complete()], '2026-06-10', noDaysOff, 8 * HOUR_MS, () => 7 * HOUR_MS);
        expect(batch).toMatchObject({ valid: true, submitLabel: 'Log 2 Entries' });
        expect(batch.warning).toBe('If logged, these entries would bring the day to 9h, 1h above the 8h daily target.');
    });
    it('requires a task for the task scope', () => {
        const draft = { ...complete(), target: newTarget('p1', 'task') };
        expect(evaluateBatch([draft], '2026-06-10', noDaysOff, 8 * HOUR_MS, () => 0).valid).toBe(false);
    });
    it('clears choices that no longer apply', () => {
        const target = { ...newTarget('p1', 'task'), taskId: 't1', ticketId: 's1' };
        expect(changeTarget(target, { status: 'new' })).toMatchObject({ taskId: null, ticketId: 's1' });
        expect(changeTarget(target, { projectId: 'p2' })).toMatchObject({ taskId: null, ticketId: null, projectId: 'p2' });
        expect(changeTarget(target, { taskId: 't2' })).toMatchObject({ taskId: 't2', ticketId: 's1' });
    });
});

describe('suggestions', () => {
    it('offers assigned and review work that is not logged yet', () => {
        const me = { id: 'u1', label: 'Me' };
        const tasks = [
            { id: 't1', label: 'A', status: 'inProgress', project, assignees: [me] },
            { id: 't2', label: 'B', status: 'inReview', project, reviewers: [me] },
            { id: 't2', label: 'B', status: 'inReview', project, reviewers: [me] },
            { id: 't3', label: 'C', status: 'inReview', project, assignees: [me] },
        ];
        const found = buildSuggestions(TODAY, 'u1', [entry(TODAY, 1, { task: { id: 't1', label: 'A' } })], tasks, [{ id: 's1', title: 'Help', status: 'inRevision', project, assignee: me }]);
        expect(found.map(item => [item.targetId, item.note])).toEqual([['t2', 'Review'], ['s1', 'Help']]);
    });
    it('groups by project alongside entries', () => {
        const suggestion = { projectId: 'p0', projectName: 'Aaa' };
        expect(groupEntries([entry(TODAY, 1)], [suggestion], 'project').map(group => group.label)).toEqual(['Aaa', 'Acme']);
        expect(groupEntries([entry(TODAY, 1), entry(TODAY, 0)], [suggestion], 'type').map(group => group.label)).toEqual(['Logged entries', 'To-Dos', 'Suggestions']);
    });
});

describe('timers', () => {
    it('reads both saved formats and drops invalid ones', () => {
        expect(parseTimers({ entryId: 'e1', startedAt: 5 })).toEqual([{ entryId: 'e1', notes: '', startedAt: 5, elapsedMs: 0 }]);
        expect(parseTimers([{ entryId: 'e1', startedAt: null, elapsedMs: 10, notes: 'x' }, { entryId: 'e2' }, { startedAt: 1, elapsedMs: 1 }])).toHaveLength(1);
        expect(parseTimers(undefined)).toEqual([]);
    });
    it('rounds to half hours, with a minimum of one', () => {
        expect(elapsed({ entryId: 'e', notes: '', startedAt: 100, elapsedMs: 50 }, 200)).toBe(150);
        expect(loggableTime(1000)).toBe(HOUR_MS / 2);
        expect(loggableTime(50 * 60_000)).toBe(HOUR_MS);
    });
});
