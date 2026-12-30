import type { NewTimeEntry, Scope } from '@/entities/timeEntries/model';
import type { TaskStatus } from '@/entities/workItems/api';
import { formatShortDate, parseLocalDate, toDateString } from '@/shared/lib/dates';
import { formatDuration, HOUR_MS } from '@/shared/lib/duration';
import { evaluateSchedule, MAX_REQUESTS, type DaysOff, type Schedule } from './schedule';
import type { Suggestion } from './suggestions';

export const MAX_FORMS = 10;

/** What a time entry is logged against. */
export interface Target {
    projectId: string | null;
    scope: Scope;
    taskId: string | null;
    ticketId: string | null;
    status: TaskStatus | 'all';
    assignedToMe: boolean;
}

/** One form in the new entry dialog. */
export interface EntryDraft {
    key: number;
    target: Target;
    notes: string;
    timeSpent: number;
    scheduled: boolean;
    schedule: Schedule;
    suggestion: Suggestion | null;
}

let sequence = 0;

export function newTarget(projectId: string | null, scope: Scope): Target {
    return { projectId, scope, taskId: null, ticketId: null, status: 'all', assignedToMe: true };
}

export function newDraft(date: string, target: Target, values: Partial<EntryDraft> = {}): EntryDraft {
    const day = parseLocalDate(date) ?? new Date();
    const monthEnd = toDateString(new Date(day.getFullYear(), day.getMonth() + 1, 0));
    return {
        key: ++sequence,
        target,
        notes: '',
        timeSpent: HOUR_MS,
        scheduled: false,
        schedule: { frequency: 'businessDaily', start: date, end: monthEnd },
        suggestion: null,
        ...values,
    };
}

/** Applies a change to a target, clearing choices that no longer apply. */
export function changeTarget(target: Target, change: Partial<Target>): Target {
    const clearsTicket = 'projectId' in change || 'scope' in change || 'assignedToMe' in change;
    const clearsTask = clearsTicket || 'status' in change;
    return { ...target, ...(clearsTask ? { taskId: null } : {}), ...(clearsTicket ? { ticketId: null } : {}), ...change };
}

export const targetId = (target: Target): string | null =>
    target.scope === 'task' ? target.taskId : target.scope === 'supportTicket' ? target.ticketId : null;

export const isComplete = (target: Target, notes: string): boolean =>
    Boolean(target.projectId && notes.trim() && (target.scope === 'global' || targetId(target)));

export interface EntryRequest { formIndex: number; entry: NewTimeEntry }

export interface Batch {
    valid: boolean;
    requests: EntryRequest[];
    submitLabel: string;
    summary: string;
    /** The day that would end up furthest above the daily target, if any. */
    warning: string;
}

/** Works out everything the new entry dialog needs to know about the forms as a whole. */
export function evaluateBatch(
    drafts: readonly EntryDraft[], date: string, daysOff: DaysOff, dailyTargetMs: number, loggedOn: (date: string) => number,
): Batch {
    const plans = drafts.map(draft => draft.scheduled
        ? evaluateSchedule(draft.schedule, daysOff)
        : { valid: true, dates: [date], summary: '' });
    const requests = drafts.flatMap((draft, formIndex) => (plans[formIndex]?.dates ?? []).map(day => ({
        formIndex,
        entry: {
            project: draft.target.projectId ?? '',
            scope: draft.target.scope,
            task: draft.target.scope === 'task' ? draft.target.taskId : null,
            ticket: draft.target.scope === 'supportTicket' ? draft.target.ticketId : null,
            timeSpent: draft.timeSpent,
            notes: draft.notes,
            date: day,
        },
    })));
    const schedulesValid = plans.every(plan => plan.valid);
    const count = requests.length;
    const tooMany = count > MAX_REQUESTS;
    const scheduledCount = drafts.filter(draft => draft.scheduled).length;
    const plural = (amount: number, one: string, many: string) => amount === 1 ? one : many;

    return {
        valid: schedulesValid && count > 0 && !tooMany && drafts.every(draft => isComplete(draft.target, draft.notes)),
        requests,
        submitLabel: !schedulesValid ? 'Create Entry Batch' : tooMany ? 'Reduce Batch Size' : count <= 1 ? 'Log Entry' : `Log ${count} Entries`,
        summary: !schedulesValid
            ? 'Review the date range and holiday status for each scheduled entry.'
            : tooMany
                ? `This batch contains ${count} create requests; the limit is ${MAX_REQUESTS}. Shorten schedules or remove entries.`
                : `${count} create ${plural(count, 'request', 'requests')} across ${drafts.length} ${plural(drafts.length, 'entry form', 'entry forms')}${scheduledCount ? `, including ${scheduledCount} scheduled ${plural(scheduledCount, 'entry', 'entries')}` : ''}.`,
        warning: targetWarning(requests, plans.filter(plan => plan.valid).length, dailyTargetMs, loggedOn),
    };
}

function targetWarning(requests: readonly EntryRequest[], formCount: number, dailyTargetMs: number, loggedOn: (date: string) => number): string {
    const totals = new Map<string, number>();
    for (const { entry } of requests) totals.set(entry.date, (totals.get(entry.date) ?? loggedOn(entry.date)) + entry.timeSpent);
    const [worst] = [...totals].filter(([, total]) => total > dailyTargetMs).sort((a, b) => b[1] - a[1]);
    if (!worst) return '';
    const [date, total] = worst;
    const lead = formCount === 1 && totals.size === 1
        ? 'If logged, this would bring the day'
        : `If logged, these entries${totals.size > 1 ? ` on ${formatShortDate(date)}` : ''} would bring the day`;
    return `${lead} to ${formatDuration(total)}, ${formatDuration(total - dailyTargetMs)} above the ${dailyTargetMs / HOUR_MS}h daily target.`;
}

