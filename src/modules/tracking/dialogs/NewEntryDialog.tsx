import { useEffect, useMemo, useState } from 'react';
import { useHolidays } from '@/entities/holidays/api';
import { HALF_HOUR_MS } from '@/shared/lib/duration';
import { formatDayTitle } from '@/shared/lib/dates';
import { AppModal } from '@/shared/ui/AppModal';
import { CheckField } from '@/shared/ui/CheckField';
import { DurationInput } from '@/shared/ui/DurationInput';
import { ProjectSelect } from '../components/ProjectSelect';
import { RelatedEntries } from '../components/RelatedEntries';
import { ScopeButtons } from '../components/ScopeButtons';
import { WorkItemField } from '../components/WorkItemField';
import { useDashboard } from '../hooks/useDashboard';
import { applyTargetChange, useInitialTarget } from '../hooks/useTargetForm';
import { evaluateBatch, MAX_FORMS, newDraft, newTarget, type EntryDraft, type Target } from '../model/drafts';
import { evaluateSchedule, FREQUENCIES, scheduleYears, type DaysOff, type Frequency, type Schedule } from '../model/schedule';
import { logBatch } from '../state/actions';
import { useTrackingPreferences } from '../state/preferences';
import { useTrackingUi, type Dialog } from '../state/ui';
import { focusFirstField, type DialogProps } from './dialogProps';

type NewEntry = Extract<Dialog, { type: 'newEntry' }>;

interface DraftFormProps {
    draft: EntryDraft;
    number: number;
    disabled: boolean;
    daysOff: DaysOff;
    onChange: (change: Partial<EntryDraft>) => void;
    onRemove: (() => void) | null;
    onRetryHolidays: () => void;
}

function DraftForm({ draft, number, disabled, daysOff, onChange, onRemove, onRetryHolidays }: DraftFormProps) {
    const { projects, dailyTargetMs } = useDashboard();
    const { target, suggestion } = draft;
    const id = `entry-${draft.key}`;
    const suffix = ` for entry ${number}`;
    const changeTarget = (change: Partial<Target>) => onChange({ target: applyTargetChange(target, change) });

    return (
        <div className="card new-entry-form-card mb-3">
            <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2 py-2">
                <strong>Entry {number}</strong>
                <div className="d-flex align-items-center gap-3">
                    <CheckField id={`${id}-scheduled`} label="Schedule" isSwitch className="mb-0" checked={draft.scheduled} disabled={disabled} onChange={scheduled => onChange({ scheduled })} />
                    {onRemove && (
                        <button type="button" className="btn btn-sm btn-outline-danger" disabled={disabled} aria-label="Remove this entry" onClick={onRemove}>
                            <i className="bi bi-trash me-1" aria-hidden="true" />Remove
                        </button>
                    )}
                </div>
            </div>
            <div className="card-body">
                <div className="row g-3 align-items-start">
                    <div className="col-md-5">
                        <label className="form-label" htmlFor={`${id}-project`}>Project <span className="text-danger">*</span></label>
                        <ProjectSelect id={`${id}-project`} label={`Project${suffix}`} projects={projects} value={target.projectId} disabled={disabled} onChange={projectId => changeTarget({ projectId })} />
                    </div>
                    <div className="col-md-3">
                        <label className="form-label">Scope</label>
                        <ScopeButtons id={id} label={`Scope${suffix}`} compact value={target.scope} disabled={disabled} onChange={scope => changeTarget({ scope })} />
                    </div>
                    <div className="col-md-4">
                        <label className="form-label" htmlFor={`${id}-duration`}><i className="bi bi-stopwatch" aria-hidden="true" /> Duration <span className="text-danger">*</span></label>
                        <DurationInput id={`${id}-duration`} label={`Duration${suffix}, in hours and minutes`} placeholder="e.g. 1h 30m" step={HALF_HOUR_MS} roundTo={HALF_HOUR_MS} min={HALF_HOUR_MS} max={dailyTargetMs} value={draft.timeSpent} disabled={disabled} onChange={timeSpent => onChange({ timeSpent })} />
                        <div className="form-text">Enter <code>1h 30m</code>; steps are 30 minutes.</div>
                    </div>
                    {target.scope !== 'global' && (
                        <div className="col-12">
                            <WorkItemField id={id} target={target} labelSuffix={suffix} disabled={disabled} onChange={changeTarget} known={suggestion && { id: suggestion.targetId, name: suggestion.targetName }} />
                        </div>
                    )}
                    <div className="col-12"><RelatedEntries target={target} /></div>
                    <div className="col-12">
                        <label className="form-label" htmlFor={`${id}-notes`}>Notes <span className="text-danger">*</span></label>
                        <textarea className="form-control" rows={3} id={`${id}-notes`} name="notes" aria-label={`Notes${suffix}`} placeholder="What did you work on?" value={draft.notes} disabled={disabled} onChange={event => onChange({ notes: event.target.value })} />
                    </div>
                </div>
                {draft.scheduled && (
                    <SchedulePanel id={id} schedule={draft.schedule} daysOff={daysOff} disabled={disabled} onRetryHolidays={onRetryHolidays} onChange={change => onChange({ schedule: { ...draft.schedule, ...change } })} />
                )}
            </div>
        </div>
    );
}

interface SchedulePanelProps {
    id: string;
    schedule: Schedule;
    daysOff: DaysOff;
    disabled: boolean;
    onChange: (change: Partial<Schedule>) => void;
    onRetryHolidays: () => void;
}

