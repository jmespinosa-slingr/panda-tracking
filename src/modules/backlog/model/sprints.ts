import { isRelease, needsComplexity, storyPoints, TASK_STATUSES, type Task } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';

const STAGES: readonly string[] = TASK_STATUSES.map(({ value }) => value);
const stageOf = (task: Task): number => STAGES.indexOf(task.status ?? '');
const FINISHED: readonly string[] = ['completed', 'staging', 'released'];

export const releaseNumber = (release: Task): number =>
    release.releaseInformation?.number ?? Number(/\d+/.exec(release.title ?? '')?.[0] ?? 0);

/**
 * The release each unreleased task belongs to. Solutions only links them once released; until then,
 * what tells is the board: a release card moves through the statuses like any other task, and its tasks
 * are below it. `tasks` must be in board order.
 */
export function releasesOf(tasks: readonly Task[]): Map<string, Task> {
    const cards = tasks.filter(task => isRelease(task) && stageOf(task) > 0);
    /** The card in the closest status, looking towards the start or the end of the path. */
    const closest = (stage: number, step: 1 | -1): Task | undefined => {
        for (let i = stage + step; i > 0 && i < STAGES.length; i += step) {
            const card = cards.find(item => stageOf(item) === i);
            if (card) return card;
        }
        return undefined;
    };
    const lastCard = new Map<number, Task>();
    const result = new Map<string, Task>();
    for (const task of tasks) {
        const stage = stageOf(task);
        if (stage < 1) continue;
        if (isRelease(task)) {
            lastCard.set(stage, task);
            continue;
        }
        const own = cards.find(card => stageOf(card) === stage);
        const release = lastCard.get(stage) ?? (task.status === 'toDo'
            // Above the planned sprint's card is what the sprint in progress still has to do.
            ? cards.find(card => card.status === 'inProgress') ?? own
            : own ?? closest(stage, -1) ?? closest(stage, 1));
        if (release) result.set(task.id, release);
    }
    return result;
}

export interface Sprint {
    id: string;
    number: number;
    finished: boolean;
    status: string;
    tasks: number;
    items: readonly Task[];
    /** Each task counts once. */
    points: number;
    unestimated: number;
    unassigned: number;
    /** Points by person. A shared task counts in full for each of its assignees. */
    people: Map<string, { person: Ref; points: number }>;
}

function summarize(release: Task, tasks: readonly Task[]): Sprint {
    const people: Sprint['people'] = new Map();
    for (const task of tasks) {
        for (const person of task.assignees ?? []) {
            people.set(person.id, { person, points: (people.get(person.id)?.points ?? 0) + storyPoints([task]) });
        }
    }
    return {
        id: release.id,
        number: releaseNumber(release),
        status: release.status ?? '',
        finished: FINISHED.includes(release.status ?? ''),
        tasks: tasks.length,
        items: tasks,
        points: storyPoints(tasks),
        unestimated: tasks.filter(needsComplexity).length,
        unassigned: storyPoints(tasks.filter(task => !task.assignees?.length)),
        people,
    };
}

/** Every sprint that has started or is planned, newest first. */
export function buildSprints(open: readonly Task[], released: readonly Task[]): Sprint[] {
    const releases = releasesOf(open);
    const groups = new Map<string, Task[]>();
    const add = (id: string | undefined, task: Task) => {
        if (id) groups.set(id, [...(groups.get(id) ?? []), task]);
    };
    for (const task of open) add(releases.get(task.id)?.id, task);
    for (const task of released) if (!isRelease(task)) add(task.release?.id, task);
    const sprints = [...open, ...released]
        .filter(task => isRelease(task) && stageOf(task) > 0)
        .map(release => summarize(release, groups.get(release.id) ?? []));
    // Without a card on the board, what is already in To Do or further along still has to be somewhere.
    if (!open.some(task => isRelease(task) && stageOf(task) > 0)) sprints.push(summarize(UNNAMED, open.filter(task => stageOf(task) > 0)));
    return sprints.sort((a, b) => b.number - a.number);
}

/** Stands for the next sprint while the project has no release card on the board. */
const UNNAMED: Task = { id: 'unnamed', type: 'release', status: 'toDo', releaseInformation: { number: Infinity } };
export const sprintName = ({ number }: Sprint): string => Number.isFinite(number) ? `Release ${number}` : 'No release yet';

/** The sprint to plan: the one waiting in To Do or, without one, the one in progress. */
export const defaultSprint = (sprints: readonly Sprint[]): Sprint | undefined =>
    sprints.find(({ status }) => status === 'toDo') ?? sprints.find(({ status }) => status === 'inProgress') ?? sprints[0];

/** Finished sprints before one, newest first. Empty ones are skipped: they say nothing about velocity. */
export const finishedBefore = (sprints: readonly Sprint[], sprint: Sprint): Sprint[] =>
    sprints.filter(item => item.finished && item.number < sprint.number && item.tasks > 0);

export const average = (values: readonly number[]): number =>
    values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
