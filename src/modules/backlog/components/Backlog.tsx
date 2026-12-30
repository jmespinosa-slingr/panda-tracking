import { useState, type RefObject } from 'react';
import type { Task } from '@/entities/tasks/model';
import { FILTER_KEYS, FILTER_LABELS, type FilterKey } from '../model/filters';
import { BACKLOG, dragOver, useDrag } from '../state/drag';
import { TaskRow, type RowActions } from './TaskRow';

/** Drawing every task of a huge backlog would make searching slow. */
const ROW_LIMIT = 200;

interface BacklogProps {
    /** Tasks that match the search and filters. */
    tasks: readonly Task[];
    total: number;
    search: string;
    searchBox: RefObject<HTMLInputElement | null>;
    filters: readonly FilterKey[];
    selected: ReadonlySet<string>;
    current: string | undefined;
    open: string | undefined;
    actions: RowActions;
    onSearch: (text: string) => void;
    onFilter: (key: FilterKey) => void;
    onSelectAll: (selected: boolean) => void;
    onDrop: () => void;
}

/** New tasks, waiting to be estimated and given to someone. */
export function Backlog({ tasks, total, search, searchBox, filters, selected, current, open, actions, onSearch, onFilter, onSelectAll, onDrop }: BacklogProps) {
    const [showAll, setShowAll] = useState(false);
    const over = useDrag(drag => drag.over === BACKLOG && drag.from !== undefined);
    const rows = showAll ? tasks : tasks.slice(0, ROW_LIMIT);
    const chosen = tasks.filter(({ id }) => selected.has(id)).length;
    return (
        <section
            className={`planner-column ${over ? 'drop-target' : ''}`}
            aria-label="Backlog"
            onDragOver={event => { if (useDrag.getState().tasks.length) { event.preventDefault(); dragOver(BACKLOG); } }}
            onDrop={event => { event.preventDefault(); onDrop(); }}
        >
            <div className="planner-head">
                <input
                    type="checkbox"
                    className="form-check-input mt-0"
                    aria-label="Select every task in the backlog"
                    disabled={tasks.length === 0}
                    checked={chosen > 0 && chosen === tasks.length}
                    ref={input => { if (input) input.indeterminate = chosen > 0 && chosen < tasks.length; }}
                    onChange={event => onSelectAll(event.target.checked)}
                />
                <h2 className="h6 mb-0">Backlog</h2>
                <span className="badge text-bg-secondary">{tasks.length < total ? `${tasks.length} of ${total}` : total}</span>
                <input ref={searchBox} type="search" className="form-control form-control-sm planner-search" aria-label="Search the backlog" placeholder="Search title, number, package, label…" value={search} onChange={event => onSearch(event.target.value)} />
                <div className="d-flex flex-wrap gap-1 w-100">
                    {FILTER_KEYS.map(key => (
                        <button key={key} type="button" className={`btn btn-sm py-0 ${filters.includes(key) ? 'btn-secondary' : 'btn-outline-secondary'}`} aria-pressed={filters.includes(key)} onClick={() => onFilter(key)}>{FILTER_LABELS[key]}</button>
                    ))}
                </div>
            </div>
            <div className="planner-scroll">
                <ul className="plan-rows">
                    {rows.map(task => <TaskRow key={task.id} task={task} selected={selected.has(task.id)} current={current === task.id} open={open === task.id} {...actions} />)}
                </ul>
                {rows.length < tasks.length && <button type="button" className="btn btn-link w-100" onClick={() => setShowAll(true)}>Show all {tasks.length} tasks</button>}
                {tasks.length === 0 && <p className="text-center text-body-secondary p-3 mb-0">{total > 0 ? 'No tasks match the search and filters.' : 'The backlog is empty.'}</p>}
            </div>
        </section>
    );
}
