import type { ReactNode } from 'react';
import type { Project } from '@/entities/projects/api';
import type { Scope } from '@/entities/timeEntries/model';
import { AppModal } from '@/shared/ui/AppModal';
import { CheckField } from '@/shared/ui/CheckField';
import { ProjectSelect } from '../components/ProjectSelect';
import { useDashboard } from '../hooks/useDashboard';
import type { EntryGroupingMode } from '../model/stats';
import { setDefaultProject, setHolidaysEnabled, setPreferences, setProjectTarget, setProjectVisible, useTrackingPreferences, type View } from '../state/preferences';

interface SectionProps { id: string; icon: string; title: string; description: ReactNode; children: ReactNode }

function Section({ id, icon, title, description, children }: SectionProps) {
    return (
        <section className="settings-section" aria-labelledby={id}>
            <div className="settings-section-heading">
                <span className="settings-section-icon"><i className={`bi ${icon}`} aria-hidden="true" /></span>
                <div>
                    <h6 id={id} className="mb-1">{title}</h6>
                    <p className="small text-body-secondary mb-0">{description}</p>
                </div>
            </div>
            {children}
        </section>
    );
}

interface SelectOptionProps<T extends string> {
    id: string;
    label: string;
    help: string;
    value: T;
    options: ReadonlyArray<readonly [T, string]>;
    onChange: (value: T) => void;
}

