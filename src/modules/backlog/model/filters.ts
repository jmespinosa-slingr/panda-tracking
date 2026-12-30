import { isAssignedTo, needsComplexity, type Task } from '@/entities/tasks/model';

export const FILTER_LABELS = { myTasks: 'My tasks', missingComplexity: 'Missing complexity', pendingApproval: 'Pending approval' };
export type FilterKey = keyof typeof FILTER_LABELS;

const TESTS: Record<FilterKey, (task: Task, userId: string) => boolean> = {
    myTasks: isAssignedTo,
    missingComplexity: needsComplexity,
    pendingApproval: task => task.status === 'inReview' && task.reviewStatus !== 'approved',
};

function searchText(task: Task): string {
    const refs = [task.package, ...(task.labels ?? []), ...(task.assignees ?? []), ...(task.reviewers ?? [])];
    return [`#${task.number}`, task.title, task.type, task.priority, task.complexity, ...refs.map(ref => ref?.label)].join(' ').toLowerCase();
}

/** Tasks that match every active filter and every word of the search. */
export function filterTasks(tasks: readonly Task[], search: string, filters: readonly FilterKey[], userId: string): Task[] {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return tasks.filter(task => {
        const text = searchText(task);
        return filters.every(key => TESTS[key](task, userId)) && words.every(word => text.includes(word));
    });
}
