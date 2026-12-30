import { HOURS_PER_POINT, storyPoints, type Task } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';
import type { Edit, EditableField } from './FieldEditor';

const FIELDS: { field: EditableField; label: string }[] = [
    { field: 'complexity', label: 'Complexity' },
    { field: 'priority', label: 'Priority' },
    { field: 'labels', label: 'Labels' },
    { field: 'package', label: 'Package' },
];

interface BulkBarProps {
    tasks: readonly Task[];
    people: readonly Ref[];
    onEdit: (edit: Edit) => void;
    onGive: (person: Ref | null) => void;
    onClear: () => void;
}

/** What can be done with the selected tasks. */
export function BulkBar({ tasks, people, onEdit, onGive, onClear }: BulkBarProps) {
    if (tasks.length === 0) return null;
    const points = storyPoints(tasks);
    return (
        <div className="bulk-bar shadow" role="toolbar" aria-label="Selected tasks">
            <span className="text-nowrap"><strong>{tasks.length} selected</strong> · {points} points · {points * HOURS_PER_POINT}h</span>
            <span className="vr" />
            {FIELDS.map(({ field, label }) => (
                <button key={field} type="button" className="btn btn-sm btn-outline-secondary" onClick={event => onEdit({ field, tasks, target: event.currentTarget })}>{label}</button>
            ))}
            <span className="vr" />
            <span className="small text-body-secondary">Drag them, or give to</span>
            <select className="form-select form-select-sm w-auto" aria-label="Give the selected tasks to" value="" onChange={event => onGive(people.find(({ id }) => id === event.target.value) ?? null)}>
                <option value="" disabled>Choose…</option>
                {people.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                <option value="nobody">Nobody yet</option>
            </select>
            <button type="button" className="btn-close ms-auto" aria-label="Clear selection" onClick={onClear} />
        </div>
    );
}
