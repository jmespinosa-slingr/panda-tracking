import { useMemo } from 'react';
import { SCOPES, type Scope } from '@/entities/timeEntries/model';
import { monthKey } from '@/shared/lib/dates';
import { codecs, createPreferences, parseStringArray, readStored } from '@/shared/preferences/createPreferences';
import { addToast } from '@/shared/ui/toasts';
import { ALL_SCOPES, NO_FILTERS, type Filters, type ScopeFilter, type ViewRange } from '../model/filters';
import type { EntryGroupingMode } from '../model/stats';
import { parseTimers, type Timer } from '../model/timers';

export type View = 'daily' | 'matrix' | 'todo';
/** Target hours by project id, by month (`YYYY-MM`). */
export type TargetsByMonth = Record<string, Record<string, number>>;

export interface TrackingPreferences extends Filters {
    dailyWorkHours: number;
    argentinaHolidaysEnabled: boolean;
    suggestionsEnabled: boolean;
    entryGroupingMode: EntryGroupingMode;
    viewRange: ViewRange;
    preferredView: View;
    defaultProject: string | null;
    defaultScope: Scope;
    hiddenProjects: string[];
    projectTargetHoursByMonth: TargetsByMonth;
    leavedays: string[];
    timerPanelMinimized: boolean;
    activeTimer: Timer[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const parseTargets = (value: unknown): Record<string, number> => isRecord(value)
    ? Object.fromEntries(Object.entries(value).map(([id, hours]) => [id, Number(hours)] as const).filter(([, hours]) => Number.isFinite(hours) && hours >= 0))
    : {};

function parseTargetsByMonth(value: unknown): TargetsByMonth {
    if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([month, targets]) => [month, parseTargets(targets)]));
    // Earlier versions kept a single set of targets, which belongs to the current month.
    const legacy = parseTargets(codecs.json(item => item).read(readStored('projectTargetHours')));
    const now = new Date();
    return Object.keys(legacy).length ? { [monthKey(now.getFullYear(), now.getMonth())]: legacy } : {};
}

function parseScopeFilter(value: unknown): ScopeFilter {
    const saved = isRecord(value) ? value : {};
    return { ...ALL_SCOPES, ...Object.fromEntries(SCOPES.filter(scope => typeof saved[scope] === 'boolean').map(scope => [scope, saved[scope]])) };
}

export const useTrackingPreferences = createPreferences<TrackingPreferences>({
    filterByProject: codecs.json(value => typeof value === 'string' ? value : null),
    filterByNotes: codecs.json(value => typeof value === 'string' ? value : ''),
    filterByScope: codecs.json(parseScopeFilter),
    filterMissingHours: codecs.boolean(false),
    filterHideLeaveDays: codecs.boolean(true),
    filterHideHolidays: codecs.boolean(true),
    hideWeekends: codecs.boolean(true),
    dailyWorkHours: codecs.integer(8),
    argentinaHolidaysEnabled: codecs.boolean(true),
    suggestionsEnabled: codecs.boolean(true),
    entryGroupingMode: codecs.option<EntryGroupingMode>(['none', 'type', 'project'], 'type'),
    viewRange: codecs.option<ViewRange>(['month', 'week', 'day'], 'month'),
    preferredView: codecs.option<View>(['daily', 'matrix', 'todo'], 'daily'),
    defaultProject: codecs.text(),
    defaultScope: codecs.option<Scope>(SCOPES, 'global'),
    hiddenProjects: codecs.json(parseStringArray),
    projectTargetHoursByMonth: codecs.json(parseTargetsByMonth),
    leavedays: codecs.json(parseStringArray),
    timerPanelMinimized: codecs.boolean(false),
    activeTimer: { read: raw => codecs.json(parseTimers).read(raw), write: timers => timers.length ? JSON.stringify(timers) : null },
});

export const setPreferences = (change: Partial<TrackingPreferences>): void => useTrackingPreferences.setState(change);

export const clearFilters = (): void => setPreferences(NO_FILTERS);

export function useFilters(): Filters {
    const { filterByProject, filterByNotes, filterByScope, filterMissingHours, filterHideLeaveDays, filterHideHolidays, hideWeekends } = useTrackingPreferences();
    return useMemo(
        () => ({ filterByProject, filterByNotes, filterByScope, filterMissingHours, filterHideLeaveDays, filterHideHolidays, hideWeekends }),
        [filterByProject, filterByNotes, filterByScope, filterMissingHours, filterHideLeaveDays, filterHideHolidays, hideWeekends],
    );
}

export function setHolidaysEnabled(enabled: boolean): void {
    setPreferences({ argentinaHolidaysEnabled: enabled, ...(enabled ? {} : { filterHideHolidays: false }) });
}

export function setDefaultProject(id: string | null): void {
    setPreferences({ defaultProject: id });
    if (id) addToast('Default project saved.', 'success');
}

export function setProjectVisible(id: string, visible: boolean): void {
    useTrackingPreferences.setState(({ hiddenProjects, filterByProject }) => ({
        hiddenProjects: visible ? hiddenProjects.filter(item => item !== id) : [...hiddenProjects, id],
        filterByProject: !visible && filterByProject === id ? null : filterByProject,
    }));
}

const without = <T>(record: Record<string, T>, key: string): Record<string, T> =>
    Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));

export function setProjectTarget(month: string, projectId: string, hours: number | null): void {
    useTrackingPreferences.setState(({ projectTargetHoursByMonth: byMonth }) => {
        const others = without(byMonth[month] ?? {}, projectId);
        const targets = hours === null ? others : { ...others, [projectId]: hours };
        return { projectTargetHoursByMonth: Object.keys(targets).length ? { ...byMonth, [month]: targets } : without(byMonth, month) };
    });
}

export function toggleLeave(date: string): void {
    useTrackingPreferences.setState(({ leavedays }) => ({
        leavedays: leavedays.includes(date) ? leavedays.filter(item => item !== date) : [...leavedays, date],
    }));
}
