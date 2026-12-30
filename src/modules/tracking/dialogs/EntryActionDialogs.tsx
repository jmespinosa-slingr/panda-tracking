import { useState } from 'react';
import type { TimeEntry } from '@/entities/timeEntries/model';
import { formatDuration } from '@/shared/lib/duration';
import { formatDayTitle } from '@/shared/lib/dates';
import { AppModal } from '@/shared/ui/AppModal';
import { DatePicker } from '../components/DatePicker';
import { useDashboard } from '../hooks/useDashboard';
import { copyEntryTo, moveEntryTo, removeEntry } from '../state/actions';
import { useTimer } from '../state/timers';
import { useTrackingUi, type Dialog } from '../state/ui';
import type { DialogProps } from './dialogProps';

type EntryAction = Extract<Dialog, { type: 'copy' | 'move' | 'remove' }>;

function EntrySummary({ entry, date, className = '' }: { entry: TimeEntry; date?: string; className?: string }) {
    return (
        <div className={`card bg-body-tertiary ${className}`}>
            <div className="card-body">
                {date && <p className="mb-0"><strong>Date:</strong> <span>{date}</span></p>}
                <p className="mb-0"><strong>Project:</strong> <span>{entry.project.label}</span></p>
                <p className="mb-0"><strong>Duration:</strong> <span>{formatDuration(entry.timeSpent)}</span></p>
                <p className="mb-0"><strong>Notes:</strong> <span style={{ whiteSpace: 'pre-wrap' }}>{entry.notes}</span></p>
            </div>
        </div>
    );
}

export function RemoveEntryDialog({ dialog: { entry }, show, onHide }: DialogProps<EntryAction>) {
    const { visibleDays } = useDashboard();
    const saving = useTrackingUi(state => state.saving);
    const timer = useTimer(entry.id);
    const siblings = visibleDays.find(({ day }) => day.dateStr === entry.date)?.entries ?? [];
    return (
        <AppModal id="removeConfirmModal" title="Confirm Deletion" show={show} onHide={onHide}>
            <div className="modal-body">
                <p>Are you sure you want to delete this time entry?</p>
                <EntrySummary entry={entry} date={formatDayTitle(entry.date)} />
                {timer && (
                    <p className="small text-warning mt-2 mb-0">This entry has an active timer. Deleting it will discard the timer without logging its time.</p>
                )}
                <p className="mt-2 text-danger"><i className="bi bi-exclamation-triangle-fill" /> This action cannot be undone.</p>
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-secondary" disabled={saving} onClick={onHide}>Cancel</button>
                <button type="button" className="btn btn-danger" data-confirm disabled={saving} onClick={() => void removeEntry(entry, siblings)}>Delete</button>
            </div>
        </AppModal>
    );
}

function DateForm({ dialog: { type, entry }, onHide }: { dialog: EntryAction; onHide: () => void }) {
    const saving = useTrackingUi(state => state.saving);
    const [date, setDate] = useState<string | null>(null);
    const submit = () => {
        if (date) void (type === 'copy' ? copyEntryTo : moveEntryTo)(entry, date);
    };
    return (
        <>
            <div className="modal-body">
                <p>Select a date to {type} the entry to:</p>
                <DatePicker onChange={setDate} />
                <EntrySummary entry={entry} className="mt-3" />
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-secondary" disabled={saving} onClick={onHide}>Cancel</button>
                <button type="button" className="btn btn-primary" data-confirm disabled={!date || saving} onClick={submit}>{type === 'copy' ? 'Copy' : 'Move'}</button>
            </div>
        </>
    );
}

/** Asks for the date to copy or move an entry to. */
export function EntryDateDialog({ dialog, show, onHide }: DialogProps<EntryAction>) {
    return (
        <AppModal id={`${dialog.type}EntryModal`} title={dialog.type === 'copy' ? 'Copy Entry' : 'Move Entry'} show={show} onHide={onHide}>
            <DateForm dialog={dialog} onHide={onHide} />
        </AppModal>
    );
}
