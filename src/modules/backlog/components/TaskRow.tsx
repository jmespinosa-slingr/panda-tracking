import { memo } from 'react';
import type { Task } from '@/entities/tasks/model';
import { ReviewBadges, TaskBadges } from './badges';

/** One task in a section. It only redraws when the task changes. */
export const TaskRow = memo(function TaskRow({ task, onOpen }: { task: Task; onOpen: (task: Task) => void }) {
    return (
        <li id={`task-${task.id}`} className={`list-group-item task-row ${task.priority === 'hotfix' ? 'task-row-hotfix' : ''}`}>
            <div className="flex-grow-1 task-row-text">
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className="text-body-secondary small">#{task.number}</span>
                    <button type="button" className="btn btn-link task-title" onClick={() => onOpen(task)}>{task.title}</button>
                    <TaskBadges task={task} />
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2 mt-1 small text-body-secondary">
                    <span><i className="bi bi-person me-1" aria-hidden="true" />{task.assignees?.map(({ label }) => label).join(', ') || 'Unassigned'}</span>
                    {task.package && <span><i className="bi bi-box me-1" aria-hidden="true" />{task.package.label}</span>}
                    {task.labels?.map(label => <span key={label.id} className="badge rounded-pill text-bg-secondary">{label.label}</span>)}
                    <ReviewBadges task={task} />
                </div>
            </div>
            <button type="button" className="btn btn-sm btn-outline-secondary" title="View details" aria-label={`View details of task ${task.number}`} onClick={() => onOpen(task)}>
                <i className="bi bi-eye" aria-hidden="true" />
            </button>
        </li>
    );
});
