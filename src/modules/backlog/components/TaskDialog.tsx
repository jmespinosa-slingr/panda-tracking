import { useQuery } from '@tanstack/react-query';
import { taskQuery } from '@/entities/tasks/api';
import { statusName, type Task, type TaskNote } from '@/entities/tasks/model';
import { useLast } from '@/shared/hooks/useLast';
import { AppModal } from '@/shared/ui/AppModal';
import { CheckField } from '@/shared/ui/CheckField';
import { SafeHtml } from '@/shared/ui/SafeHtml';
import { setBacklogPreferences, useBacklogPreferences } from '../state/preferences';
import { ReviewBadges, TaskBadges } from './badges';

function Notes({ notes }: { notes: readonly TaskNote[] }) {
    const newestFirst = useBacklogPreferences(state => state.notesNewestFirst);
    const sorted = notes.toSorted((a, b) => ((a.timestamp ?? 0) - (b.timestamp ?? 0)) * (newestFirst ? -1 : 1));
    return (
        <>
            <div className="d-flex justify-content-between align-items-center mt-4 mb-2">
                <h6 className="mb-0">Notes ({notes.length})</h6>
                <CheckField id="notesNewestFirst" isSwitch label="Newest first" labelClassName="small" checked={newestFirst} onChange={value => setBacklogPreferences({ notesNewestFirst: value })} />
            </div>
            <ul className="list-group">
                {sorted.map((note, index) => (
                    <li key={note.id ?? index} className="list-group-item">
                        <div className="small text-body-secondary mb-1">{note.addedBy?.label ?? 'Unknown'}{note.timestamp ? ` · ${new Date(note.timestamp).toLocaleString()}` : ''}</div>
                        <SafeHtml html={note.note} />
                    </li>
                ))}
            </ul>
        </>
    );
}

/** Everything about a task. Shows what the list knows while the rest loads. */
export function TaskDialog({ task: open, onClose }: { task: Task | null; onClose: () => void }) {
    const listed = useLast(open);
    const { data, isError, isPending, refetch } = useQuery(taskQuery(open?.id ?? null));
    const details = useLast(data ?? null);
    if (!listed) return null;
    const loaded = details?.id === listed.id ? details : null;
    const task = loaded ?? listed;

    return (
        <AppModal id="taskModal" size="lg" scrollable show={open !== null} onHide={onClose} title={<>#{task.number} {task.title}</>}>
            <div className="modal-body">
                <div className="d-flex flex-wrap gap-2 mb-3">
                    <span className="badge text-bg-secondary">{statusName(task.status)}</span>
                    <TaskBadges task={task} />
                    {task.labels?.map(label => <span key={label.id} className="badge rounded-pill text-bg-secondary">{label.label}</span>)}
                </div>
                <dl className="row small mb-3">
                    <dt className="col-sm-3">Assignees</dt>
                    <dd className="col-sm-9">{task.assignees?.map(({ label }) => label).join(', ') || 'Unassigned'}</dd>
                    <dt className="col-sm-3">Package</dt>
                    <dd className="col-sm-9">{task.package?.label ?? 'None'}</dd>
                    <dt className="col-sm-3">Reviewers</dt>
                    <dd className="col-sm-9 d-flex flex-wrap gap-2 mb-0">{task.reviewers?.length ? <ReviewBadges task={task} /> : 'None'}</dd>
                </dl>
                {loaded ? (
                    <>
                        <h6>Description</h6>
                        {loaded.description ? <SafeHtml html={loaded.description} /> : <p className="text-body-secondary mb-0">No description.</p>}
                        {loaded.notes && loaded.notes.length > 0 && <Notes notes={loaded.notes} />}
                    </>
                ) : isError ? (
                    <div className="alert alert-warning py-2 d-flex align-items-center justify-content-between mb-0" role="alert">
                        <span>The description and notes could not be loaded.</span>
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => void refetch()}>Retry</button>
                    </div>
                ) : isPending && <div className="text-center p-3"><span className="spinner-border spinner-border-sm" role="status" aria-label="Loading task" /></div>}
            </div>
        </AppModal>
    );
}