function SelectOption<T extends string>({ id, label, help, value, options, onChange }: SelectOptionProps<T>) {
    return (
        <div className="col-md-6">
            <div className="settings-option-card">
                <label htmlFor={id} className="form-label">{label}</label>
                <select id={id} className="form-select" value={value} onChange={event => onChange(event.target.value as T)}>
                    {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
                </select>
                <div className="form-text">{help}</div>
            </div>
        </div>
    );
}

interface SwitchOptionProps { id: string; label: string; help: string; checked: boolean; onChange: (checked: boolean) => void }

function SwitchOption({ id, label, help, checked, onChange }: SwitchOptionProps) {
    return (
        <div className="col-md-6">
            <div className="settings-option-card h-100">
                <CheckField id={id} label={label} isSwitch labelClassName="fw-semibold" checked={checked} onChange={onChange} describedBy={`${id}Help`} />
                <div id={`${id}Help`} className="form-text">{help}</div>
            </div>
        </div>
    );
}

function ProjectRow({ project }: { project: Project }) {
    const { monthKey, monthLabel } = useDashboard();
    const visible = useTrackingPreferences(state => !state.hiddenProjects.includes(project.id));
    const target = useTrackingPreferences(state => state.projectTargetHoursByMonth[monthKey]?.[project.id]);
    const save = (value: string) => {
        const hours = value === '' ? NaN : Number(value);
        setProjectTarget(monthKey, project.id, Number.isFinite(hours) && hours >= 0 ? hours : null);
    };
    return (
        <tr>
            <th scope="row" className="fw-normal text-truncate">{project.name}</th>
            <td className="text-center">
                <input className="form-check-input" type="checkbox" aria-label={`Show project ${project.name}`} checked={visible} onChange={event => setProjectVisible(project.id, event.target.checked)} />
            </td>
            <td>
                <div className="input-group input-group-sm">
                    <input type="number" className="form-control" min="0" step="0.5" placeholder="Optional" aria-label={`Target hours for ${project.name} in ${monthLabel}`} defaultValue={target ?? ''} onBlur={event => save(event.target.value)} />
                    <span className="input-group-text">h</span>
                </div>
            </td>
        </tr>
    );
}

export function SettingsDialog({ show, onHide }: { show: boolean; onHide: () => void }) {
    const { projects, monthLabel } = useDashboard();
    const preferences = useTrackingPreferences();
    return (
        <AppModal id="settingsModal" show={show} onHide={onHide} size="lg" fullscreen="md-down">
            <div className="modal-header">
                <div>
                    <h5 className="modal-title mb-1" id="settingsModalLabel"><i className="bi bi-sliders me-2" />Settings</h5>
                    <p className="small text-body-secondary mb-0">Personalize your time-tracking workspace.</p>
                </div>
                <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
            </div>
            <div className="modal-body settings-modal-body">
                <Section id="entryDefaultsHeading" icon="bi-pencil-square" title="Entry defaults" description="Choose what to prefill when you add an entry or To-Do.">
                    <div className="row g-3">
                        <div className="col-md-6">
                            <div className="settings-option-card">
                                <label htmlFor="defaultProject" className="form-label">Default project</label>
                                <ProjectSelect id="defaultProject" label="Default project" placeholder="Select a project" projects={projects} value={preferences.defaultProject} onChange={setDefaultProject} />
                                <div className="form-text">Used when opening a new entry or To-Do.</div>
                            </div>
                        </div>
                        <SelectOption<Scope> id="defaultScope" label="Default scope" help="Used when opening a new time entry or To-Do." value={preferences.defaultScope} options={[['global', 'Global'], ['task', 'Task'], ['supportTicket', 'Support ticket']]} onChange={defaultScope => setPreferences({ defaultScope })} />
                    </div>
                </Section>
                <Section id="workdayHeading" icon="bi-calendar-week" title="Workday" description="Set your daily target and calendar rules.">
                    <div className="row g-3">
                        <SelectOption id="dailyWorkHours" label="Daily target" help="Used for progress and missing-hours calculations." value={String(preferences.dailyWorkHours)} options={[['8', '8 hours'], ['6', '6 hours'], ['4', '4 hours']]} onChange={hours => setPreferences({ dailyWorkHours: Number(hours) })} />
                        <SwitchOption id="argentinaHolidaysEnabled" label="Argentina public holidays" help="Mark holidays in the calendar and exclude them from expected workdays." checked={preferences.argentinaHolidaysEnabled} onChange={setHolidaysEnabled} />
                    </div>
                </Section>
                <Section id="workspaceHeading" icon="bi-grid-1x2" title="Workspace" description="Customize the dashboard and entry suggestions.">
                    <div className="row g-3">
                        <SelectOption<View> id="preferredView" label="Open dashboard to" help="Choose which time-entry view opens by default." value={preferences.preferredView} options={[['daily', 'Details'], ['matrix', 'Matrix'], ['todo', 'To Do']]} onChange={preferredView => setPreferences({ preferredView })} />
                        <SwitchOption id="suggestionsEnabled" label="Suggest entries" help="Show eligible tasks and tickets you haven’t logged today while you have time remaining." checked={preferences.suggestionsEnabled} onChange={suggestionsEnabled => setPreferences({ suggestionsEnabled })} />
                        <SelectOption<EntryGroupingMode> id="entryGroupingMode" label="Group daily entries by" help="Choose how entries, To-Dos, and suggestions are organized in each day." value={preferences.entryGroupingMode} options={[['none', 'No group'], ['type', 'Type'], ['project', 'Project']]} onChange={entryGroupingMode => setPreferences({ entryGroupingMode })} />
                    </div>
                </Section>
                <Section
                    id="projectSettingsHeading"
                    icon="bi-kanban"
                    title="Projects"
                    description={<>Choose which projects appear in charts and filters, and set their targets for <strong>{monthLabel}</strong>. Select a different month in the overview to edit its targets.</>}
                >
                    <div className="settings-project-list table-responsive">
                        <table className="table table-sm align-middle mb-0">
                            <thead className="table-light">
                                <tr>
                                    <th scope="col">Project</th>
                                    <th scope="col" className="text-center">Visible</th>
                                    <th scope="col" style={{ minWidth: '10rem' }}>Target · <span>{monthLabel}</span></th>
                                </tr>
                            </thead>
                            <tbody>{projects.map(project => <ProjectRow key={project.id} project={project} />)}</tbody>
                        </table>
                    </div>
                </Section>
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={onHide}>Close</button>
            </div>
        </AppModal>
    );
}
