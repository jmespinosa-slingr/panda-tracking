import type { Holidays } from '@/entities/holidays/api';
import { totalTime, type TimeEntry } from '@/entities/timeEntries/model';
import { formatDayTitle, isWeekend, toDateString } from '@/shared/lib/dates';
import { isShallowEqual } from '@/shared/lib/equality';

export interface Day {
    date: Date;
    dateStr: string;
    title: string;
    entries: TimeEntry[];
    durationMs: number;
    holiday: string | null;
    isToday: boolean;
    isWeekend: boolean;
    isLeave: boolean;
    isBusinessDay: boolean;
    /** Time left to reach the daily target; zero for days off and days yet to come. */
    missingMs: number;
}

export interface Week {
    id: string;
    title: string;
    dateRange: string;
    days: Day[];
}

export interface CalendarInput {
    year: number;
    month: number;
    entries: readonly TimeEntry[];
    holidays: Holidays;
    leaveDays: readonly string[];
    dailyTargetMs: number;
    today: string;
}

/** Splits a month into Monday-based weeks, with each day's entries and status. */
export function buildWeeks(input: CalendarInput): Week[] {
    const entriesByDate = Map.groupBy(input.entries, entry => entry.date);
    const groups: Day[][] = [];
    const lastDay = new Date(input.year, input.month + 1, 0).getDate();
    for (let number = 1; number <= lastDay; number++) {
        const date = new Date(input.year, input.month, number);
        if (number === 1 || date.getDay() === 1) groups.push([]);
        groups.at(-1)?.push(buildDay(date, entriesByDate.get(toDateString(date)) ?? [], input));
    }
    return groups.map((days, index) => ({
        id: `week-collapse-${index}`,
        title: `Week ${index + 1}`,
        dateRange: [days[0], days.at(-1)].map(day => day?.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })).join(' - '),
        days,
    }));
}

function buildDay(date: Date, entries: TimeEntry[], input: CalendarInput): Day {
    const dateStr = toDateString(date);
    const holiday = input.holidays.get(dateStr) ?? null;
    const isLeave = input.leaveDays.includes(dateStr);
    const weekend = isWeekend(date);
    const isBusinessDay = !weekend && !holiday && !isLeave;
    const durationMs = totalTime(entries);
    return {
        date,
        dateStr,
        title: formatDayTitle(dateStr),
        entries,
        durationMs,
        holiday,
        isToday: dateStr === input.today,
        isWeekend: weekend,
        isLeave,
        isBusinessDay,
        missingMs: isBusinessDay && dateStr <= input.today ? Math.max(0, input.dailyTargetMs - durationMs) : 0,
    };
}

/** Whether two versions of a day show the same thing. */
export function isSameDay(a: Day, b: Day): boolean {
    // `date` is a new object every time, and `dateStr` already covers it.
    return isShallowEqual({ ...a, date: null, entries: null }, { ...b, date: null, entries: null }) && isShallowEqual(a.entries, b.entries);
}

export const daysOf = (weeks: readonly Week[]): Day[] => weeks.flatMap(week => week.days);

export function canToggleLeave(day: Day): boolean {
    if (day.isWeekend || day.holiday) return false;
    return day.isLeave || day.entries.length === 0;
}

export type DayOff = { label: 'Leave' | 'Holiday' | 'Weekend'; title: string };

export function dayOff(day: Day): DayOff | null {
    if (day.isLeave) return { label: 'Leave', title: 'Marked as leave' };
    if (day.holiday) return { label: 'Holiday', title: day.holiday };
    if (day.isWeekend) return { label: 'Weekend', title: 'Weekend' };
    return null;
}
