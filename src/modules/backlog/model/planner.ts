import type { Member } from '@/entities/projects/api';
import { isAssignedTo, storyPoints, type Task } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';
import { average, finishedBefore, type Sprint } from './sprints';

/** The least a developer is expected to take in a sprint. */
export const MINIMUM = 20;
const DEVELOPER_ROLES: readonly (string | undefined)[] = ['developer', 'teamLead'];
const AVERAGED = 3;
/** Past this many points from their usual, a developer's load is worth a look. */
const MARGIN = 5;

export interface Person extends Ref { developer: boolean }

export interface Lane {
    person: Person;
    tasks: readonly Task[];
    points: number;
    /** Average of the last finished sprints. */
    usual: number | null;
    /** Points of earlier sprints they still have to finish. */
    pending: number;
}

const byLabel = (a: Ref, b: Ref) => a.label.localeCompare(b.label);

/** Developers first and then anyone else with tasks. The order never depends on points, so nobody moves while planning. */
export function peopleOf(members: readonly Member[], sprints: readonly Sprint[]): Person[] {
    const developers = members.filter(({ role }) => DEVELOPER_ROLES.includes(role)).map(({ id, label }) => ({ id, label, developer: true }));
    const others = new Map<string, Person>();
    for (const { people } of sprints) {
        for (const { person } of people.values()) {
            if (!developers.some(({ id }) => id === person.id)) others.set(person.id, { ...person, developer: false });
        }
    }
    return [...developers.sort(byLabel), ...[...others.values()].sort(byLabel)];
}

const pointsOf = (sprint: Sprint, id: string): number => sprint.people.get(id)?.points ?? 0;

/** The finished sprints that say what is usual for this one. */
export const referenceSprints = (sprints: readonly Sprint[], sprint: Sprint): Sprint[] => finishedBefore(sprints, sprint).slice(0, AVERAGED);

export function usualPoints(reference: readonly Sprint[], person?: string): number | null {
    return reference.length ? Math.round(average(reference.map(sprint => person ? pointsOf(sprint, person) : sprint.points))) : null;
}

/** What each person has in a sprint. Developers always show, even with nothing. */
export function lanesOf(people: readonly Person[], sprints: readonly Sprint[], sprint: Sprint): Lane[] {
    const reference = referenceSprints(sprints, sprint);
    const unfinished = sprints.filter(({ number, finished }) => !finished && number < sprint.number)
        .flatMap(({ items }) => items).filter(({ status }) => status === 'toDo' || status === 'inProgress');
    return people.filter(({ id, developer }) => developer || sprint.people.has(id)).map(person => ({
        person,
        tasks: sprint.items.filter(task => isAssignedTo(task, person.id)),
        points: pointsOf(sprint, person.id),
        usual: usualPoints(reference, person.id),
        pending: storyPoints(unfinished.filter(task => isAssignedTo(task, person.id))),
    }));
}

export interface LoadNote { tone: 'low' | 'high' | 'fine'; text: string }

export function loadNote({ person, points, usual }: Pick<Lane, 'person' | 'points' | 'usual'>): LoadNote | null {
    if (!person.developer) return null;
    if (points < MINIMUM) return { tone: 'low', text: `${MINIMUM - points} below minimum` };
    if (usual !== null && points > Math.max(usual, MINIMUM) + MARGIN) return { tone: 'high', text: `${points - usual} above usual` };
    return { tone: 'fine', text: 'Balanced' };
}

/** Letters the page uses for something else. */
const RESERVED = 'ejkpxzh';

/** A letter for each person, from their own name when one is free. */
export function shortcutsOf(people: readonly Ref[]): Map<string, string> {
    const taken = new Set(RESERVED);
    const result = new Map<string, string>();
    for (const { id, label } of people) {
        const plain = label.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
        const letter = [...plain, ...'abcdefghijklmnopqrstuvwxyz'].find(item => !taken.has(item));
        if (!letter) break;
        taken.add(letter);
        result.set(id, letter);
    }
    return result;
}
