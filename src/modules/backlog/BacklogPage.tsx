import './backlog.css';
import { useQuery } from '@tanstack/react-query';
import { projectsQuery } from '@/entities/projects/api';
import { ProjectBoard } from './components/ProjectBoard';
import { setBacklogPreferences, useBacklogPreferences } from './state/preferences';

/** Plan a project's sprint: how much each developer has, and the tasks to estimate, assign and add. */
export default function BacklogPage() {
    const { data: projects = [], isPending, isError, refetch } = useQuery(projectsQuery);
    const saved = useBacklogPreferences(state => state.backlogProject);
    const project = projects.find(({ id }) => id === saved) ?? projects[0];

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
                <h1 className="h5 mb-0 me-auto">Sprint planning</h1>
                <select className="form-select form-select-sm w-auto mw-100" aria-label="Project" value={project.id} onChange={event => setBacklogPreferences({ backlogProject: event.target.value })}>
                    {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
            </div>
            <ProjectBoard key={project.id} projectId={project.id} />
        </>
    );
}
