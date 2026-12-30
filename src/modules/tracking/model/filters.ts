import { SCOPES, SCOPE_NAMES, scopeOf, targetLabel, type Scope, type TimeEntry } from '@/entities/timeEntries/model';
import { parseLocalDate, toDateString } from '@/shared/lib/dates';
import type { Day, Week } from './calendar';

export type ViewRange = 'month' | 'week' | 'day';
export type ScopeFilter = Record<Scope, boolean>;

export interface Filters {
    filterByProject: string | null;
    filterByNotes: string;
    filterByScope: ScopeFilter;
    filterMissingHours: boolean;
    filterHideLeaveDays: boolean;
    filterHideHolidays: boolean;
    hideWeekends: boolean;
}

export const ALL_SCOPES: ScopeFilter = { global: true, task: true, supportTicket: true };

export const NO_FILTERS: Filters = {
    filterByProject: null,
    filterByNotes: '',
    filterByScope: ALL_SCOPES,
    filterMissingHours: false,
    filterHideLeaveDays: false,
    filterHideHolidays: false,
    hideWeekends: false,
};

/** A day with only the entries that pass the filters. */
export interface VisibleDay { day: Day; entries: TimeEntry[] }
export interface VisibleWeek { week: Week; days: VisibleDay[] }

const hidesScopes = (filters: Filters): boolean => SCOPES.some(scope => !filters.filterByScope[scope]);

export function filterEntries(entries: readonly TimeEntry[], filters: Filters): TimeEntry[] {
    const terms = filters.filterByNotes.toLowerCase().split(',').map(term => term.trim()).filter(Boolean);
    return entries.filter(entry => {
        if (!filters.filterByScope[scopeOf(entry)]) return false;
        if (filters.filterByProject && entry.project.id !== filters.filterByProject) return false;
        if (!terms.length) return true;
        const text = [entry.notes, entry.project.label, targetLabel(entry)].join(' ').toLowerCase();
        return terms.some(term => text.includes(term));
    });
}

/** First and last date of the Monday-based week that contains a date. */
function weekBounds(dateStr: string): [string, string] {
    const date = parseLocalDate(dateStr) ?? new Date();
    const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - (date.getDay() + 6) % 7);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    return [toDateString(monday), toDateString(sunday)];
}

export function isDayVisible(day: Day, filters: Filters, range: ViewRange, today: string): boolean {
    if (range === 'day' && !day.isToday) return false;
    if (range === 'week') {
        const [start, end] = weekBounds(today);
        if (day.dateStr < start || day.dateStr > end) return false;
    }
    if (filters.filterHideLeaveDays && day.isLeave) return false;
    if (filters.filterHideHolidays && day.holiday) return false;
    if (filters.filterMissingHours && day.missingMs === 0) return false;
    return !(filters.hideWeekends && day.isWeekend && !day.isLeave);
}

export function visibleWeeks(weeks: readonly Week[], filters: Filters, range: ViewRange, today: string): VisibleWeek[] {
    return weeks.map(week => ({
        week,
        days: week.days
            .filter(day => isDayVisible(day, filters, range, today))
            .map(day => ({ day, entries: filterEntries(day.entries, filters) })),
    })).filter(({ days }) => days.length > 0);
}

/** Whether the matrix should leave out days without matching entries. */
export function hidesEmptyDays(filters: Filters): boolean {
    return filters.filterMissingHours || filters.filterHideHolidays || Boolean(filters.filterByNotes.trim())
        || Boolean(filters.filterByProject) || hidesScopes(filters);
}

export interface FilterChip { label: string; clear: Partial<Filters> }

export function filterChips(filters: Filters, projectName: (id: string) => string | undefined): FilterChip[] {
    const chips: FilterChip[] = [];
    if (filters.filterByProject) {
        chips.push({ label: `Project: ${projectName(filters.filterByProject) ?? 'Selected'}`, clear: { filterByProject: null } });
    }
    const search = filters.filterByNotes.trim();
    if (search) chips.push({ label: `Search: ${search}`, clear: { filterByNotes: '' } });
    if (hidesScopes(filters)) {
        const names = SCOPES.filter(scope => filters.filterByScope[scope]).map(scope => SCOPE_NAMES[scope]);
        chips.push({ label: `Scopes: ${names.join(', ') || 'None'}`, clear: { filterByScope: ALL_SCOPES } });
    }
    if (filters.filterMissingHours) chips.push({ label: 'Missing hours', clear: { filterMissingHours: false } });
    if (filters.filterHideLeaveDays) chips.push({ label: 'Hiding leave days', clear: { filterHideLeaveDays: false } });
    if (filters.filterHideHolidays) chips.push({ label: 'Hiding holidays', clear: { filterHideHolidays: false } });
    if (filters.hideWeekends) chips.push({ label: 'Hiding weekends', clear: { hideWeekends: false } });
    return chips;
}
