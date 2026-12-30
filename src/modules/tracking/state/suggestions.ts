import { queryOptions } from '@tanstack/react-query';
import { AuthError, solutions, type QueryParams } from '@/api/client';
import { currentUserId } from '@/api/session';
import { listEntriesOn } from '@/entities/timeEntries/api';
import { totalTime } from '@/entities/timeEntries/model';
import { TASK_ENTITY, type Task } from '@/entities/tasks/model';
import { TICKET_ENTITY, type Ticket } from '@/entities/workItems/api';
import { buildSuggestions, OPEN_TICKET_STATUSES, type Suggestion } from '../model/suggestions';
import { useTrackingUi } from './ui';

/** Loads work items for suggestions. One failing list should not hide the others. */
async function candidates<T>(entity: string, params: QueryParams): Promise<T[]> {
    try {
        return await solutions.list<T>(entity, params);
    } catch (error) {
        if (error instanceof AuthError) throw error;
        console.warn(`Could not load ${entity} suggestions`, params, error);
        return [];
    }
}

export const suggestionsQuery = (date: string, dailyTargetMs: number, enabled: boolean) => queryOptions({
    queryKey: ['suggestions', date, dailyTargetMs],
    enabled,
    queryFn: async (): Promise<Suggestion[]> => {
        const userId = currentUserId();
        const entries = await listEntriesOn(date);
        if (totalTime(entries) >= dailyTargetMs) return [];
        const [tasks, tickets] = await Promise.all([
            Promise.all([
                candidates<Task>(TASK_ENTITY, { status: 'inProgress', assignees: userId, type: 'notEquals(release)' }),
                candidates<Task>(TASK_ENTITY, { status: 'inReview', reviewers: userId, type: 'notEquals(release)' }),
            ]),
            Promise.all(OPEN_TICKET_STATUSES.map(status => candidates<Ticket>(TICKET_ENTITY, { status, assignee: userId }))),
        ]);
        return buildSuggestions(date, userId, entries, tasks.flat(), tickets.flat());
    },
});

const storageKey = (suggestion: Suggestion): string => [
    'solutions:timetracking:dismissedSuggestion', currentUserId(), suggestion.date, suggestion.scope, suggestion.targetId, suggestion.note,
].join(':');

export function isDismissed(suggestion: Suggestion): boolean {
    const key = storageKey(suggestion);
    return useTrackingUi.getState().dismissedSuggestions.includes(key) || sessionStorage.getItem(key) === 'true';
}

/** Hides a suggestion for the rest of the browser session. */
export function dismissSuggestion(suggestion: Suggestion): void {
    const key = storageKey(suggestion);
    sessionStorage.setItem(key, 'true');
    useTrackingUi.setState(({ dismissedSuggestions }) => ({ dismissedSuggestions: [...dismissedSuggestions, key] }));
}
