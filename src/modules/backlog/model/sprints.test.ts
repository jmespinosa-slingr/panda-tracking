import { describe, expect, it } from 'vitest';
import type { Task } from '@/entities/tasks/model';
import { buildSprints, defaultSprint, finishedBefore, releasesOf } from './sprints';

const task = (id: string, status: string, fields: Partial<Task> = {}): Task => ({ id, status, type: 'feature', complexity: 's', ...fields });
const release = (number: number, status: string): Task => ({ id: `r${number}`, status, type: 'release', releaseInformation: { number } });
/** `task:release` for each task, with `-` for the ones without a release. */
const placed = (tasks: Task[]) => {
    const releases = releasesOf(tasks);
    return tasks.filter(({ type }) => type !== 'release').map(({ id }) => `${id}:${releases.get(id)?.id ?? '-'}`).join(' ');
};

describe('release of each task', () => {
    it('separates the sprint in progress from the one in review', () => {
        expect(placed([
            task('new', 'new'), task('todo', 'toDo'), release(8, 'inProgress'), task('doing', 'inProgress'),
            release(7, 'inReview'), task('review', 'inReview'), task('done', 'completed'),
        ])).toBe('new:- todo:r8 doing:r8 review:r7 done:r7');
    });
    it('splits To Do around the card of the planned sprint', () => {
        expect(placed([task('above', 'toDo'), release(9, 'toDo'), task('below', 'toDo'), release(8, 'inProgress'), task('doing', 'inProgress')]))
            .toBe('above:r8 below:r9 doing:r8');
        expect(placed([task('above', 'toDo'), release(9, 'toDo'), release(8, 'inReview')])).toBe('above:r9');
    });
    it('separates several sprints in staging', () => {
        expect(placed([release(23, 'staging'), task('a', 'staging'), release(22, 'staging'), task('b', 'staging')])).toBe('a:r23 b:r22');
    });
    it('uses the sprint in progress while it has nothing further along', () => {
        expect(placed([release(8, 'inProgress'), task('review', 'inReview'), task('done', 'completed')])).toBe('review:r8 done:r8');
    });
    it('ignores releases that are still new', () => {
        expect(placed([release(9, 'new'), task('new', 'new'), task('todo', 'toDo')])).toBe('new:- todo:-');
    });
});

it('adds up each sprint and finds the ones to compare', () => {
    const [ana, leo] = [{ id: 'a', label: 'Ana' }, { id: 'l', label: 'Leo' }];
    const sprints = buildSprints(
        [task('1', 'toDo', { complexity: 'l', assignees: [ana, leo] }), task('2', 'toDo', { complexity: null }), task('3', 'toDo', { assignees: [ana] }), release(8, 'inProgress'), release(7, 'inReview')],
        [release(6, 'released'), task('4', 'released', { complexity: 'm', release: { id: 'r6', label: '' } }), release(5, 'released')],
    );
    expect(sprints.map(({ number, points }) => [number, points])).toEqual([[8, 7], [7, 0], [6, 3], [5, 0]]);
    const current = defaultSprint(sprints)!;
    expect(current).toMatchObject({ number: 8, tasks: 3, unestimated: 1, unassigned: 0 });
    expect([...current.people.values()].map(({ person, points }) => [person.label, points])).toEqual([['Ana', 7], ['Leo', 5]]);
    expect(finishedBefore(sprints, current).map(({ number }) => number)).toEqual([6]);
});
