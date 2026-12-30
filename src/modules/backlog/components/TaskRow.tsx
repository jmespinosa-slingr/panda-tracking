import { memo } from 'react';
import { statusName, STORY_POINTS, type Task } from '@/entities/tasks/model';
import type { Edit } from './FieldEditor';

export interface RowActions {
    onOpen: (task: Task) => void;
    onSelect: (task: Task, selected: boolean) => void;
    onEdit: (edit: Edit) => void;
    /** Starts dragging it, with the rest of the selection when it is part of it. */
    onDrag: (task: Task, from?: string) => void;
}

interface TaskRowProps extends RowActions {
    task: Task;
    /** The person whose list it is in. */
    person?: string;
    /** Only backlog tasks can be selected. */
    selected?: boolean;
    current: boolean;
    open: boolean;
}

/** One task in one line. It only redraws when something about it changes. */
export const TaskRow = memo(function TaskRow({ task, person, selected, current, open, onOpen, onSelect, onEdit, onDrag }: TaskRowProps) {
    const { number, title, priority, complexity, status, assignees } = task;
    const shared = person !== undefined && (assignees?.length ?? 0) > 1;
    const names = assignees?.map(({ label }) => label).join(', ');
    const firstNames = assignees?.map(({ label }) => label.split(' ')[0]).join(', ');
    return (
        <li
            className={`plan-row ${selected ? 'selected' : ''} ${current ? 'current' : ''} ${open ? 'open' : ''}`}
            data-task={task.id}
            draggable
            onDragStart={event => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', `#${number} ${title}`);
                onDrag(task, person);
            }}
        >
            {selected !== undefined && <input type="checkbox" className="form-check-input mt-0" aria-label={`Select task ${number}`} checked={selected} onChange={event => onSelect(task, event.target.checked)} />}
            <span className={`priority-mark ${priority ?? ''}`} role="img" aria-label={priority ? `${priority} priority` : 'No priority'} title={priority ? `${priority} priority` : 'No priority'} />
            <button type="button" className="plan-row-title" title={title} aria-expanded={open} onClick={() => onOpen(task)}>
                <span className="text-body-secondary small">#{number}</span>{' '}{title}
            </button>
            {person === undefined && names && <span className="plan-row-note" title={names}>{firstNames}</span>}
            {shared && <i className="bi bi-people text-body-secondary" role="img" aria-label={`Shared: ${names}`} title={`Shared: ${names}`} />}
            {status !== 'new' && status !== 'toDo' && <span className="plan-row-note">{statusName(status)}</span>}
            <button
                type="button"
                className={`size-chip ${complexity ? '' : 'missing'}`}
                aria-label={`Change complexity of task ${number}`}
                title={complexity ? `${STORY_POINTS[complexity]} points` : 'Not estimated'}
                onClick={event => onEdit({ field: 'complexity', tasks: [task], target: event.currentTarget })}
            >
                {complexity?.toUpperCase() ?? '?'}
            </button>
        </li>
    );
});
