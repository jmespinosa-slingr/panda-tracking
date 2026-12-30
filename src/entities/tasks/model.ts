import type { Ref } from '../types';

export const TASK_ENTITY = 'dev.tasks';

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

export type TaskType = 'feature' | 'bug' | 'other' | 'release';
export type TaskPriority = 'hotfix' | 'high' | 'medium' | 'low';
export type Feedback = 'pending' | 'approved' | 'changesRequested';

/** Story points of each complexity. */
export const STORY_POINTS = { xs: 1, s: 2, m: 3, l: 5, xl: 8, xxl: 13 } as const;
export type Complexity = keyof typeof STORY_POINTS;
export const HOURS_PER_POINT = 4;

/** A task as lists return it. Solutions leaves out empty fields. */
export interface Task {
    id: string;
    number?: number;
    label?: string;
    title?: string;
    status?: string;
    type?: TaskType;
    priority?: TaskPriority | null;
    complexity?: Complexity | null;
    project?: Ref | null;
    package?: Ref | null;
    labels?: Ref[] | null;
    assignees?: Ref[] | null;
    reviewers?: Ref[] | null;
    reviewFeedbacks?: { reviewer?: Ref | null; feedback: Feedback }[] | null;
    /** The release that delivered the task. Only set once it is released. */
    release?: Ref | null;
    /** Only in tasks that are a release. */
    releaseInformation?: { number?: number | null } | null;
    /** Summary of every reviewer's feedback. */
    reviewStatus?: Feedback | null;
}

export interface TaskNote { id?: string; note: string; timestamp?: number; addedBy?: Ref | null }

export interface TaskDetails extends Task {
    /** HTML written by other people. Only show it with `SafeHtml`. */
    description?: string | null;
    notes?: TaskNote[] | null;
}

export const statusName = (status: string | undefined): string =>
    TASK_STATUSES.find(({ value }) => value === status)?.text ?? status ?? '';

export interface Review { reviewer: Ref; feedback: Feedback }

/** What each reviewer answered. Reviewers who haven't are pending. */
export function reviewsOf({ reviewers, reviewFeedbacks }: Task): Review[] {
    const feedbacks = new Map(reviewFeedbacks?.map(({ reviewer, feedback }) => [reviewer?.id, feedback]));
    return (reviewers ?? []).map(reviewer => ({ reviewer, feedback: feedbacks.get(reviewer.id) ?? 'pending' }));
}

export const isRelease = (task: Task): boolean => task.type === 'release';

export const isAssignedTo = (task: Task, userId: string): boolean =>
    task.assignees?.some(({ id }) => id === userId) ?? false;

/** Releases group other tasks, so they have no complexity of their own. */
export const needsComplexity = (task: Task): boolean => !isRelease(task) && !task.complexity;

export const storyPoints = (tasks: readonly Task[]): number =>
    tasks.reduce((sum, { complexity }) => sum + (complexity ? STORY_POINTS[complexity] : 0), 0);
