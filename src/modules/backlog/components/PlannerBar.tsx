import type { ReactNode } from 'react';
import { HOURS_PER_POINT } from '@/entities/tasks/model';
import { MINIMUM } from '../model/planner';
import { sprintName, type Sprint } from '../model/sprints';
import { undoLast, useUndo } from '../state/actions';
import { setBacklogPreferences, useBacklogPreferences, type PlanningView } from '../state/preferences';

const VIEWS: { value: PlanningView; label: string }[] = [{ value: 'plan', label: 'Plan' }, { value: 'history', label: 'History' }];
const STATES: Record<string, string> = { toDo: 'planned', inProgress: 'in progress', inReview: 'in review', completed: 'completed', staging: 'in staging' };

interface PlannerBarProps {
    projectPicker: ReactNode;
    sprints: readonly Sprint[];
    sprint: Sprint;
    developers: number;
    usual: number | null;
    loadingHistory: boolean;
    onSprint: (id: string) => void;
    onRefresh: () => void;
}

/** The sprint's totals, always in view. */
export function PlannerBar({ projectPicker, sprints, sprint, developers, usual, loadingHistory, onSprint, onRefresh }: PlannerBarProps) {
    const view = useBacklogPreferences(state => state.planningView);
    const last = useUndo(({ steps }) => steps.at(-1));
    const goal = developers * MINIMUM;
    return (
        <header className="planner-bar" aria-label="Sprint totals">
            <h1 className="visually-hidden">Sprint planning</h1>
            <div className="planner-pickers">
                {projectPicker}
                <select className="form-select form-select-sm" aria-label="Sprint" value={sprint.id} onChange={event => onSprint(event.target.value)}>
                    {sprints.map(item => <option key={item.id} value={item.id}>{sprintName(item)}, {STATES[item.status] ?? item.status}</option>)}
                </select>
            </div>
            <div className="text-nowrap">
                <strong className="planner-total">{sprint.points}</strong> <span className="text-body-secondary">points · {sprint.points * HOURS_PER_POINT}h</span>
            </div>
            <div className="small">
                {goal > 0 && <div>{sprint.points < goal ? <><strong>{goal - sprint.points}</strong> to reach the minimum of {goal}</> : `Above the minimum of ${goal}`}</div>}
                <div className="text-body-secondary">{usual !== null ? `Usual sprint: ${usual} points` : loadingHistory ? 'Loading past sprints…' : 'No finished sprints to compare with'}</div>
            </div>
            {sprint.unestimated > 0 && <span className="badge text-bg-warning">{sprint.unestimated} without complexity, not counted</span>}
            <div className="ms-auto d-flex gap-2">
                <button type="button" className="btn btn-sm btn-outline-secondary" title={last && `Undo ${last.label}`} disabled={!last} onClick={() => void undoLast()}>
                    <i className="bi bi-arrow-counterclockwise" aria-hidden="true" /> Undo
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Refresh" title="Refresh" onClick={onRefresh}><i className="bi bi-arrow-clockwise" aria-hidden="true" /></button>
                <div className="btn-group btn-group-sm" role="group" aria-label="View">
                    {VIEWS.map(({ value, label }) => (
                        <button key={value} type="button" className={`btn ${view === value ? 'btn-primary' : 'btn-outline-primary'}`} aria-pressed={view === value} onClick={() => setBacklogPreferences({ planningView: value })}>{label}</button>
                    ))}
                </div>
            </div>
        </header>
    );
}
