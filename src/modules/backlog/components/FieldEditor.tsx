import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Overlay from 'react-bootstrap/Overlay';
import Popover from 'react-bootstrap/Popover';
import { projectMembersQuery } from '@/entities/projects/api';
import { labelsQuery, packagesQuery, type TaskChange } from '@/entities/tasks/api';
import { HOURS_PER_POINT, STORY_POINTS, type Complexity, type Task, type TaskPriority } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';
import { changeTasks } from '../state/actions';
import { PRIORITIES, PriorityMark } from './badges';

export type EditableField = TaskChange['field'];
export interface Edit { field: EditableField; tasks: readonly Task[]; target: HTMLElement }

const TITLES: Record<EditableField, string> = { complexity: 'Complexity', priority: 'Priority', package: 'Package', labels: 'Labels', assignees: 'Assignees' };
/** With more options than this, a search box is worth its space. */
const SEARCH_FROM = 8;

interface Option { id: string; label: string; hint?: string }

/** The options of a field, and which of the tasks have each one. */
function useOptions(projectId: string, field: EditableField) {
    const packages = useQuery({ ...packagesQuery(projectId), enabled: field === 'package' });
    const labels = useQuery({ ...labelsQuery(projectId), enabled: field === 'labels' });
    const members = useQuery({ ...projectMembersQuery(projectId), enabled: field === 'assignees' });
    if (field === 'complexity') {
        const options = (Object.keys(STORY_POINTS) as Complexity[]).map((id): Option => ({ id, label: id.toUpperCase(), hint: `${STORY_POINTS[id]} pt · ${STORY_POINTS[id] * HOURS_PER_POINT}h` }));
        return { options: [...options, { id: '', label: 'No complexity' }], loading: false, failed: false };
    }
    if (field === 'priority') return { options: PRIORITIES.map((id): Option => ({ id, label: id })), loading: false, failed: false };
    const { data, isPending, isError } = { package: packages, labels, assignees: members }[field];
    const options: Option[] = data ?? [];
    return { options: field === 'package' && data ? [...options, { id: '', label: 'No package' }] : options, loading: isPending, failed: isError };
}

const valueOf = (task: Task, field: 'complexity' | 'priority' | 'package'): string =>
    (field === 'package' ? task.package?.id : task[field]) ?? '';

function changeTo(field: 'complexity' | 'priority' | 'package', { id, label }: Option): TaskChange {
    if (field === 'package') return { field, value: id ? { id, label } : null };
    if (field === 'priority') return { field, value: id as TaskPriority };
    return { field, value: (id || null) as Complexity | null };
}

function Editor({ projectId, edit: { field, tasks }, onClose }: { projectId: string; edit: Edit; onClose: () => void }) {
    const { options, loading, failed } = useOptions(projectId, field);
    const [search, setSearch] = useState('');
    /** Boxes the user has touched. The rest stay as each task has them. */
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const box = useRef<HTMLDivElement>(null);
    // The menu is drawn before it is placed next to its button, and focusing it would scroll the page to reach it.
    useEffect(() => {
        if (!loading) box.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
    }, [loading]);
    const visible = options.filter(({ label }) => label.toLowerCase().includes(search.trim().toLowerCase()));
    const save = (change: TaskChange) => {
        onClose();
        void changeTasks(tasks, change);
    };

    if (loading) return <div className="p-3 text-center"><span className="spinner-border spinner-border-sm" role="status" aria-label="Loading options" /></div>;
    if (failed) return <p className="p-3 mb-0 small text-warning-emphasis" role="alert">The options could not be loaded. Close this and try again.</p>;
    if (options.length === 0) return <p className="p-3 mb-0 small text-body-secondary">This project has no {field} yet.</p>;
    const searchBox = options.length > SEARCH_FROM && (
        <input type="search" data-first className="form-control form-control-sm mb-2" aria-label={`Search ${field}`} placeholder="Search…" value={search} onChange={event => setSearch(event.target.value)} />
    );

    if (field === 'labels' || field === 'assignees') {
        const picked = (value: boolean) => options.filter(({ id }) => touched[id] === value);
        return (
            <div ref={box}>
                <form className="p-2" onSubmit={event => {
                    event.preventDefault();
                    save({ field, add: picked(true).map(({ id, label }): Ref => ({ id, label })), remove: picked(false).map(({ id }) => id) });
                }}>
                    {searchBox}
                    <div className="editor-options">
                        {visible.map(({ id, label }, index) => {
                            const count = tasks.filter(task => task[field]?.some(item => item.id === id)).length;
                            const mixed = touched[id] === undefined && count > 0 && count < tasks.length;
                            return (
                                <label key={id} className="editor-option">
                                    <input
                                        type="checkbox"
                                        className="form-check-input mt-0"
                                        checked={touched[id] ?? count === tasks.length}
                                        ref={input => { if (input) input.indeterminate = mixed; }}
                                        data-first={!searchBox && index === 0 ? true : undefined}
                                        onChange={event => setTouched({ ...touched, [id]: event.target.checked })}
                                    />
                                    <span>{label}</span>
                                    {mixed && <span className="ms-auto small text-body-secondary">{count} of {tasks.length}</span>}
                                </label>
                            );
                        })}
                    </div>
                    <button type="submit" className="btn btn-sm btn-primary w-100 mt-2" disabled={Object.keys(touched).length === 0}>Apply</button>
                </form>
            </div>
        );
    }
    const first = tasks[0] && valueOf(tasks[0], field);
    const current = tasks.every(task => valueOf(task, field) === first) ? first : undefined;
    return (
        <div ref={box} className="p-2">
            {searchBox}
            <div className="editor-options">
                {visible.map((option, index) => (
                    <button
                        key={option.id}
                        type="button"
                        data-first={!searchBox && (current === undefined ? index === 0 : option.id === current) ? true : undefined}
                        aria-pressed={option.id === current}
                        className={`btn btn-sm editor-option ${option.id === current ? 'btn-secondary' : ''}`}
                        onClick={() => option.id === current ? onClose() : save(changeTo(field, option))}
                    >
                        <span>{field === 'priority' && <PriorityMark priority={option.id as TaskPriority} />} {option.label}</span>
                        {option.hint && <span className="ms-auto small opacity-75">{option.hint}</span>}
                    </button>
                ))}
            </div>
        </div>
    );
}

/** Small menu to change one field of one or several tasks, next to what was clicked. */
export function FieldEditor({ projectId, edit, onClose }: { projectId: string; edit: Edit | null; onClose: () => void }) {
    if (!edit) return null;
    const close = () => {
        onClose();
        edit.target.focus({ preventScroll: true });
    };
    return (
        <Overlay show target={edit.target} placement="bottom-start" rootClose onHide={onClose} transition={false}>
            <Popover id="fieldEditor" className="field-editor" role="dialog" aria-label={`Change ${edit.field}`} onKeyDown={event => {
                if (event.key !== 'Escape') return;
                // The task panel closes with Escape too. One press closes one thing.
                event.preventDefault();
                close();
            }}>
                <Popover.Header as="h3" className="h6">{TITLES[edit.field]}{edit.tasks.length > 1 && ` of ${edit.tasks.length} tasks`}</Popover.Header>
                <Editor projectId={projectId} edit={edit} onClose={close} />
            </Popover>
        </Overlay>
    );
}
