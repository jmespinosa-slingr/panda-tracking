import './backlog.css';
import { useState } from 'react';
import { useIsFetching, useQuery } from '@tanstack/react-query';
import { projectsQuery } from '@/entities/projects/api';
import { reloadTasks } from '@/entities/tasks/api';
import type { Task } from '@/entities/tasks/model';
import { Tabs } from '@/shared/ui/Tabs';
import { StatusSection } from './components/StatusSection';
import { TaskDialog } from './components/TaskDialog';
import { FILTER_LABELS, type FilterKey } from './model/filters';
import { TAB_KEYS, TABS } from './model/tabs';
import { setBacklogPreferences, useBacklogPreferences } from './state/preferences';

const PANEL_ID = 'backlogPanel';
const TAB_ITEMS = TAB_KEYS.map(value => ({ value, label: TABS[value].label, id: `${value}Tab`, panelId: PANEL_ID }));

/** A project's tasks grouped by status, for planning and following the work. */
export default function BacklogPage() {
    const { data: projects = [], isPending, isError, refetch } = useQuery(projectsQuery);
    const { backlogProject, backlogTab } = useBacklogPreferences();
    const [search, setSearch] = useState('');
    const [active, setActive] = useState<readonly FilterKey[]>([]);
    const [openTask, setOpenTask] = useState<Task | null>(null);
    const refreshing = useIsFetching({ queryKey: ['tasks', 'list'] }) > 0;

    const project = projects.find(({ id }) => id === backlogProject) ?? projects[0];
    const { statuses, filters } = TABS[backlogTab];
    // A filter this tab doesn't offer stays chosen for the tab that does.
    const applied = active.filter(key => filters.includes(key));
    const toggle = (key: FilterKey) => setActive(keys => keys.includes(key) ? keys.filter(item => item !== key) : [...keys, key]);

    if (isPending) return <div className="text-center p-5"><span className="spinner-border" role="status" aria-label="Loading projects" /></div>;
    if (!project) {
        return isError ? (
            <div className="alert alert-warning d-flex align-items-center justify-content-between" role="alert">
                <span>Your projects could not be loaded.</span>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => void refetch()}>Retry</button>
            </div>
        ) : <div className="alert alert-info">You are not a member of any project yet.</div>;
    }
    return (
        <>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                <h1 className="h5 mb-0 me-auto">Backlog</h1>
                <select className="form-select form-select-sm w-auto mw-100" aria-label="Project" value={project.id} onChange={event => setBacklogPreferences({ backlogProject: event.target.value })}>
                    {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={refreshing} onClick={() => void reloadTasks()}>
                    <i className="bi bi-arrow-clockwise" aria-hidden="true" /> Refresh
                </button>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                <div className="input-group input-group-sm backlog-search">
                    <span className="input-group-text"><i className="bi bi-search" aria-hidden="true" /></span>
                    <input type="search" className="form-control" aria-label="Search tasks" placeholder="Search title, number, people, package, labels…" value={search} onChange={event => setSearch(event.target.value)} />
                </div>
                {filters.map(key => (
                    <button key={key} type="button" className={`btn btn-sm ${applied.includes(key) ? 'btn-secondary' : 'btn-outline-secondary'}`} aria-pressed={applied.includes(key)} onClick={() => toggle(key)}>{FILTER_LABELS[key]}</button>
                ))}
            </div>
            <Tabs label="Backlog views" tabs={TAB_ITEMS} active={backlogTab} onChange={tab => setBacklogPreferences({ backlogTab: tab })} />
            <div id={PANEL_ID} role="tabpanel" aria-labelledby={`${backlogTab}Tab`}>
                {statuses.map(status => (
                    <StatusSection key={`${project.id}-${status}`} projectId={project.id} status={status} search={search} filters={applied} onOpen={setOpenTask} />
                ))}
            </div>
            <TaskDialog task={openTask} onClose={() => setOpenTask(null)} />
        </>
    );
}
