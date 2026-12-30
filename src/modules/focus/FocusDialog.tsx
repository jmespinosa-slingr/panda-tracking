import './focus.css';
import { useDocumentKeydown } from '@/shared/hooks/useDocumentKeydown';
import { isFieldFocused } from '@/shared/lib/dom';
import { MINUTE_MS } from '@/shared/lib/duration';
import { AppModal } from '@/shared/ui/AppModal';
import { DurationInput } from '@/shared/ui/DurationInput';
import { closeFocus, formatRemaining, MAX_DURATION, MIN_DURATION, restartFocus, setDuration, startFocus, stopFocus, useFocus } from './state';

export function FocusDialog() {
    const { open, durationMs, endsAt, remaining, finished } = useFocus();
    const running = endsAt !== null;
    const progress = Math.max(0, Math.min(100, Math.round((1 - remaining * 1000 / durationMs) * 100)));

    useDocumentKeydown(event => {
        if (isFieldFocused() || event.ctrlKey || event.metaKey) return;
        const action = { h: closeFocus, ...(running && { r: restartFocus, s: stopFocus }) }[event.key];
        if (!action) return;
        event.preventDefault();
        action();
    }, open);

    return (
        <AppModal id="pomodoroModal" show={open} onHide={closeFocus} backdrop="static" centered dialogClassName="focus-modal-dialog" contentClassName="focus-modal-content">
            <div className="modal-header focus-modal-header">
                <span className="focus-modal-icon"><i className="bi bi-stopwatch-fill" aria-hidden="true" /></span>
                <div>
                    <h5 className="modal-title" id="pomodoroModalLabel">Focus Session</h5>
                    <p className="small text-body-secondary mb-0">
                        {finished ? 'Session complete' : running ? 'Stay with your task. You’re doing great.' : 'Set aside time for uninterrupted work.'}
                    </p>
                </div>
            </div>
            <div className="modal-body focus-modal-body text-center">
                <div className="focus-timer-label">{finished ? 'Time is up' : running ? 'Time remaining' : 'Ready when you are'}</div>
                <div className={`focus-timer-value ${finished ? 'is-finished' : ''}`} role="timer" aria-live="off">{formatRemaining(remaining)}</div>
                {running ? (
                    <div className="progress focus-progress mx-auto" role="progressbar" aria-label="Focus session progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                        <div className={`progress-bar ${finished ? 'bg-danger' : ''}`} style={{ width: `${progress}%` }} />
                    </div>
                ) : (
                    <div className="focus-duration-panel mx-auto">
                        <label htmlFor="pomodoroDuration" className="form-label">Session length</label>
                        <DurationInput id="pomodoroDuration" label="Focus duration, in hours and minutes" placeholder="e.g. 50m" step={10 * MINUTE_MS} roundTo={MINUTE_MS} min={MIN_DURATION} max={MAX_DURATION} stopAtLimits value={durationMs} onChange={setDuration} describedBy="pomodoroDurationHelp" />
                        <div id="pomodoroDurationHelp" className="form-text">
                            Enter any whole-minute duration, such as <code>1m</code> or <code>1h 20m</code>. Buttons adjust by 10 minutes.
                        </div>
                    </div>
                )}
            </div>
            <div className="modal-footer focus-modal-footer">
                {running ? (
                    <>
                        <button type="button" className="btn btn-danger" onClick={stopFocus}><i className="bi bi-stop-fill me-1" aria-hidden="true" />Stop</button>
                        <button type="button" className="btn btn-outline-secondary" onClick={restartFocus}><i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />Restart</button>
                        <button type="button" className="btn btn-secondary" onClick={closeFocus}>Hide</button>
                    </>
                ) : (
                    <>
                        <button type="button" className="btn btn-success btn-lg" data-confirm onClick={startFocus}><i className="bi bi-play-fill me-1" aria-hidden="true" />Start focus</button>
                        <button type="button" className="btn btn-outline-secondary" onClick={closeFocus}>Cancel</button>
                    </>
                )}
            </div>
        </AppModal>
    );
}
