import { queryOptions } from '@tanstack/react-query';
import { solutions } from '@/api/client';
import { currentUserId } from '@/api/session';
import type { Ref } from '../types';

export const TASK_ENTITY = 'dev.tasks';
export const TICKET_ENTITY = 'support.tickets';

export const TASK_STATUSES = [
    { value: 'new', text: 'New' },
    { value: 'toDo', text: 'To Do' },
    { value: 'inProgress', text: 'In Progress' },
    { value: 'inReview', text: 'In Review' },
    { value: 'completed', text: 'Completed' },
    { value: 'staging', text: 'Staging' },
    { value: 'released', text: 'Released' },
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number]['value'];

export interface Task {
    id: string;
    number?: number;
    label?: string;
    title?: string;
    status?: string;
    project?: Ref | null;
    assignees?: Ref[] | null;
    reviewers?: Ref[] | null;
}

export interface Ticket {
    id: string;
    number?: number;
    label?: string;
    title?: string;
    status?: string;
    project?: Ref | null;
    assignee?: Ref | null;
}

export interface WorkItemFilter {
    kind: 'task' | 'supportTicket';
    projectId: string;
    status: TaskStatus | 'all';
    assignedToMe: boolean;
}

export interface WorkItemOption { id: string; name: string }

/** Tasks or tickets of a project, to choose from in a form. */
export const workItemOptionsQuery = (filter: WorkItemFilter | null) => queryOptions({
    queryKey: ['workItems', 'options', filter],
    enabled: filter !== null,
    queryFn: async (): Promise<WorkItemOption[]> => {
        if (!filter) return [];
        const task = filter.kind === 'task';
        const items = await solutions.list<Ref>(task ? TASK_ENTITY : TICKET_ENTITY, {
            project: filter.projectId,
            _fields: 'id,label,number',
            _sortField: task ? 'createdAt' : 'draftTimestamp',
            _sortType: 'desc',
            ...(filter.assignedToMe ? { [task ? 'assignees' : 'assignee']: currentUserId() } : {}),
            ...(task && filter.status !== 'all' ? { status: filter.status } : {}),
        });
        return items.map(item => ({ id: item.id, name: item.label }));
    },
});
