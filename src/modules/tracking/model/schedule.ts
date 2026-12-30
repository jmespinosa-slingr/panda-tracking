import type { Holidays } from '@/entities/holidays/api';
import { formatShortDate, isWeekend, parseLocalDate, toDateString } from '@/shared/lib/dates';

export const MAX_REQUESTS = 50;

export const FREQUENCIES = [
    { value: 'businessDaily', label: 'Every business day', summary: 'every business day', days: 1 },
    { value: 'weekly', label: 'Weekly', summary: 'weekly', days: 7 },
    { value: 'biweekly', label: 'Every 2 weeks (biweekly)', summary: 'every two weeks', days: 14 },
] as const;
export type Frequency = (typeof FREQUENCIES)[number]['value'];

export interface Schedule { frequency: Frequency; start: string; end: string }

export interface DaysOff {
    holidays: Holidays;
    holidaysLoading: boolean;
    holidaysFailed: boolean;
    leaveDays: readonly string[];
}

/** Business dates in the range at the given frequency. Stops just past the request limit. */
export function scheduleDates({ frequency, start, end }: Schedule, isDayOff: (date: string) => boolean): string[] {
    const date = parseLocalDate(start);
    const last = parseLocalDate(end);
    const step = FREQUENCIES.find(item => item.value === frequency)?.days ?? 1;
    if (!date || !last) return [];
    const isBusinessDate = () => !isWeekend(date) && !isDayOff(toDateString(date));

    // Repeating schedules count from the first business day.
    while (date <= last && !isBusinessDate()) date.setDate(date.getDate() + 1);
    const dates: string[] = [];
    for (; date <= last && dates.length <= MAX_REQUESTS; date.setDate(date.getDate() + step)) {
        if (isBusinessDate()) dates.push(toDateString(date));
    }
    return dates;
}

/** Years whose holidays a schedule needs; empty when its range is not valid. */
export function scheduleYears({ start, end }: Schedule): number[] {
    const [first, last] = [parseLocalDate(start), parseLocalDate(end)];
    if (!first || !last || last < first) return [];
    const count = last.getFullYear() - first.getFullYear() + 1;
    return count > 11 ? [] : Array.from({ length: count }, (_, index) => first.getFullYear() + index);
}

export interface ScheduleResult { valid: boolean; dates: string[]; summary: string }

export function evaluateSchedule(schedule: Schedule, daysOff: DaysOff): ScheduleResult {
    const invalid = (summary: string): ScheduleResult => ({ valid: false, dates: [], summary });
    const [start, end] = [parseLocalDate(schedule.start), parseLocalDate(schedule.end)];
    if (!start || !end) return invalid('Choose a start and end date.');
    if (end < start) return invalid('The end date must be on or after the start date.');
    if (end.getFullYear() - start.getFullYear() > 10) return invalid('Choose a date range of 10 years or less.');
    if (daysOff.holidaysLoading) return invalid('Loading holiday data for this range…');
    if (daysOff.holidaysFailed) return invalid('Could not load public holidays for this range. Retry or turn off holiday support.');

    const dates = scheduleDates(schedule, date => daysOff.holidays.has(date) || daysOff.leaveDays.includes(date));
    const [first, last] = [dates[0], dates.at(-1)];
    if (!first || !last) return invalid('No eligible business days fall within this date range.');
    if (dates.length > MAX_REQUESTS) {
        return invalid(`This entry would create ${dates.length} requests. Shorten the date range to ${MAX_REQUESTS} or fewer occurrences.`);
    }
    const frequency = FREQUENCIES.find(item => item.value === schedule.frequency)?.summary;
    return { valid: true, dates, summary: `${dates.length} ${frequency} occurrences, ${formatShortDate(first)} through ${formatShortDate(last)}.` };
}
