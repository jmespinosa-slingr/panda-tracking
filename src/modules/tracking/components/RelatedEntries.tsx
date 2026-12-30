import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { relatedEntriesQuery } from '@/entities/timeEntries/api';
import { isTodo, totalTime } from '@/entities/timeEntries/model';
import { formatShortDate } from '@/shared/lib/dates';
import { formatDuration } from '@/shared/lib/duration';
import { targetId, type Target } from '../model/drafts';

/** The user's other entries for the chosen task or ticket. */
export function RelatedEntries({ target, excludeId }: { target: Target; excludeId?: string }) {
    const id = targetId(target);
    const [expanded, setExpanded] = useState(false);
    const { data, isFetching, isError, refetch } = useQuery(relatedEntriesQuery(target.scope, id));
    if (!id) return null;

    const entries = (data ?? []).filter(entry => entry.id !== excludeId);
    const ready = !isFetching && !isError;
    return (
        <div className="related-entries-panel border rounded bg-body-tertiary p-2 mt-3">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <button type="button" className="btn btn-link related-entries-toggle p-0 text-body text-decoration-none small fw-semibold" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    <i className={`bi me-1 ${expanded ? 'bi-chevron-down' : 'bi-chevron-right'}`} aria-hidden="true" />Other entries
                </button>
                {ready && entries.length > 0 && (
                    <span className="badge text-bg-secondary">{formatDuration(totalTime(entries))} total · {entries.length} {entries.length === 1 ? 'entry' : 'entries'}</span>
                )}
            </div>
            {expanded && (
                <div>
                    {isFetching && (
                        <div className="small text-body-secondary mt-2"><span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />Loading related entries…</div>
                    )}
                    {isError && !isFetching && (
                        <div className="alert alert-warning py-2 mb-0 mt-2 small" role="alert">
                            Could not load entries related to this task or ticket.
                            <button type="button" className="btn btn-sm btn-outline-secondary ms-2" onClick={() => void refetch()}>Retry</button>
                        </div>
                    )}
                    {ready && entries.length === 0 && <div className="small text-body-secondary mt-2">No other entries for this task or ticket yet.</div>}
                    {ready && entries.length > 0 && (
                        <div className="related-entries-list mt-2">
                            {entries.map(entry => {
                                const notes = entry.notes || 'No notes';
                                return (
                                    <div key={entry.id} className="related-entry d-flex align-items-start justify-content-between gap-2 py-1 border-top">
                                        <div className="min-w-0">
                                            <div className="small fw-semibold">{entry.date ? formatShortDate(entry.date) : 'Unknown date'}</div>
                                            <div className="small text-body-secondary text-truncate" title={notes}>{notes}</div>
                                        </div>
                                        <span className="badge text-bg-light border flex-shrink-0">{isTodo(entry) ? 'To-Do' : formatDuration(entry.timeSpent)}</span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
