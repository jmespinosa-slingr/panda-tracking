import './backlog.css';
import { useQuery } from '@tanstack/react-query';
import { projectsQuery } from '@/entities/projects/api';
import { ProjectBoard } from './components/ProjectBoard';
import { setBacklogPreferences, useBacklogPreferences } from './state/preferences';

/** Plan a project's sprint: estimate the backlog and give each developer their share. */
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
    const picker = (
        <select className="form-select form-select-sm fw-semibold" aria-label="Project" value={project.id} onChange={event => setBacklogPreferences({ backlogProject: event.target.value })}>
            {projects.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
    );
    return <ProjectBoard key={project.id} projectId={project.id} projectPicker={picker} />;
}
