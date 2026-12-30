import { useState } from 'react';
import { isRelease, statusName, storyPoints, type Task, type TaskStatus } from '@/entities/tasks/model';
import { releaseNumber } from '../model/sprints';
import { toggleSection, useBacklogPreferences } from '../state/preferences';
import type { Edit } from './FieldEditor';
import { TaskRow } from './TaskRow';

/** Drawing every task of a huge backlog would make searching slow. */
const ROW_LIMIT = 200;

interface StatusSectionProps {
    status: TaskStatus;
    /** Tasks that match the search and filters. */
    tasks: readonly Task[];
    /** How many there are without them. */
    total: number;
    releases: ReadonlyMap<string, Task>;
    selected: ReadonlySet<string>;
    onSelect: (ids: string[], selected: boolean) => void;
    onOpen: (task: Task) => void;
    onEdit: (edit: Edit) => void;
}

/** A project's tasks in one status, in a section that can be closed. */
export function StatusSection({ status, tasks, total, releases, selected, onSelect, onOpen, onEdit }: StatusSectionProps) {
    const open = useBacklogPreferences(state => !state.backlogCollapsed.includes(status));
    const [showAll, setShowAll] = useState(false);
    const rows = showAll ? tasks : tasks.slice(0, ROW_LIMIT);
    const selectable = tasks.filter(task => !isRelease(task)).map(({ id }) => id);
    const chosen = selectable.filter(id => selected.has(id)).length;
    const name = statusName(status);
    const listId = `backlog-${status}`;

    return (
        <section className="card shadow-sm mb-3" aria-label={name}>
            <div className="card-header d-flex align-items-center p-0 ps-3">
                <input
                    type="checkbox"
                    className="form-check-input mt-0"
                    aria-label={`Select every task in ${name}`}
                    disabled={selectable.length === 0}
                    checked={chosen > 0 && chosen === selectable.length}
                    ref={input => { if (input) input.indeterminate = chosen > 0 && chosen < selectable.length; }}
                    onChange={event => onSelect(selectable, event.target.checked)}
                />
                <h2 className="h6 mb-0 flex-grow-1">
                    <button type="button" className="btn section-toggle" aria-expanded={open} aria-controls={listId} onClick={() => toggleSection(status)}>
                        <span className="fw-semibold">{name}</span>
                        <span className="badge text-bg-secondary">{tasks.length < total ? `${tasks.length} of ${total}` : total}</span>
                        <span className="ms-auto small text-body-secondary">{storyPoints(tasks)} points</span>
                        <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'}`} aria-hidden="true" />
                    </button>
                </h2>
            </div>
            <div id={listId} hidden={!open}>
                {open && rows.length > 0 && (
                    <ul className="list-group list-group-flush">
                        {rows.map(task => {
                            const release = releases.get(task.id);
                            return <TaskRow key={task.id} task={task} release={release && releaseNumber(release)} selected={selected.has(task.id)} onSelect={onSelect} onOpen={onOpen} onEdit={onEdit} />;
                        })}
                    </ul>
                )}
                {rows.length < tasks.length && (
                    <button type="button" className="btn btn-link w-100" onClick={() => setShowAll(true)}>Show all {tasks.length} tasks</button>
                )}
                {tasks.length === 0 && <p className="text-center text-body-secondary p-3 mb-0">{total > 0 ? 'No tasks match the current filters.' : 'No tasks.'}</p>}
            </div>
        </section>
    );
}
