import type { Ref } from '../types';

export const SCOPES = ['global', 'task', 'supportTicket'] as const;
export type Scope = (typeof SCOPES)[number];

export const SCOPE_NAMES: Record<Scope, string> = { global: 'Global', task: 'Task', supportTicket: 'Ticket' };

export interface TimeEntry {
    id: string;
    date: string;
    /** Milliseconds. An entry with no time is a To-Do. */
    timeSpent: number;
    notes?: string | null;
    project: Ref;
    task?: Ref | null;
    ticket?: Ref | null;
    createdAt?: number;
}

export interface NewTimeEntry {
    project: string;
    scope: Scope;
    task: string | null;
    ticket: string | null;
    date: string;
    timeSpent: number;
    notes: string;
}

export interface TimeEntryChanges {
    task: string | null;
    ticket: string | null;
    timeSpent: number;
    notes: string;
}

export const isTodo = (entry: TimeEntry): boolean => entry.timeSpent === 0;

export const scopeOf = (entry: TimeEntry): Scope => entry.task ? 'task' : entry.ticket ? 'supportTicket' : 'global';

export const targetLabel = (entry: TimeEntry): string =>
    entry.task?.label ?? entry.ticket?.label ?? 'Global to the project';

export const totalTime = (entries: readonly TimeEntry[]): number =>
    entries.reduce((sum, entry) => sum + entry.timeSpent, 0);

/** The fields needed to log the same entry again on another date. */
export function duplicateFor(entry: TimeEntry, date: string): NewTimeEntry {
    return {
        project: entry.project.id,
        scope: scopeOf(entry),
        task: entry.task?.id ?? null,
        ticket: entry.task ? null : entry.ticket?.id ?? null,
        date,
        timeSpent: entry.timeSpent,
        notes: entry.notes ?? '',
    };
}
