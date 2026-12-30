import { useState } from 'react';
import { scopeOf } from '@/entities/timeEntries/model';
import { formatDuration, HALF_HOUR_MS, HOUR_MS } from '@/shared/lib/duration';
import { formatDayTitle } from '@/shared/lib/dates';
import { AppModal } from '@/shared/ui/AppModal';
import { DurationInput } from '@/shared/ui/DurationInput';
import { ProjectSelect } from '../components/ProjectSelect';
import { RelatedEntries } from '../components/RelatedEntries';
import { ScopeButtons } from '../components/ScopeButtons';
import { WorkItemField } from '../components/WorkItemField';
import { useDashboard } from '../hooks/useDashboard';
import { changeTarget, isComplete, newTarget, type Target } from '../model/drafts';
import { saveEntry } from '../state/actions';
import { useTrackingUi, type Dialog } from '../state/ui';
import { focusFirstField, type DialogProps } from './dialogProps';

type Edit = Extract<Dialog, { type: 'edit' }>;

function EditEntryForm({ dialog, onHide }: { dialog: Edit; onHide: () => void }) {
    const { entry } = dialog;
    const { days, dailyTargetMs } = useDashboard();
    const saving = useTrackingUi(state => state.saving);
    const [notes, setNotes] = useState(entry.notes ?? '');
    const [timeSpent, setTimeSpent] = useState(dialog.timeSpent ?? entry.timeSpent);
    const [target, setTarget] = useState<Target>(() => ({
        ...newTarget(entry.project.id, scopeOf(entry)),
        taskId: entry.task?.id ?? null,
        ticketId: entry.ticket?.id ?? null,
        assignedToMe: false,
    }));
    const update = (change: Partial<Target>) => setTarget(current => changeTarget(current, change));

    const logged = days.find(day => day.dateStr === entry.date)?.durationMs ?? entry.timeSpent;
    const total = logged - entry.timeSpent + timeSpent;
    const current = target.scope === 'task' ? entry.task : entry.ticket;
    const id = `edit-${entry.id}`;

    return (
        <>
            <div className="modal-body">
                <div className="row mb-3">
                    <div className="col-lg-5 mb-3 mb-lg-0">
                        <label className="form-label" htmlFor={`${id}-project`}>Project <span className="text-danger">*</span></label>
                        <ProjectSelect id={`${id}-project`} label="Project" projects={[{ id: entry.project.id, name: entry.project.label }]} value={entry.project.id} onChange={() => {}} disabled />
                    </div>
                    <div className="col-lg-3 mb-3 mb-lg-0">
                        <label className="form-label">Scope</label>
                        <ScopeButtons id={id} label="Scope" compact value={target.scope} disabled={saving} onChange={scope => update({ scope })} />
                    </div>
                    <div className="col-lg-4">
                        <label className="form-label" htmlFor={`${id}-duration`}><i className="bi bi-stopwatch" /> Duration <span className="text-danger">*</span></label>
                        <DurationInput id={`${id}-duration`} label="Duration, in hours and minutes" placeholder="e.g. 1h 30m" step={HALF_HOUR_MS} roundTo={HALF_HOUR_MS} min={HALF_HOUR_MS} max={dailyTargetMs} value={timeSpent} disabled={saving} onChange={setTimeSpent} />
                        <div className="form-text">Enter hours and minutes, such as <code>1h 30m</code>. Time is adjusted in 30-minute increments.</div>
                        {total > dailyTargetMs && (
                            <div className="alert alert-warning py-2 mt-2 mb-0" role="status" aria-live="polite">
                                {`After saving, the day's total would be ${formatDuration(total)}, ${formatDuration(total - dailyTargetMs)} above the ${dailyTargetMs / HOUR_MS}h daily target.`}
                            </div>
                        )}
                    </div>
                </div>
                {target.scope !== 'global' && (
                    <div className="mb-3">
                        <WorkItemField id={id} stackFilter target={target} disabled={saving} onChange={update} known={current && { id: current.id, name: current.label }} />
                    </div>
                )}
                <div className="mb-3"><RelatedEntries target={target} excludeId={entry.id} /></div>
                <div className="mb-3">
                    <label className="form-label" htmlFor={`${id}-notes`}>Notes <span className="text-danger">*</span></label>
                    <textarea id={`${id}-notes`} name="notes" className="form-control" rows={5} aria-label="Notes" placeholder="What did you work on?" value={notes} onChange={event => setNotes(event.target.value)} />
                    <div className="form-text">Describe the work; hashtags such as <code>#api</code> are highlighted in entries.</div>
                </div>
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-secondary" disabled={saving} onClick={onHide}>Close</button>
                <button
                    type="button"
                    className="btn btn-primary"
                    data-confirm
                    disabled={!isComplete(target, notes) || saving}
                    onClick={() => void saveEntry(entry, {
                        task: target.scope === 'task' ? target.taskId : null,
                        ticket: target.scope === 'supportTicket' ? target.ticketId : null,
                        timeSpent,
                        notes,
                    })}
                >
                    Save Changes
                </button>
            </div>
        </>
    );
}

export function EditEntryDialog({ dialog, show, onHide }: DialogProps<Edit>) {
    return (
        <AppModal id="editEntryModal" title={`Edit Entry for ${formatDayTitle(dialog.entry.date)}`} show={show} onHide={onHide} size="lg" fullscreen="md-down" onEntered={() => focusFirstField('editEntryModal')}>
            <EditEntryForm dialog={dialog} onHide={onHide} />
        </AppModal>
    );
}
