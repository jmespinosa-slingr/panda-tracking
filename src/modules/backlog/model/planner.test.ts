import { expect, it } from 'vitest';
import type { Task } from '@/entities/tasks/model';
import { lanesOf, loadNote, peopleOf, shortcutsOf } from './planner';
import { buildSprints, defaultSprint, sprintName } from './sprints';

const [ana, leo, zoe] = [{ id: 'a', label: 'Ana' }, { id: 'l', label: 'Leo' }, { id: 'z', label: 'Zoe' }];
const members = [{ ...leo, role: 'developer' }, { ...ana, role: 'teamLead' }, { id: 'q', label: 'Quinn', role: 'qa' }];
const task = (id: string, status: string, fields: Partial<Task> = {}): Task => ({ id, status, type: 'feature', complexity: 'l', ...fields });
const release = (number: number, status: string): Task => ({ id: `r${number}`, status, type: 'release', releaseInformation: { number } });

it('gives each person their load, what is usual and what they still have to finish', () => {
    const sprints = buildSprints(
        [release(9, 'toDo'), task('1', 'toDo', { assignees: [leo] }), task('2', 'toDo', { assignees: [leo, zoe] }), release(8, 'inProgress'), task('3', 'inProgress', { assignees: [ana] }), task('4', 'inReview', { assignees: [ana] })],
        [release(7, 'released'), task('5', 'released', { complexity: 'xl', assignees: [ana], release: { id: 'r7', label: '' } })],
    );
    const people = peopleOf(members, sprints);
    expect(people.map(({ label }) => label)).toEqual(['Ana', 'Leo', 'Zoe']);
    expect(lanesOf(people, sprints, defaultSprint(sprints)!).map(({ person, points, usual, pending, tasks }) => [person.label, points, usual, pending, tasks.length]))
        .toEqual([['Ana', 0, 8, 5, 0], ['Leo', 10, 0, 0, 2], ['Zoe', 5, 0, 0, 1]]);
});

it('has a sprint to plan when the board has no release card', () => {
    const sprints = buildSprints([task('0', 'new'), task('1', 'toDo')], [release(7, 'released'), task('5', 'released', { release: { id: 'r7', label: '' } })]);
    expect(sprints.map(sprint => [sprintName(sprint), sprint.points])).toEqual([['No release yet', 5], ['Release 7', 5]]);
    expect(sprintName(defaultSprint(sprints)!)).toBe('No release yet');
});

it('warns about loads below the minimum or well above the usual', () => {
    const note = (points: number, usual: number | null, developer = true) => loadNote({ person: { ...ana, developer }, points, usual })?.text;
    expect([note(12, 30), note(20, null), note(34, 30), note(36, 30), note(26, 10), note(3, 1, false)])
        .toEqual(['8 below minimum', 'Balanced', 'Balanced', '6 above usual', '16 above usual', undefined]);
});

it('gives each person a free letter', () => {
    const letters = shortcutsOf(['Ana', 'Álvaro', 'Kim', 'Zak', 'Ana'].map((label, index) => ({ id: String(index), label })));
    expect([...letters.values()]).toEqual(['a', 'l', 'i', 'b', 'n']);
});
