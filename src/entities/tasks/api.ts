import { queryOptions } from '@tanstack/react-query';
import { solutions } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { TASK_ENTITY, type Task, type TaskDetails, type TaskStatus } from './model';

/** Leaves out descriptions and notes, which can be long and are only shown one task at a time. */
const LIST_FIELDS = 'id,number,label,title,type,status,priority,complexity,project,package,labels,assignees,reviewers,reviewFeedbacks,reviewStatus';

/** A project's tasks in one status, in backlog order. */
export const tasksQuery = (projectId: string, status: TaskStatus) => queryOptions({
    queryKey: ['tasks', 'list', projectId, status],
    queryFn: () => solutions.list<Task>(TASK_ENTITY, {
        project: projectId, status, _fields: LIST_FIELDS, _sortField: 'rank', _sortType: 'asc',
    }),
});

export const taskQuery = (id: string | null) => queryOptions({
    queryKey: ['tasks', 'details', id],
    enabled: id !== null,
    queryFn: () => solutions.get<TaskDetails>(`/data/${TASK_ENTITY}/${id}`),
});

export const reloadTasks = (): Promise<void> => queryClient.invalidateQueries({ queryKey: ['tasks'] });
