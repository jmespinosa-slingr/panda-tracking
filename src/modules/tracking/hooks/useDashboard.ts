import { createContext, use, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/api/queryClient';
import { useHolidays } from '@/entities/holidays/api';
import { projectsQuery, type Project } from '@/entities/projects/api';
import { monthEntriesQuery } from '@/entities/timeEntries/api';
import type { TimeEntry } from '@/entities/timeEntries/model';
import { useToday } from '@/shared/hooks/useClock';
import { formatMonthLabel, monthKey } from '@/shared/lib/dates';
import { HOUR_MS } from '@/shared/lib/duration';
import { buildWeeks, daysOf } from '../model/calendar';
import { filterChips, visibleWeeks } from '../model/filters';
import { useFilters, useTrackingPreferences } from '../state/preferences';
import { isDismissed, suggestionsQuery } from '../state/suggestions';
import { useTrackingUi } from '../state/ui';

const NO_ENTRIES: TimeEntry[] = [];
const NO_PROJECTS: Project[] = [];

/** Projects that appear in the entries, for when the project list can't be loaded. */
function projectsFromEntries(entries: readonly TimeEntry[]): Project[] {
    return [...new Map(entries.map(({ project }) => [project.id, { id: project.id, name: project.label }])).values()]
        .sort((a, b) => a.name.localeCompare(b.name));
}

/** Loads the selected month and derives everything the tracking views show. */
export function useDashboardData() {
    const year = useTrackingUi(state => state.year);
    const month = useTrackingUi(state => state.month);
    const { dailyWorkHours, argentinaHolidaysEnabled, suggestionsEnabled, viewRange, leavedays, hiddenProjects } = useTrackingPreferences();
    const dismissed = useTrackingUi(state => state.dismissedSuggestions);
    const saving = useTrackingUi(state => state.saving);
    const filters = useFilters();
    const today = useToday();
    const dailyTargetMs = dailyWorkHours * HOUR_MS;

    const monthData = useQuery(monthEntriesQuery(year, month));
    const projectData = useQuery(projectsQuery);
    const suggestionData = useQuery(suggestionsQuery(today, dailyTargetMs, suggestionsEnabled));
    const shown = monthData.data;
    const { holidays, loading: holidaysLoading, failed: holidaysFailed } = useHolidays([year], argentinaHolidaysEnabled);

    const entries = shown?.entries ?? NO_ENTRIES;
    const projects = useMemo(
        () => projectData.data?.length ? projectData.data : projectData.isPending ? NO_PROJECTS : projectsFromEntries(entries),
        [projectData.data, projectData.isPending, entries],
    );
    const visibleProjects = useMemo(() => projects.filter(project => !hiddenProjects.includes(project.id)), [projects, hiddenProjects]);
    const weeks = useMemo(() => shown ? buildWeeks({
        year: shown.year, month: shown.month, entries: shown.entries, holidays, leaveDays: leavedays, dailyTargetMs, today,
    }) : [], [shown, holidays, leavedays, dailyTargetMs, today]);
    const days = useMemo(() => daysOf(weeks), [weeks]);
    const visible = useMemo(() => visibleWeeks(weeks, filters, viewRange, today), [weeks, filters, viewRange, today]);
    const visibleDays = useMemo(() => visible.flatMap(week => week.days), [visible]);
    const chips = useMemo(() => filterChips(filters, id => projects.find(project => project.id === id)?.name), [filters, projects]);
    const suggestions = useMemo(
        // `dismissed` is listed because isDismissed reads it from the store.
        () => suggestionsEnabled && dismissed ? (suggestionData.data ?? []).filter(suggestion => !isDismissed(suggestion)) : [],
        [suggestionsEnabled, suggestionData.data, dismissed],
    );

    // Reloads triggered by the user's own changes happen in place, without blocking the dashboard.
    const loading = !saving && (monthData.isFetching || holidaysLoading);
    return {
        today,
        days,
        visible,
        visibleDays,
        chips,
        filters,
        projects,
        visibleProjects,
        suggestions,
        dailyTargetMs,
        loading,
        busy: loading || saving,
        hasLoaded: shown !== undefined,
        entriesFailed: monthData.isError,
        holidaysFailed: argentinaHolidaysEnabled && holidaysFailed,
        updatedAt: monthData.dataUpdatedAt,
        monthKey: monthKey(year, month),
        monthLabel: formatMonthLabel(year, month),
        isCurrentMonth: today.startsWith(monthKey(year, month)),
    };
}

export type Dashboard = ReturnType<typeof useDashboardData>;

export const DashboardContext = createContext<Dashboard | null>(null);

export function useDashboard(): Dashboard {
    const dashboard = use(DashboardContext);
    if (!dashboard) throw new Error('useDashboard must be used inside the tracking page');
    return dashboard;
}

export function refreshDashboard(): void {
    void queryClient.invalidateQueries({ predicate: query => query.queryKey[0] !== 'holidays' || query.state.status === 'error' });
}
