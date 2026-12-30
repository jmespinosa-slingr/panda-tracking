import type { Scope, TimeEntry } from '@/entities/timeEntries/model';
import type { Task } from '@/entities/tasks/model';
import type { Ticket } from '@/entities/workItems/api';

export interface Suggestion {
    date: string;
    scope: Exclude<Scope, 'global'>;
    targetId: string;
    targetName: string;
    projectId: string;
    projectName: string;
    note: string;
}

export const OPEN_TICKET_STATUSES = ['inProgress', 'inReview', 'inRevision'];

/** Suggests logging today the user's active work that has no entry yet. */
export function buildSuggestions(
    date: string, userId: string, todayEntries: readonly TimeEntry[], tasks: readonly Task[], tickets: readonly Ticket[],
): Suggestion[] {
    const logged = new Set(todayEntries.flatMap(entry => [entry.task?.id, entry.ticket?.id]));
    const suggestions = new Map<string, Suggestion>();
    const suggest = (scope: Suggestion['scope'], item: Task | Ticket, fallbackName: string, note: string) => {
        if (!item.project || logged.has(item.id) || suggestions.has(`${scope}:${item.id}`)) return;
        suggestions.set(`${scope}:${item.id}`, {
            date,
            scope,
            targetId: item.id,
            targetName: item.label || item.title || `${fallbackName} ${item.number ?? ''}`.trim(),
            projectId: item.project.id,
            projectName: item.project.label || '',
            note,
        });
    };
    for (const task of tasks) {
        if (task.status === 'inProgress' && task.assignees?.some(person => person.id === userId)) suggest('task', task, 'Task', 'Development');
        else if (task.status === 'inReview' && task.reviewers?.some(person => person.id === userId)) suggest('task', task, 'Task', 'Review');
    }
    for (const ticket of tickets) {
        if (OPEN_TICKET_STATUSES.includes(ticket.status ?? '') && ticket.assignee?.id === userId) {
            suggest('supportTicket', ticket, 'Ticket', ticket.title || ticket.label || 'Support ticket');
        }
    }
    return [...suggestions.values()];
}
