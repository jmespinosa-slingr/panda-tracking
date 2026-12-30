import type { Project } from '@/entities/projects/api';

interface ProjectSelectProps {
    id: string;
    label: string;
    projects: readonly Project[];
    value: string | null;
    onChange: (id: string | null) => void;
    placeholder?: string;
    disabled?: boolean;
}

export function ProjectSelect({ id, label, projects, value, onChange, placeholder = 'Select project...', disabled }: ProjectSelectProps) {
    return (
        <select id={id} className="form-select" aria-label={label} value={value ?? ''} disabled={disabled} onChange={event => onChange(event.target.value || null)}>
            <option value="">{placeholder}</option>
            {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select>
    );
}
