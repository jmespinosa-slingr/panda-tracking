import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { projectMembersQuery } from '@/entities/projects/api';
import { releasedTasksQuery } from '@/entities/tasks/api';
import { HOURS_PER_POINT, statusName, type Task } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';
import { average, buildSprints, defaultSprint, finishedBefore, type Sprint } from '../model/sprints';

/** The least a developer is expected to take in a sprint. */
const POINTS_PER_DEVELOPER = 20;
const DEVELOPER_ROLES = ['developer', 'teamLead'];
const COMPARED = 4;
const AVERAGED = 3;

const hours = (points: number): string => `${points * HOURS_PER_POINT}h`;
const pointsOf = (sprint: Sprint, person: Ref): number => sprint.people.get(person.id)?.points ?? 0;

/** Points and hours of a sprint by developer, next to the ones before it. */
export function SprintSummary({ projectId, open }: { projectId: string; open: readonly Task[] }) {
    const released = useQuery(releasedTasksQuery(projectId));
    const { data: members = [] } = useQuery(projectMembersQuery(projectId));
    const [chosen, setChosen] = useState<string | null>(null);
    const sprints = buildSprints(open, released.data ?? []);
    const sprint = sprints.find(({ id }) => id === chosen) ?? defaultSprint(sprints);

    if (!sprint) {
        return released.isPending
            ? <div className="card shadow-sm mb-3 p-3 text-center"><span className="spinner-border spinner-border-sm mx-auto" role="status" aria-label="Loading sprints" /></div>
            : <div className="alert alert-info">This project has no release in To Do or further along, so there is no sprint to add up.</div>;
    }
    const compared = sprints.filter(({ number, tasks }) => number < sprint.number && tasks > 0).slice(0, COMPARED);
    const averaged = finishedBefore(sprints, sprint).slice(0, AVERAGED);
    const developers = members.filter(({ role }) => DEVELOPER_ROLES.includes(role ?? ''));
    const people = new Map<string, Ref>([
        ...developers.map(person => [person.id, person] as const),
        ...[sprint, ...compared].flatMap(({ people: list }) => [...list.values()].map(({ person }) => [person.id, person] as const)),
    ]);
    const rows = [...people.values()].sort((a, b) => pointsOf(sprint, b) - pointsOf(sprint, a) || a.label.localeCompare(b.label));
    const mean = (points: (item: Sprint) => number) => averaged.length ? average(averaged.map(points)).toFixed(1).replace('.0', '') : '–';
    const goal = developers.length * POINTS_PER_DEVELOPER;

    return (
        <section className="card shadow-sm mb-3" aria-label="Sprint summary">
            <div className="card-header d-flex flex-wrap align-items-center gap-2">
                <select className="form-select form-select-sm w-auto fw-semibold" aria-label="Sprint" value={sprint.id} onChange={event => setChosen(event.target.value)}>
                    {sprints.map(({ id, number }) => <option key={id} value={id}>Release {number}</option>)}
                </select>
                <span className="badge text-bg-secondary">{statusName(sprint.status)}</span>
                <span className="small text-body-secondary">{sprint.tasks} tasks</span>
                <span className="ms-auto"><strong>{sprint.points} points</strong> · {hours(sprint.points)}{goal > 0 && <span className="text-body-secondary"> · minimum {goal}</span>}</span>
            </div>
            <div className="table-responsive">
                <table className="table table-sm align-middle mb-0 sprint-table">
                    <thead>
                        <tr>
                            <th scope="col">Developer</th>
                            <th scope="col">Points</th>
                            <th scope="col">Hours</th>
                            {compared.map(({ id, number, finished }) => <th key={id} scope="col" className="text-body-secondary">Release {number}{!finished && ' (open)'}</th>)}
                            <th scope="col" title={averaged.length ? `Releases ${averaged.map(({ number }) => number).join(', ')}` : undefined}>Average{averaged.length > 0 && ` of last ${averaged.length}`}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(person => {
                            const points = pointsOf(sprint, person);
                            const missing = developers.some(({ id }) => id === person.id) ? POINTS_PER_DEVELOPER - points : 0;
                            return (
                                <tr key={person.id}>
                                    <th scope="row" className="fw-normal">{person.label}</th>
                                    <td><strong>{points}</strong>{missing > 0 && <span className="badge text-bg-warning ms-2" title={`The minimum is ${POINTS_PER_DEVELOPER} points per developer`}>{missing} below</span>}</td>
                                    <td>{hours(points)}</td>
                                    {compared.map(item => <td key={item.id} className="text-body-secondary">{pointsOf(item, person)}</td>)}
                                    <td>{mean(item => pointsOf(item, person))}</td>
                                </tr>
                            );
                        })}
                        {sprint.unassigned > 0 && (
                            <tr>
                                <th scope="row" className="fw-normal text-warning-emphasis">Unassigned</th>
                                <td><strong>{sprint.unassigned}</strong></td>
                                <td>{hours(sprint.unassigned)}</td>
                                {compared.map(item => <td key={item.id} className="text-body-secondary">{item.unassigned}</td>)}
                                <td>{mean(item => item.unassigned)}</td>
                            </tr>
                        )}
                    </tbody>
                    <tfoot>
                        <tr>
                            <th scope="row">Total</th>
                            <td><strong>{sprint.points}</strong></td>
                            <td>{hours(sprint.points)}</td>
                            {compared.map(({ id, points }) => <td key={id} className="text-body-secondary">{points}</td>)}
                            <td><strong>{mean(({ points }) => points)}</strong></td>
                        </tr>
                    </tfoot>
                </table>
            </div>
            <div className="card-footer small text-body-secondary d-flex flex-wrap gap-3">
                {sprint.unestimated > 0 && <span className="text-warning-emphasis"><i className="bi bi-exclamation-triangle me-1" aria-hidden="true" />{sprint.unestimated} {sprint.unestimated === 1 ? 'task' : 'tasks'} without complexity, not counted</span>}
                <span>1 point = {HOURS_PER_POINT} hours. A shared task counts for each assignee, but once in the total.</span>
                {released.isPending && <span role="status">Loading past sprints…</span>}
                {released.isError && <span role="alert" className="text-warning-emphasis">Past sprints could not be loaded. <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => void released.refetch()}>Retry</button></span>}
            </div>
        </section>
    );
}
