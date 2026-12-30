import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { currentUserId } from '@/api/session';
import { openTasksQuery, reloadTasks } from '@/entities/tasks/api';
import type { Task } from '@/entities/tasks/model';
import { Tabs } from '@/shared/ui/Tabs';
import { FILTER_LABELS, filterTasks, type FilterKey } from '../model/filters';
import { releasesOf } from '../model/sprints';
import { TAB_KEYS, TABS } from '../model/tabs';
import { setBacklogPreferences, useBacklogPreferences } from '../state/preferences';
import { BulkBar } from './BulkBar';
import { FieldEditor, type Edit } from './FieldEditor';
import { SprintSummary } from './SprintSummary';
import { StatusSection } from './StatusSection';
import { TaskDialog } from './TaskDialog';

const PANEL_ID = 'backlogPanel';
const TAB_ITEMS = TAB_KEYS.map(value => ({ value, label: TABS[value].label, id: `${value}Tab`, panelId: PANEL_ID }));
const NO_TASKS: Task[] = [];

/** A project's sprint summary and the tasks to plan it with. */
export function ProjectBoard({ projectId }: { projectId: string }) {
    const { data = NO_TASKS, isPending, isError, refetch } = useQuery(openTasksQuery(projectId));
    const tab = useBacklogPreferences(state => state.backlogTab);
    const [search, setSearch] = useState('');
    const [active, setActive] = useState<readonly FilterKey[]>([]);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [openTask, setOpenTask] = useState<Task | null>(null);
    const [edit, setEdit] = useState<Edit | null>(null);
    const releases = useMemo(() => releasesOf(data), [data]);
    const select = useCallback((ids: string[], value: boolean) => setSelected(current => {
        const next = new Set(current);
        for (const id of ids) if (value) next.add(id); else next.delete(id);
        return next;
    }), []);
    const clearSelection = () => setSelected(new Set());

    const { statuses, filters } = TABS[tab];
    // A filter this tab doesn't offer stays chosen for the tab that does.
    const applied = active.filter(key => filters.includes(key));
    const toggle = (key: FilterKey) => setActive(keys => keys.includes(key) ? keys.filter(item => item !== key) : [...keys, key]);
    const sections = statuses.map(status => {
        const all = data.filter(task => task.status === status);
        return { status, total: all.length, tasks: filterTasks(all, search, applied, currentUserId()) };
    });
    // Only what is on screen can be changed, never a selected task that a filter hides.
    const chosen = sections.flatMap(({ tasks }) => tasks).filter(({ id }) => selected.has(id));

    if (isPending) return <div className="text-center p-5"><span className="spinner-border" role="status" aria-label="Loading tasks" /></div>;
    return (
        <>
            {isError && (
                <div className="alert alert-warning py-2 d-flex align-items-center justify-content-between" role="alert">
                    <span>The tasks could not be {data === NO_TASKS ? 'loaded' : 'refreshed'}.</span>
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => void refetch()}>Retry</button>
                </div>
            )}
            {data !== NO_TASKS && (
                <>
                    <SprintSummary projectId={projectId} open={data} />
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                        <div className="input-group input-group-sm backlog-search">
                            <span className="input-group-text"><i className="bi bi-search" aria-hidden="true" /></span>
                            <input type="search" className="form-control" aria-label="Search tasks" placeholder="Search title, number, people, package, labels…" value={search} onChange={event => setSearch(event.target.value)} />
                        </div>
                        {filters.map(key => (
                            <button key={key} type="button" className={`btn btn-sm ${applied.includes(key) ? 'btn-secondary' : 'btn-outline-secondary'}`} aria-pressed={applied.includes(key)} onClick={() => toggle(key)}>{FILTER_LABELS[key]}</button>
                        ))}
                        <button type="button" className="btn btn-sm btn-outline-secondary ms-auto" onClick={() => void reloadTasks()}>
                            <i className="bi bi-arrow-clockwise" aria-hidden="true" /> Refresh
                        </button>
                    </div>
                    <Tabs label="Task views" tabs={TAB_ITEMS} active={tab} onChange={backlogTab => { setBacklogPreferences({ backlogTab }); clearSelection(); }} />
                    <div id={PANEL_ID} role="tabpanel" aria-labelledby={`${tab}Tab`}>
                        {sections.map(section => (
                            <StatusSection key={section.status} {...section} releases={releases} selected={selected} onSelect={select} onOpen={setOpenTask} onEdit={setEdit} />
                        ))}
                    </div>
                </>
            )}
            <BulkBar tasks={chosen} onEdit={setEdit} onClear={clearSelection} />
            <FieldEditor key={edit && `${edit.field}-${edit.tasks.map(({ id }) => id).join()}`} projectId={projectId} edit={edit} onClose={() => setEdit(null)} />
            <TaskDialog task={openTask} onClose={() => setOpenTask(null)} />
        </>
    );
}
