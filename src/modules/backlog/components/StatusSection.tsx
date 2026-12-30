import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { currentUserId } from '@/api/session';
import { tasksQuery } from '@/entities/tasks/api';
import { statusName, storyPoints, type Task, type TaskStatus } from '@/entities/tasks/model';
import { filterTasks, type FilterKey } from '../model/filters';
import { toggleSection, useBacklogPreferences } from '../state/preferences';
import { TaskRow } from './TaskRow';

/** Drawing every task of a huge backlog would make searching slow. */
const ROW_LIMIT = 200;

interface StatusSectionProps {
    projectId: string;
    status: TaskStatus;
    search: string;
    filters: readonly FilterKey[];
    onOpen: (task: Task) => void;
}

/** A project's tasks in one status, in a section that can be closed. */
export function StatusSection({ projectId, status, search, filters, onOpen }: StatusSectionProps) {
    const { data, isPending, isError, refetch } = useQuery(tasksQuery(projectId, status));
    const open = useBacklogPreferences(state => !state.backlogCollapsed.includes(status));
    const [showAll, setShowAll] = useState(false);
    const tasks = data ? filterTasks(data, search, filters, currentUserId()) : [];
    const rows = showAll ? tasks : tasks.slice(0, ROW_LIMIT);
    const filtered = data !== undefined && tasks.length < data.length;
    const name = statusName(status);
    const listId = `backlog-${status}`;

    return (
        <section className="card shadow-sm mb-3" aria-label={name} aria-busy={isPending}>
            <h2 className="card-header h6 mb-0 p-0">
                <button type="button" className="btn section-toggle" aria-expanded={open} aria-controls={listId} onClick={() => toggleSection(status)}>
                    <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'}`} aria-hidden="true" />
                    <span className="fw-semibold">{name}</span>
                    {data && (
                        <>
                            <span className="badge text-bg-secondary">{filtered ? `${tasks.length} of ${data.length}` : data.length}</span>
                            <span className="ms-auto small text-body-secondary">{storyPoints(tasks)} points</span>
                        </>
                    )}
                </button>
            </h2>
            <div id={listId} hidden={!open}>
                {isError && (
                    <div className="alert alert-warning m-3 py-2 d-flex align-items-center justify-content-between" role="alert">
                        <span>These tasks could not be {data ? 'refreshed' : 'loaded'}.</span>
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => void refetch()}>Retry</button>
                    </div>
                )}
                {isPending && <div className="text-center p-3"><span className="spinner-border spinner-border-sm" role="status" aria-label={`Loading ${name}`} /></div>}
                {open && tasks.length > 0 && (
                    <ul className="list-group list-group-flush">{rows.map(task => <TaskRow key={task.id} task={task} onOpen={onOpen} />)}</ul>
                )}
                {rows.length < tasks.length && (
                    <button type="button" className="btn btn-link w-100" onClick={() => setShowAll(true)}>Show all {tasks.length} tasks</button>
                )}
                {data && tasks.length === 0 && (
                    <p className="text-center text-body-secondary p-3 mb-0">{filtered ? 'No tasks match the current filters.' : 'No tasks.'}</p>
                )}
            </div>
        </section>
    );
}
