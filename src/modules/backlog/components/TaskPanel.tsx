import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import OverlayTrigger from 'react-bootstrap/OverlayTrigger';
import Tooltip from 'react-bootstrap/Tooltip';
import { taskQuery } from '@/entities/tasks/api';
import { HOURS_PER_POINT, statusName, STORY_POINTS, type Complexity, type Task, type TaskNote, type TaskPriority } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';
import { AppModal } from '@/shared/ui/AppModal';
import { CheckField } from '@/shared/ui/CheckField';
import { SafeHtml } from '@/shared/ui/SafeHtml';
import { changeTasks, giveTasks, returnTasks } from '../state/actions';
import { drafts } from '../state/drafts';
import { setBacklogPreferences, useBacklogPreferences } from '../state/preferences';
import { PRIORITIES, PriorityMark, ReviewBadges } from './badges';
import type { Edit } from './FieldEditor';

// The editor is large and only some visits need it.
const DescriptionEditor = lazy(() => import('./DescriptionEditor'));
const SIZES = Object.keys(STORY_POINTS) as Complexity[];

function Notes({ notes }: { notes: readonly TaskNote[] }) {
    const newestFirst = useBacklogPreferences(state => state.notesNewestFirst);
    const sorted = notes.toSorted((a, b) => ((a.timestamp ?? 0) - (b.timestamp ?? 0)) * (newestFirst ? -1 : 1));
    return (
        <div>
            <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="panel-label mb-0">Notes ({notes.length})</h3>
                <CheckField id="notesNewestFirst" isSwitch label="Newest first" labelClassName="small" checked={newestFirst} onChange={value => setBacklogPreferences({ notesNewestFirst: value })} />
            </div>
            <ul className="list-group">
                {sorted.map((note, index) => (
                    <li key={note.id ?? index} className="list-group-item">
                        <div className="small text-body-secondary mb-1">{note.addedBy?.label ?? 'Unknown'}{note.timestamp ? ` · ${new Date(note.timestamp).toLocaleString()}` : ''}</div>
                        <SafeHtml html={note.note} />
                    </li>
                ))}
            </ul>
        </div>
    );
}

function Description({ task }: { task: Task }) {
    const { data: details, isError, refetch } = useQuery(taskQuery(task.id));
    const [editing, setEditing] = useState(false);
    if (!details) {
        return isError ? (
            <div className="alert alert-warning py-2 d-flex align-items-center justify-content-between mb-0" role="alert">
                <span>The description could not be loaded.</span>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => void refetch()}>Retry</button>
            </div>
        ) : <div className="text-center p-3"><span className="spinner-border spinner-border-sm" role="status" aria-label="Loading task" /></div>;
    }
    const { description, notes } = details;
    return (
        <>
            <div>
                <div className="d-flex align-items-center gap-2 mb-1">
                    <h3 className="panel-label mb-0">Description</h3>
                    {!editing && drafts.has(task.id) && <span className="badge text-bg-warning">Unsaved changes</span>}
                    <button type="button" className="btn btn-sm btn-link ms-auto p-0" onClick={() => setEditing(true)}>Edit in Markdown</button>
                </div>
                {description ? <SafeHtml html={description} /> : <p className="text-body-secondary mb-0">No description.</p>}
            </div>
            {notes && notes.length > 0 && <Notes notes={notes} />}
            <DescriptionModal task={task} html={description ?? ''} show={editing} onClose={() => setEditing(false)} />
        </>
    );
}

