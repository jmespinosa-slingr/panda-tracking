import { isTodo } from '@/entities/timeEntries/model';
import { useLast } from '@/shared/hooks/useLast';
import { formatDayTitle } from '@/shared/lib/dates';
import { AppModal } from '@/shared/ui/AppModal';
import { EntryItem } from '../components/EntryItem';
import { useDashboard } from '../hooks/useDashboard';
import { openDialog, setUi, useTrackingUi } from '../state/ui';

/** The entries behind a cell of the matrix. */
export function DayEntriesDialog() {
    const { visibleDays, projects, today } = useDashboard();
    const open = useTrackingUi(state => state.matrixCell);
    const cell = useLast(open);
    if (!cell) return null;

    const close = () => setUi({ matrixCell: null });
    const { date, projectId } = cell;
    const project = projects.find(item => item.id === projectId);
    const entries = (visibleDays.find(({ day }) => day.dateStr === date)?.entries ?? [])
        .filter(entry => !isTodo(entry) && (!projectId || entry.project.id === projectId));

    return (
        <AppModal id="projectDayEntriesModal" title={`${formatDayTitle(date)}${project ? ` - ${project.name}` : ''}`} show={open !== null} onHide={close} size="lg" fullscreen="md-down">
            <div className="modal-body">
                {entries.length === 0 && <div className="text-muted text-center py-3">No entries logged for this day/project yet.</div>}
                <ul className="list-group list-group-flush">
                    {entries.map(entry => <EntryItem key={entry.id} entry={entry} today={today} />)}
                </ul>
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={close}>Close</button>
                <button
                    type="button"
                    className="btn btn-primary"
                    data-confirm
                    onClick={() => {
                        close();
                        openDialog({ type: 'newEntry', date, ...(projectId ? { projectId } : {}) });
                    }}
                >
                    Add entry
                </button>
            </div>
        </AppModal>
    );
}
