import type { TaskStatus } from '@/entities/tasks/model';
import type { FilterKey } from './filters';

export type BacklogTab = 'planning' | 'development';

/** The statuses each tab loads and the filters that make sense for them. */
export const TABS: Record<BacklogTab, { label: string; statuses: TaskStatus[]; filters: FilterKey[] }> = {
    planning: { label: 'Planning', statuses: ['new', 'toDo'], filters: ['myTasks', 'missingComplexity'] },
    development: { label: 'Development', statuses: ['toDo', 'inProgress', 'inReview'], filters: ['myTasks', 'missingComplexity', 'pendingApproval'] },
};
export const TAB_KEYS = Object.keys(TABS) as BacklogTab[];