function DescriptionModal({ task, html, show, onClose }: { task: Task; html: string; show: boolean; onClose: () => void }) {
    const vimKeys = useBacklogPreferences(state => state.vimKeys);
    // In Vim, Escape leaves insert mode.
    return (
        <AppModal id="descriptionModal" size="xl" centered show={show} onHide={onClose} keyboard={!vimKeys} title={<>#{task.number} {task.title}</>}>
            <Suspense fallback={<div className="modal-body text-center p-5"><span className="spinner-border" role="status" aria-label="Loading editor" /></div>}>
                <DescriptionEditor taskId={task.id} html={html} onClose={onClose} />
            </Suspense>
        </AppModal>
    );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
    return <button type="button" className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={active} onClick={onClick}>{children}</button>;
}

interface TaskPanelProps {
    task: Task;
    /** Who can have it: the developers, and anyone else in the sprint. */
    people: readonly Ref[];
    shortcuts: boolean;
    onGive: (tasks: readonly Task[], person: Ref | null) => void;
    onEdit: (edit: Edit) => void;
    onStep: (step: 1 | -1) => void;
    onClose: () => void;
}

/** Everything about a task, next to the board so the totals stay in view. */
export function TaskPanel({ task, people, shortcuts, onGive, onEdit, onStep, onClose }: TaskPanelProps) {
    const backlog = task.status === 'new';
    const assignees = task.assignees ?? [];
    const listed = [...people, ...assignees.filter(({ id }) => !people.some(person => person.id === id))];
    const toggle = (person: Ref) => {
        if (backlog) onGive([task], person);
        else if (assignees.some(({ id }) => id === person.id)) void changeTasks([task], { field: 'assignees', add: [], remove: [person.id] });
        else void giveTasks([task], person);
    };
    return (
        <aside className="planner-column" aria-label={`Task ${task.number}`}>
            <div className="planner-head flex-nowrap">
                <span className="text-body-secondary">#{task.number}</span>
                <span className="badge text-bg-secondary">{statusName(task.status)}</span>
                {task.type && <span className="badge bg-body-tertiary text-body border">{task.type}</span>}
                <button type="button" className="btn btn-sm btn-outline-secondary ms-auto" aria-label="Previous task" onClick={() => onStep(-1)}><i className="bi bi-chevron-up" aria-hidden="true" /></button>
                <button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Next task" onClick={() => onStep(1)}><i className="bi bi-chevron-down" aria-hidden="true" /></button>
                <button type="button" className="btn-close" aria-label="Close task" onClick={onClose} />
            </div>
            <div className="planner-scroll panel-body" key={task.id}>
                <h2 className="h5 mb-0">{task.title}</h2>
                <div>
                    <h3 className="panel-label">Complexity{shortcuts && ', press 1 to 6 to set it and go to the next task'}</h3>
                    <div className="panel-choices">
                        {SIZES.map(size => <SizeChoice key={size} task={task} size={size} />)}
                    </div>
                </div>
                <div>
                    <h3 className="panel-label">{backlog ? 'Add to the sprint with' : 'Assigned to'}</h3>
                    <div className="panel-choices">
                        {listed.map(person => <Choice key={person.id} active={!backlog && assignees.some(({ id }) => id === person.id)} onClick={() => toggle(person)}>{person.label}</Choice>)}
                        {backlog && <Choice active={false} onClick={() => onGive([task], null)}>Nobody yet</Choice>}
                        {task.status === 'toDo' && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => void returnTasks([task])}>Back to the backlog</button>}
                    </div>
                    {backlog && assignees.length > 0 && <p className="small text-body-secondary mt-1 mb-0">Now assigned to {assignees.map(({ label }) => label).join(', ')}.</p>}
                </div>
                <div>
                    <h3 className="panel-label">Priority</h3>
                    <div className="panel-choices">
                        {PRIORITIES.map(priority => <PriorityChoice key={priority} task={task} priority={priority} />)}
                    </div>
                </div>
                <div className="d-flex flex-wrap gap-4">
                    <div>
                        <h3 className="panel-label">Package</h3>
                        <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={`Change package of task ${task.number}`} onClick={event => onEdit({ field: 'package', tasks: [task], target: event.currentTarget })}>{task.package?.label ?? 'None'} <i className="bi bi-chevron-down small" aria-hidden="true" /></button>
                    </div>
                    <div>
                        <h3 className="panel-label">Labels</h3>
                        <button type="button" className="btn btn-sm btn-outline-secondary text-start" aria-label={`Change labels of task ${task.number}`} onClick={event => onEdit({ field: 'labels', tasks: [task], target: event.currentTarget })}>{task.labels?.map(({ label }) => label).join(', ') || 'None'} <i className="bi bi-chevron-down small" aria-hidden="true" /></button>
                    </div>
                </div>
                {task.reviewers && task.reviewers.length > 0 && <div><h3 className="panel-label">Reviewers</h3><div className="panel-choices"><ReviewBadges task={task} /></div></div>}
                <Description task={task} />
            </div>
        </aside>
    );
}

const PriorityChoice = ({ task, priority }: { task: Task; priority: TaskPriority }) => (
    <Choice active={task.priority === priority} onClick={() => { if (task.priority !== priority) void changeTasks([task], { field: 'priority', value: priority }); }}><PriorityMark priority={priority} /> {priority}</Choice>
);

function SizeChoice({ task, size }: { task: Task; size: Complexity }) {
    const active = task.complexity === size;
    const points = STORY_POINTS[size];
    return (
        <OverlayTrigger placement="top" delay={{ show: 250, hide: 0 }} overlay={<Tooltip id={`size-${size}`}>{points * HOURS_PER_POINT} hours</Tooltip>}>
            <button type="button" className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={active} onClick={() => void changeTasks([task], { field: 'complexity', value: active ? null : size })}>
                {size.toUpperCase()} <span className="opacity-75">{points}</span>
            </button>
        </OverlayTrigger>
    );
}
