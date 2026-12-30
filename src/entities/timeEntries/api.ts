import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { solutions } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { currentUserId } from '@/api/session';
import { parseLocalDate } from '@/shared/lib/dates';
import type { NewTimeEntry, Scope, TimeEntry, TimeEntryChanges } from './model';

const ENTITY = 'timeTracking';
const PATH = `/data/${ENTITY}`;

export interface MonthEntries { year: number; month: number; entries: TimeEntry[] }

/** The user's entries for a month. Keeps showing the previous month until the new one arrives. */
export const monthEntriesQuery = (year: number, month: number) => queryOptions({
    queryKey: ['timeEntries', 'month', year, month],
    queryFn: async (): Promise<MonthEntries> => {
        const start = new Date(year, month, 1).getTime();
        const end = new Date(year, month + 1, 0).getTime();
        const entries = await solutions.list<TimeEntry>(ENTITY, {
            _sortField: 'date', _sortType: 'asc', date: `between(${start},${end})`, person: currentUserId(),
        });
        entries.sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt ?? 0) - (b.createdAt ?? 0));
        return { year, month, entries };
    },
    placeholderData: keepPreviousData,
});

/** The user's entries for one task or ticket, newest first. */
export const relatedEntriesQuery = (scope: Scope, targetId: string | null) => queryOptions({
    queryKey: ['timeEntries', 'related', scope, targetId],
    enabled: scope !== 'global' && Boolean(targetId),
    queryFn: async () => {
        const field = scope === 'task' ? 'task' : 'ticket';
        const entries = await solutions.list<TimeEntry>(ENTITY, {
            _sortField: 'date', _sortType: 'desc', _fields: 'id,date,timeSpent,notes,project,task,ticket',
            person: currentUserId(), [field]: targetId ?? '',
        });
        return entries.filter(entry => entry[field]?.id === targetId);
    },
});

export const listEntriesOn = (date: string): Promise<TimeEntry[]> =>
    solutions.list<TimeEntry>(ENTITY, { date, person: currentUserId() });

export const getEntry = (id: string): Promise<TimeEntry> => solutions.get<TimeEntry>(`${PATH}/${id}`);

export const logTime = (entry: NewTimeEntry): Promise<unknown> =>
    solutions.put(`${PATH}/logTime`, { ...entry, forMe: true });

export const reloadEntries = (): Promise<void> => queryClient.invalidateQueries({ queryKey: ['timeEntries'] });

/** Applies a change to the month already on screen, so small edits don't need a reload. */
function patchMonth(date: string, change: (entries: TimeEntry[]) => TimeEntry[]): void {
    const day = parseLocalDate(date);
    if (!day) return;
    queryClient.setQueryData(monthEntriesQuery(day.getFullYear(), day.getMonth()).queryKey, current =>
        current && { ...current, entries: change(current.entries) });
    void queryClient.invalidateQueries({ queryKey: ['timeEntries', 'related'] });
}

async function save(entry: TimeEntry, body: object): Promise<TimeEntry> {
    const saved = await solutions.put<TimeEntry>(`${PATH}/${entry.id}`, body);
    patchMonth(entry.date, entries => entries.map(item => item.id === entry.id ? saved : item));
    return saved;
}

export const updateEntry = (entry: TimeEntry, changes: TimeEntryChanges): Promise<TimeEntry> => save(entry, changes);

export const setEntryTime = (entry: TimeEntry, timeSpent: number): Promise<TimeEntry> =>
    save(entry, { ...entry, timeSpent });

export async function moveEntry(entry: TimeEntry, date: string): Promise<void> {
    await solutions.put(`${PATH}/${entry.id}`, { ...entry, date });
    await reloadEntries();
}

export async function deleteEntry(entry: TimeEntry): Promise<void> {
    await solutions.delete(`${PATH}/${entry.id}`);
    patchMonth(entry.date, entries => entries.filter(item => item.id !== entry.id));
}