function SchedulePanel({ id, schedule, daysOff, disabled, onChange, onRetryHolidays }: SchedulePanelProps) {
    return (
        <div className="entry-schedule-panel rounded bg-body-tertiary p-3 mt-3">
            <div className="row g-3">
                <div className="col-md-4">
                    <label className="form-label" htmlFor={`${id}-frequency`}>Repeat</label>
                    <select id={`${id}-frequency`} className="form-select" value={schedule.frequency} disabled={disabled} onChange={event => onChange({ frequency: event.target.value as Frequency })}>
                        {FREQUENCIES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor={`${id}-start`}>Start date</label>
                    <input id={`${id}-start`} type="date" className="form-control" value={schedule.start} disabled={disabled} onChange={event => onChange({ start: event.target.value })} />
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor={`${id}-end`}>End date</label>
                    <input id={`${id}-end`} type="date" className="form-control" value={schedule.end} disabled={disabled} onChange={event => onChange({ end: event.target.value })} />
                </div>
            </div>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2">
                <div className="small text-body-secondary" role="status" aria-live="polite">{evaluateSchedule(schedule, daysOff).summary}</div>
                {daysOff.holidaysFailed && (
                    <button type="button" className="btn btn-sm btn-outline-warning" disabled={disabled} onClick={onRetryHolidays}>Retry holiday data</button>
                )}
            </div>
            <div className="form-text mt-1">
                Occurrences are created immediately as a one-time batch, not an ongoing schedule. Weekends and saved leave dates are skipped; public holidays are skipped when holiday support is enabled.
            </div>
        </div>
    );
}

function NewEntryForm({ dialog, onHide }: { dialog: NewEntry; onHide: () => void }) {
    const { days, dailyTargetMs } = useDashboard();
    const { argentinaHolidaysEnabled, leavedays } = useTrackingPreferences();
    const saving = useTrackingUi(state => state.saving);
    const [status, setStatus] = useState('');
    const { date, suggestion } = dialog;

    const initialTarget = useInitialTarget(dialog.projectId);
    const [drafts, setDrafts] = useState<EntryDraft[]>(() => {
        if (!suggestion) return [newDraft(date, initialTarget, dialog.timeSpent ? { timeSpent: dialog.timeSpent } : {})];
        const target: Target = {
            ...newTarget(suggestion.projectId, suggestion.scope),
            assignedToMe: false,
            [suggestion.scope === 'task' ? 'taskId' : 'ticketId']: suggestion.targetId,
        };
        return [newDraft(date, target, { notes: suggestion.note, suggestion })];
    });

    const years = [...new Set(drafts.flatMap(draft => draft.scheduled ? scheduleYears(draft.schedule) : []))].sort();
    const { holidays, loading, failed, retry } = useHolidays(years, argentinaHolidaysEnabled);
    const daysOff: DaysOff = { holidays, holidaysLoading: loading, holidaysFailed: failed, leaveDays: leavedays };
    const logged = useMemo(() => new Map(days.map(day => [day.dateStr, day.durationMs])), [days]);
    const batch = evaluateBatch(drafts, date, daysOff, dailyTargetMs, day => logged.get(day) ?? 0);

    // Continue typing in the form that was just added.
    const [focusKey, setFocusKey] = useState<number | null>(null);
    useEffect(() => {
        if (focusKey !== null) document.getElementById(`entry-${focusKey}-notes`)?.focus();
    }, [focusKey]);
    const addForm = () => {
        const last = drafts.at(-1);
        if (!last) return;
        const draft = newDraft(date, last.target);
        setDrafts([...drafts, draft]);
        setFocusKey(draft.key);
    };

    return (
        <>
            <div className="modal-body">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <div>
                        <h6 className="mb-1">Entries to create</h6>
                        <div className="small text-body-secondary">Add a separate form for each project, task, or activity.</div>
                    </div>
                    <button type="button" className="btn btn-sm btn-outline-primary" disabled={saving || drafts.length >= MAX_FORMS} onClick={addForm}>
                        <i className="bi bi-plus-lg me-1" aria-hidden="true" />Add entry
                    </button>
                </div>
                <div>
                    {drafts.map((draft, index) => (
                        <DraftForm
                            key={draft.key}
                            draft={draft}
                            number={index + 1}
                            disabled={saving}
                            daysOff={daysOff}
                            onChange={change => setDrafts(current => current.map(item => item.key === draft.key ? { ...item, ...change } : item))}
                            onRemove={drafts.length > 1 ? () => setDrafts(current => current.filter(item => item.key !== draft.key)) : null}
                            onRetryHolidays={retry}
                        />
                    ))}
                </div>
                {drafts.length >= MAX_FORMS && <div className="form-text mb-3">A batch can contain up to {MAX_FORMS} entry forms.</div>}
                {batch.requests.length > 1 && <div className="form-text mb-3" role="status" aria-live="polite">{batch.summary}</div>}
                {batch.warning && <div className="alert alert-warning py-2 mb-3 w-100" role="status" aria-live="polite">{batch.warning}</div>}
                {status && <div className="form-text mb-3" role="status" aria-live="polite">{status}</div>}
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-secondary" disabled={saving} onClick={onHide}>Close</button>
                <button type="button" className="btn btn-primary" data-confirm disabled={!batch.valid || saving} onClick={() => void logBatch(drafts, batch.requests, setStatus)}>
                    {saving ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />{status}</> : batch.submitLabel}
                </button>
            </div>
        </>
    );
}

export function NewEntryDialog({ dialog, show, onHide }: DialogProps<NewEntry>) {
    return (
        <AppModal id="newEntryModal" title={`New Entry for ${formatDayTitle(dialog.date)}`} show={show} onHide={onHide} size="lg" scrollable fullscreen="md-down" onEntered={() => focusFirstField('newEntryModal')}>
            <NewEntryForm dialog={dialog} onHide={onHide} />
        </AppModal>
    );
}
