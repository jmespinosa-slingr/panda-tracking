import { HOURS_PER_POINT, storyPoints, type Task } from '@/entities/tasks/model';
import { moveTasks } from '../state/actions';
import type { Edit, EditableField } from './FieldEditor';

const FIELDS: { field: EditableField; label: string }[] = [
    { field: 'complexity', label: 'Complexity' },
    { field: 'priority', label: 'Priority' },
    { field: 'assignees', label: 'Assignees' },
    { field: 'labels', label: 'Labels' },
    { field: 'package', label: 'Package' },
];

/** What can be done with the selected tasks. Stays in view while scrolling. */
export function BulkBar({ tasks, onEdit, onClear }: { tasks: readonly Task[]; onEdit: (edit: Edit) => void; onClear: () => void }) {
    if (tasks.length === 0) return null;
    const points = storyPoints(tasks);
    const all = (status: string) => tasks.every(task => task.status === status);
    const move = (status: 'new' | 'toDo') => {
        onClear();
        void moveTasks(tasks, status);
    };
    return (
        <div className="bulk-bar card shadow" role="toolbar" aria-label="Selected tasks">
            <span className="me-2"><strong>{tasks.length} selected</strong> · {points} points · {points * HOURS_PER_POINT}h</span>
            {FIELDS.map(({ field, label }) => (
                <button key={field} type="button" className="btn btn-sm btn-outline-secondary" onClick={event => onEdit({ field, tasks, target: event.currentTarget })}>{label}</button>
            ))}
            {all('new') && <button type="button" className="btn btn-sm btn-primary" onClick={() => move('toDo')}>Move to To Do</button>}
            {all('toDo') && <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => move('new')}>Back to New</button>}
            <button type="button" className="btn-close ms-auto" aria-label="Clear selection" onClick={onClear} />
        </div>
    );
}
