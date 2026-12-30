import { queryOptions } from '@tanstack/react-query';
import { solutions } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import type { Ref } from '../types';
import { TASK_ENTITY, type Complexity, type Task, type TaskDetails, type TaskPriority } from './model';

/** Leaves out descriptions and notes, which can be long and are only shown one task at a time. */
const LIST_FIELDS = 'id,number,label,title,type,status,priority,complexity,project,package,labels,assignees,reviewers,reviewFeedbacks,reviewStatus,releaseInformation';

/** Every task of a project that isn't released yet, in the order of the board in Solutions. */
export const openTasksQuery = (projectId: string) => queryOptions({
    queryKey: ['tasks', 'open', projectId],
    queryFn: () => solutions.list<Task>(TASK_ENTITY, {
        project: projectId, status: 'new,toDo,inProgress,inReview,completed,staging', _fields: LIST_FIELDS, _sortField: 'rank', _sortType: 'asc',
    }),
});

/** Released tasks, with only what is needed to add them up. */
export const releasedTasksQuery = (projectId: string) => queryOptions({
    queryKey: ['tasks', 'released', projectId],
    staleTime: 5 * 60_000,
    queryFn: () => solutions.list<Task>(TASK_ENTITY, {
        project: projectId, status: 'released', _fields: 'id,type,status,title,complexity,assignees,release,releaseInformation', _sortField: 'rank', _sortType: 'asc',
    }),
});

export const taskQuery = (id: string | null) => queryOptions({
    queryKey: ['tasks', 'details', id],
    enabled: id !== null,
    queryFn: () => solutions.get<TaskDetails>(`/data/${TASK_ENTITY}/${id}`),
});

const optionsQuery = (entity: 'dev.packages' | 'dev.labels', projectId: string) => queryOptions({
    queryKey: ['taskOptions', entity, projectId],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Ref[]> => {
        const items = await solutions.list<Ref>(entity, { project: projectId });
        return items.map(({ id, label }) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label));
    },
});
export const packagesQuery = (projectId: string) => optionsQuery('dev.packages', projectId);
export const labelsQuery = (projectId: string) => optionsQuery('dev.labels', projectId);

export const reloadTasks = (): Promise<void> => queryClient.invalidateQueries({ queryKey: ['tasks'] });
/** Only the board, which is quicker: released tasks don't change while planning. */
export const reloadOpenTasks = (): Promise<void> => queryClient.invalidateQueries({ queryKey: ['tasks', 'open'] });

export type TaskChange =
    | { field: 'complexity'; value: Complexity | null }
    | { field: 'priority'; value: TaskPriority | null }
    | { field: 'package'; value: Ref | null }
    | { field: 'labels' | 'assignees'; add: Ref[]; remove: string[] };

const mergeRefs = (current: readonly Ref[] | null | undefined, add: readonly Ref[], remove: readonly string[]): Ref[] => {
    const kept = (current ?? []).filter(({ id }) => !remove.includes(id));
    return [...kept, ...add.filter(({ id }) => !kept.some(item => item.id === id))];
};

function patchTask(id: string, change: (task: Task) => Task): void {
    queryClient.setQueriesData<Task[]>({ queryKey: ['tasks', 'open'] }, tasks => tasks?.map(task => task.id === id ? change(task) : task));
}

/** A task as the lists show it now. */
const listedTask = (id: string): Task | undefined =>
    queryClient.getQueriesData<Task[]>({ queryKey: ['tasks', 'open'] }).flatMap(([, tasks]) => tasks ?? []).find(task => task.id === id);

const applyChange = (task: Task, change: TaskChange): Task => 'add' in change
    ? { ...task, [change.field]: mergeRefs(task[change.field], change.add, change.remove) }
    : { ...task, [change.field]: change.value };

/** Changes one field of a task. The lists show it right away, and undo it if Solutions rejects it. */
export async function changeTask(task: Task, change: TaskChange): Promise<void> {
    const { field } = change;
    const path = `/data/${TASK_ENTITY}/${task.id}`;
    // A list answered before this change was saved would bring the old value back.
    await queryClient.cancelQueries({ queryKey: ['tasks', 'open'] });
    const before = listedTask(task.id) ?? task;
    patchTask(task.id, current => applyChange(current, change));
    try {
        if ('add' in change) {
            // Solutions replaces the whole list, so start from what it has now to keep other people's changes.
            const current = await solutions.get<Task>(path);
            const next = mergeRefs(current[field as typeof change.field], change.add, change.remove);
            await solutions.put(path, { [field]: next.map(({ id }) => id) });
            patchTask(task.id, item => ({ ...item, [field]: next }));
        } else {
            const { value } = change;
            await solutions.put(path, { [field]: value && typeof value === 'object' ? value.id : value });
        }
    } catch (error) {
        patchTask(task.id, current => ({ ...current, [field]: before[field] }));
        throw error;
    }
    void queryClient.invalidateQueries({ queryKey: ['tasks', 'details', task.id] });
}

/** Runs one of the actions that move a task. The lists show the result right away, and undo it if Solutions rejects it. */
async function moveTask(task: Task, action: 'readyForDevelopment' | 'backToNew', body: object | undefined, result: Partial<Task>): Promise<void> {
    await queryClient.cancelQueries({ queryKey: ['tasks', 'open'] });
    const { status, assignees } = listedTask(task.id) ?? task;
    patchTask(task.id, current => ({ ...current, ...result }));
    try {
        await solutions.put(`/data/${TASK_ENTITY}/${task.id}/${action}`, body);
    } catch (error) {
        patchTask(task.id, current => ({ ...current, status, assignees }));
        throw error;
    }
    void queryClient.invalidateQueries({ queryKey: ['tasks', 'details', task.id] });
}

/** Moves a task from New to To Do, for these people and nobody else. */
export const planTask = (task: Task, assignees: Ref[]): Promise<void> =>
    moveTask(task, 'readyForDevelopment', { assignees: assignees.map(({ id }) => id) }, { status: 'toDo', assignees });

/** Moves a task back to New. It keeps its assignees. */
export const unplanTask = (task: Task): Promise<void> => moveTask(task, 'backToNew', undefined, { status: 'new' });

/** Someone else saved the description after it was opened here. */
export class DescriptionChangedError extends Error {
    override name = 'DescriptionChangedError';
}

/** Saves a description unless it is no longer the one that was edited. */
export async function saveDescription(id: string, html: string, edited: string): Promise<void> {
    const path = `/data/${TASK_ENTITY}/${id}`;
    const current = await solutions.get<TaskDetails>(path);
    if ((current.description ?? '') !== edited) throw new DescriptionChangedError();
    await solutions.put(path, { description: html });
    queryClient.setQueryData<TaskDetails>(['tasks', 'details', id], details => details && { ...details, description: html });
}
