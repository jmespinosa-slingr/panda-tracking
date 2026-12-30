import { memo, type ReactNode } from 'react';
import type { Task } from '@/entities/tasks/model';
import { complexityLabel, MISSING, PLAIN, PRIORITY_COLORS, ReviewBadges } from './badges';
import type { Edit, EditableField } from './FieldEditor';

interface TaskRowProps {
    task: Task;
    /** Number of the release the task belongs to. */
    release: number | undefined;
    selected: boolean;
    onSelect: (ids: string[], selected: boolean) => void;
    onOpen: (task: Task) => void;
    onEdit: (edit: Edit) => void;
}

/** One task in a section, with its fields as buttons that change them. It only redraws when the task changes. */
export const TaskRow = memo(function TaskRow({ task, release, selected, onSelect, onOpen, onEdit }: TaskRowProps) {
    const title = <button type="button" className="btn btn-link task-title" onClick={() => onOpen(task)}>{task.title}</button>;
    if (task.type === 'release') {
        return (
            <li id={`task-${task.id}`} className="list-group-item task-row task-row-release">
                <i className="bi bi-flag-fill text-primary" aria-hidden="true" />
                <div className="d-flex flex-wrap align-items-center gap-2"><span className="text-body-secondary small">#{task.number}</span>{title}</div>
            </li>
        );
    }
    const field = (name: EditableField, className: string, content: ReactNode) => (
        <button type="button" className={`task-field ${className}`} aria-label={`Change ${name} of task ${task.number}`} title={`Change ${name}`} onClick={event => onEdit({ field: name, tasks: [task], target: event.currentTarget })}>{content}</button>
    );
    const names = task.assignees?.map(({ label }) => label).join(', ');
    return (
        <li id={`task-${task.id}`} className={`list-group-item task-row ${task.priority === 'hotfix' ? 'task-row-hotfix' : ''} ${selected ? 'task-row-selected' : ''}`}>
            <input type="checkbox" className="form-check-input" aria-label={`Select task ${task.number}`} checked={selected} onChange={event => onSelect([task.id], event.target.checked)} />
            <div className="flex-grow-1 task-row-text">
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className="text-body-secondary small">#{task.number}</span>
                    {title}
                    {task.type && <span className={`badge ${PLAIN}`}>{task.type}</span>}
                    {release !== undefined && <span className="badge text-primary-emphasis bg-primary-subtle">Release {release}</span>}
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2 mt-1 small">
                    {field('assignees', 'text-body-secondary', <><i className="bi bi-person me-1" aria-hidden="true" />{names || 'Unassigned'}</>)}
                    {field('package', 'text-body-secondary', <><i className="bi bi-box me-1" aria-hidden="true" />{task.package?.label ?? 'No package'}</>)}
                    {field('labels', 'text-body-secondary d-inline-flex flex-wrap gap-1', task.labels?.length
                        ? task.labels.map(label => <span key={label.id} className="badge rounded-pill text-bg-secondary">{label.label}</span>)
                        : <span><i className="bi bi-tag me-1" aria-hidden="true" />No labels</span>)}
                    <ReviewBadges task={task} />
                </div>
            </div>
            <div className="task-row-size">
                {field('priority', `badge ${task.priority ? PRIORITY_COLORS[task.priority] : PLAIN}`, task.priority ?? 'No priority')}
                {field('complexity', `badge ${task.complexity ? PLAIN : MISSING}`, task.complexity ? complexityLabel(task.complexity) : 'Estimate')}
            </div>
        </li>
    );
});
