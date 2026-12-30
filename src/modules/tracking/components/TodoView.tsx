import { isTodo } from '@/entities/timeEntries/model';
import { useDashboard } from '../hooks/useDashboard';
import { addTodoToday } from '../state/navigation';
import { EntryItem } from './EntryItem';

/** Every pending To-Do of the month. */
export function TodoView() {
    const { visibleDays, chips, hasLoaded, busy, today } = useDashboard();
    const todos = visibleDays.flatMap(({ entries }) => entries.filter(isTodo));
    return (
        <>
            <div className="card-header d-flex justify-content-between align-items-center">
                <h5 className="card-title mb-0"><i className="bi bi-list-check me-2" />To Do List</h5>
                <button className="btn btn-sm btn-outline-primary" type="button" disabled={busy} onClick={() => void addTodoToday()}>
                    <i className="bi bi-plus-lg me-1" />New To-Do
                </button>
            </div>
            <div className="card-body">
                <ul className="list-group list-group-flush">{todos.map(entry => <EntryItem key={entry.id} entry={entry} today={today} />)}</ul>
                {hasLoaded && todos.length === 0 && (
                    <div className="text-center text-body-secondary p-3">
                        {chips.length ? 'No To-Dos match the active filters.' : 'No To-Dos yet.'}
                    </div>
                )}
            </div>
        </>
    );
}
