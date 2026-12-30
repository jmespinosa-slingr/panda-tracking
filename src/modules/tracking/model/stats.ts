import type { Project } from '@/entities/projects/api';
import { SCOPES, isTodo, scopeOf, totalTime, type Scope, type TimeEntry } from '@/entities/timeEntries/model';
import { formatDuration, formatHours, HOUR_MS } from '@/shared/lib/duration';
import type { Day } from './calendar';

export type ScopeTotals = Record<Scope, number>;

export function scopeTotals(entries: readonly TimeEntry[]): ScopeTotals {
    const totals: ScopeTotals = { global: 0, task: 0, supportTicket: 0 };
    for (const entry of entries) totals[scopeOf(entry)] += entry.timeSpent;
    return totals;
}

export interface MonthStats {
    totalMs: number;
    loggedToDateMs: number;
    expectedToDateMs: number;
    missingMs: number;
    scopes: Array<{ scope: Scope; ms: number }>;
}

export function monthStats(days: readonly Day[], dailyTargetMs: number, today: string): MonthStats {
    const pastDays = days.filter(day => day.dateStr <= today);
    const totals = scopeTotals(days.flatMap(day => day.entries));
    const loggedToDateMs = totalTime(pastDays.flatMap(day => day.entries));
    const expectedToDateMs = pastDays.filter(day => day.isBusinessDay).length * dailyTargetMs;
    return {
        totalMs: days.reduce((sum, day) => sum + day.durationMs, 0),
        loggedToDateMs,
        expectedToDateMs,
        missingMs: Math.max(0, expectedToDateMs - loggedToDateMs),
        scopes: SCOPES.map(scope => ({ scope, ms: totals[scope] })).filter(({ ms }) => ms > 0),
    };
}

export interface ProjectHours { project: Project; totals: ScopeTotals; totalMs: number }

/** Time per project, busiest first. */
export function projectHours(days: readonly Day[], projects: readonly Project[]): ProjectHours[] {
    const byProject = Map.groupBy(days.flatMap(day => day.entries), entry => entry.project.id);
    return projects.map(project => {
        const entries = byProject.get(project.id) ?? [];
        return { project, totals: scopeTotals(entries), totalMs: totalTime(entries) };
    }).sort((a, b) => b.totalMs - a.totalMs);
}

export function projectHoursSummary(hours: readonly ProjectHours[]): string {
    const top = hours.filter(({ totalMs }) => totalMs > 0).slice(0, 5);
    return top.length
        ? `Project chart, top tracked projects: ${top.map(({ project, totalMs }) => `${project.name}, ${formatDuration(totalMs)}`).join('; ')}.`
        : 'No project hours logged for this month.';
}

export interface TargetProgress {
    id: string;
    name: string;
    logged: string;
    target: string;
    percentage: number;
    reached: boolean;
    description: string;
}

/** Progress towards each project's monthly target; the rest of the month's work hours go to "Other projects". */
export function targetProgress(
    hours: readonly ProjectHours[], targets: Readonly<Record<string, number>>, projectOrder: readonly Project[], capacityHours: number,
): TargetProgress[] {
    const loggedMs = new Map(hours.map(({ project, totalMs }) => [project.id, totalMs]));
    const targetOf = (project: Project): number => targets[project.id] ?? 0;
    const row = (id: string, name: string, ms: number, target: number, description?: string): TargetProgress => ({
        id,
        name,
        logged: formatHours(ms),
        target: `${target}h`,
        percentage: target > 0 ? Math.min((ms / HOUR_MS / target) * 100, 100) : 0,
        reached: target > 0 && ms / HOUR_MS >= target,
        description: description ?? `${formatHours(ms)} of ${target}h`,
    });

    const targeted = projectOrder.filter(project => targetOf(project) > 0);
    const rows = targeted.map(project => row(project.id, project.name, loggedMs.get(project.id) ?? 0, targetOf(project)));
    if (capacityHours > 0) {
        const remaining = Math.max(0, capacityHours - targeted.reduce((sum, project) => sum + targetOf(project), 0));
        const otherMs = projectOrder.filter(project => targetOf(project) <= 0)
            .reduce((sum, project) => sum + (loggedMs.get(project.id) ?? 0), 0);
        rows.push(row('other-projects', 'Other projects', otherMs, remaining, remaining > 0
            ? undefined
            : `${formatHours(otherMs)} logged; no target hours remaining for other projects`));
    }
    return rows;
}

export type EntryGroupingMode = 'none' | 'type' | 'project';
export interface EntryGroup<S> { label: string; entries: TimeEntry[]; suggestions: S[] }

/** Splits a day's entries and suggestions into the sections shown in its card. */
export function groupEntries<S extends { projectId: string; projectName: string }>(
    entries: TimeEntry[], suggestions: S[], mode: EntryGroupingMode,
): EntryGroup<S>[] {
    if (mode === 'none') return [{ label: '', entries, suggestions }];
    if (mode === 'type') {
        return [
            { label: 'Logged entries', entries: entries.filter(entry => !isTodo(entry)), suggestions: [] },
            { label: 'To-Dos', entries: entries.filter(isTodo), suggestions: [] },
            { label: 'Suggestions', entries: [], suggestions },
        ].filter(group => group.entries.length || group.suggestions.length);
    }
    const groups = new Map<string, EntryGroup<S>>();
    const groupFor = (id: string, name: string): EntryGroup<S> => {
        const group = groups.get(id) ?? { label: name || 'Unassigned project', entries: [], suggestions: [] };
        groups.set(id, group);
        return group;
    };
    for (const entry of entries) groupFor(entry.project.id, entry.project.label).entries.push(entry);
    for (const suggestion of suggestions) groupFor(suggestion.projectId, suggestion.projectName).suggestions.push(suggestion);
    return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}
