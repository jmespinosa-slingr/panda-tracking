import { useNow } from '@/shared/hooks/useClock';
import { formatElapsed } from '@/shared/lib/duration';
import { elapsed, timerLabel } from '../model/timers';
import { setPreferences, useTrackingPreferences } from '../state/preferences';
import { discardTimer, findLoadedEntry, stopTimer, toggleTimer } from '../state/timers';
import { useTrackingUi } from '../state/ui';

function TimerList() {
    const now = useNow();
    const timers = useTrackingPreferences(state => state.activeTimer);
    const stopping = useTrackingUi(state => state.timerStopping);
    return (
        <ul className="list-group list-group-flush overflow-auto">
            {timers.map(timer => {
                const paused = timer.startedAt === null;
                const label = timerLabel(findLoadedEntry(timer.entryId)?.notes ?? timer.notes);
                const toggleLabel = paused ? 'Resume timer' : 'Pause timer';
                return (
                    <li key={timer.entryId} className="list-group-item d-flex align-items-center justify-content-between gap-2 py-2">
                        <div className="text-truncate me-2">
                            <div className="small text-truncate" title={label}>{label}</div>
                            <code>{formatElapsed(elapsed(timer, now))}</code>{' '}
                            <span className={`badge ms-1 ${paused ? 'text-bg-secondary' : 'text-bg-warning'}`}>{paused ? 'Paused' : 'Running'}</span>
                        </div>
                        <div className="btn-group btn-group-sm flex-shrink-0">
                            <button className={`btn ${paused ? 'btn-outline-success' : 'btn-outline-primary'}`} type="button" disabled={stopping} title={toggleLabel} aria-label={toggleLabel} onClick={() => toggleTimer(timer.entryId)}>
                                <i className={`bi ${paused ? 'bi-play-fill' : 'bi-pause-fill'}`} />
                            </button>
                            <button className="btn btn-outline-danger" type="button" disabled={stopping} title="Stop timer and add time" aria-label="Stop timer and add time" onClick={() => void stopTimer(timer.entryId)}>
                                <i className="bi bi-stop-fill" aria-hidden="true" />
                            </button>
                            <button className="btn btn-outline-secondary" type="button" disabled={stopping} title="Discard timer without adding time" aria-label="Discard timer without adding time" onClick={() => discardTimer(timer.entryId)}>
                                <i className="bi bi-x-circle" aria-hidden="true" />
                            </button>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

/** Floating list of running and paused timers, available in every tool. */
export function TimerPanel() {
    const count = useTrackingPreferences(state => state.activeTimer.length);
    const minimized = useTrackingPreferences(state => state.timerPanelMinimized);
    if (count === 0) return null;
    const label = minimized ? 'Expand timers' : 'Minimize timers';
    return (
        <aside className="timer-floating-panel card shadow" aria-label="Entry timers">
            <div className="card-header d-flex justify-content-between align-items-center py-2">
                <strong><i className="bi bi-stopwatch me-2" />Timers</strong>
                <div className="d-flex align-items-center gap-2">
                    <span className="badge text-bg-secondary">{count}</span>
                    <button type="button" className="btn btn-sm btn-outline-secondary py-0" title={label} aria-label={label} aria-expanded={!minimized} onClick={() => setPreferences({ timerPanelMinimized: !minimized })}>
                        <i className={`bi ${minimized ? 'bi-chevron-up' : 'bi-dash-lg'}`} />
                    </button>
                </div>
            </div>
            {!minimized && <TimerList />}
        </aside>
    );
}
