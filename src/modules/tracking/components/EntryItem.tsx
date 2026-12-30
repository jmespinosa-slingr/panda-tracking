import ButtonGroup from 'react-bootstrap/ButtonGroup';
import Dropdown from 'react-bootstrap/Dropdown';
import { isTodo, scopeOf, targetLabel, type TimeEntry } from '@/entities/timeEntries/model';
import { useNow } from '@/shared/hooks/useClock';
import { formatDuration, formatElapsed, HALF_HOUR_MS, HOUR_MS } from '@/shared/lib/duration';
import { elapsed, type Timer } from '../model/timers';
import { adjustTime } from '../state/actions';
import { discardTimer, stopTimer, toggleTimer, useTimer } from '../state/timers';
import { openDialog, useTrackingUi } from '../state/ui';
import { SCOPE_STYLES } from './scopes';

/** Notes with their hashtags shown as badges. */
function Notes({ text }: { text: string }) {
    return text.split(/(#\w+)/g).map((part, index) => index % 2
        ? <span key={index} className="badge bg-secondary text-dark me-1">{part}</span>
        : part);
}

function TimerBadge({ timer, className, style }: { timer: Timer; className: string; style?: React.CSSProperties }) {
    const now = useNow();
    return (
        <span className={`badge ${className} ${timer.startedAt === null ? 'text-bg-secondary' : 'text-bg-warning'}`} style={style}>
            {formatElapsed(elapsed(timer, now))}
        </span>
    );
}

/** Timer actions for entries of other days, which don't get a start button of their own. */
function TimerMenuItems({ entry, timer, disabled }: { entry: TimeEntry; timer: Timer | undefined; disabled: boolean }) {
    const running = Boolean(timer && timer.startedAt !== null);
    return (
        <>
            <Dropdown.Item as="button" disabled={disabled} onClick={() => toggleTimer(entry.id, entry.notes ?? '')}>
                <i className={`bi me-2 ${running ? 'bi-pause-fill' : 'bi-play-fill'}`} />
                {running ? 'Pause timer' : timer ? 'Resume timer' : 'Start timer'}
            </Dropdown.Item>
            {timer && (
                <>
                    <Dropdown.Item as="button" disabled={disabled} onClick={() => void stopTimer(entry.id)}><i className="bi bi-stop-fill me-2" />Stop timer and log</Dropdown.Item>
                    <Dropdown.Item as="button" disabled={disabled} onClick={() => discardTimer(entry.id)}><i className="bi bi-x-circle me-2" />Discard timer</Dropdown.Item>
                </>
            )}
        </>
    );
}

interface EntryItemProps { entry: TimeEntry; today: string }

/** A logged entry or To-Do with its actions. */
export function EntryItem({ entry, today }: EntryItemProps) {
    const selected = useTrackingUi(state => state.selectedEntryId === entry.id);
    const timerStopping = useTrackingUi(state => state.timerStopping);
    const timer = useTimer(entry.id);
    const isToday = entry.date === today;
    const scope = scopeOf(entry);
    const target = targetLabel(entry);
    const startButton = isToday && !timer;
    const joined = startButton ? '' : 'rounded-start';

    const start = startButton && (
        <button className="btn btn-outline-success" type="button" title="Start timer" aria-label="Start timer" disabled={timerStopping} onClick={() => toggleTimer(entry.id, entry.notes ?? '')}>
            <i className="bi bi-play-fill" />
        </button>
    );

    if (isTodo(entry)) {
        return (
            <li id={`entry-${entry.id}`} className={`list-group-item px-0 todo-entry ${selected ? 'selected-entry' : ''}`}>
                <div className="d-flex justify-content-between align-items-start">
                    <div>
                        <div className="fw-bold">
                            <span className="me-2 bi-check2-square text-secondary" /> <span>{entry.project.label}</span>
                        </div>
                        {scope !== 'global' && (
                            <div className="small text-body-secondary">{scope === 'task' ? 'Task' : 'Support ticket'}: {target}</div>
                        )}
                        <p style={{ whiteSpace: 'pre-wrap' }} className="text-muted small mb-0 mt-1">{entry.notes}</p>
                    </div>
                    <div className="flex-shrink-0 text-end">
                        {timer && <TimerBadge timer={timer} className="d-block mb-1 ms-auto" style={{ width: 'fit-content' }} />}
                        <div className="btn-group btn-group-sm">
                            {start}
                            <button className={`btn btn-success ${joined}`} title="Log time for this To-Do" aria-label="Log time for this To-Do" onClick={() => openDialog({ type: 'edit', entry, timeSpent: HOUR_MS })}>
                                <i className="bi bi-check-lg me-1" aria-hidden="true" />
                            </button>
                            <button className="btn btn-secondary" title="Edit To-Do" aria-label="Edit To-Do" onClick={() => openDialog({ type: 'edit', entry })}>
                                <i className="bi bi-pencil-square" aria-hidden="true" />
                            </button>
                            <button className="btn btn-secondary" title="Reschedule To-Do" aria-label="Reschedule To-Do" onClick={() => openDialog({ type: 'move', entry })}>
                                <i className="bi bi-calendar-event me-1" aria-hidden="true" />
                            </button>
                            <button className="btn btn-danger" title="Discard To-Do" aria-label="Discard To-Do" onClick={() => openDialog({ type: 'remove', entry })}>
                                <i className="bi bi-trash me-1" aria-hidden="true" />
                            </button>
                            {!isToday && (
                                <Dropdown as={ButtonGroup} align="end">
                                    <Dropdown.Toggle variant="secondary" title="More actions" aria-label="More To-Do actions" />
                                    <Dropdown.Menu><TimerMenuItems entry={entry} timer={timer} disabled={timerStopping} /></Dropdown.Menu>
                                </Dropdown>
                            )}
                        </div>
                    </div>
                </div>
            </li>
        );
    }

    return (
        <li id={`entry-${entry.id}`} className={`list-group-item px-0 ${selected ? 'selected-entry' : ''}`}>
            <div className="d-flex justify-content-between align-items-center">
                <div>
                    <div className="fw-bold">
                        <span className={`me-2 ${SCOPE_STYLES[scope].icon} ${SCOPE_STYLES[scope].text}`} title={target} /> <span>{entry.project.label}</span>
                        {scope !== 'global' && <> <span className="text-muted small">{target}</span></>}
                    </div>
                </div>
                <div className="d-flex align-items-center">
                    <i className="bi bi-stopwatch me-1" />
                    <strong>{formatDuration(entry.timeSpent)}</strong>
                    {timer && <TimerBadge timer={timer} className="ms-2" />}
                </div>
            </div>
            <div className="d-flex justify-content-between align-items-start mt-2">
                <p style={{ whiteSpace: 'pre-wrap' }} className="text-muted small mb-0 me-3"><Notes text={entry.notes ?? ''} /></p>
                <div className="flex-shrink-0">
                    <div className="btn-group btn-group-sm">
                        {start}
                        <button className={`btn btn-secondary ${joined}`} title="Subtract 30m" aria-label="Subtract 30 minutes" onClick={() => void adjustTime(entry, -HALF_HOUR_MS)}>
                            <i className="bi bi-dash" aria-hidden="true" />
                        </button>
                        <button className="btn btn-secondary" title="Add 30m" aria-label="Add 30 minutes" onClick={() => void adjustTime(entry, HALF_HOUR_MS)}>
                            <i className="bi bi-plus" aria-hidden="true" />
                        </button>
                        <Dropdown as={ButtonGroup} align="end">
                            <Dropdown.Toggle variant="secondary" title="More actions" aria-label="More entry actions" />
                            <Dropdown.Menu>
                                <Dropdown.Item as="button" onClick={() => openDialog({ type: 'edit', entry })}><i className="bi bi-pencil-square me-2" />Edit</Dropdown.Item>
                                <Dropdown.Item as="button" onClick={() => openDialog({ type: 'copy', entry })}><i className="bi bi-copy me-2" />Copy</Dropdown.Item>
                                <Dropdown.Item as="button" onClick={() => openDialog({ type: 'move', entry })}><i className="bi bi-calendar-event me-2" />Move</Dropdown.Item>
                                <Dropdown.Item as="button" className="text-danger" onClick={() => openDialog({ type: 'remove', entry })}><i className="bi bi-trash me-2" />Remove</Dropdown.Item>
                                {!isToday && (
                                    <>
                                        <Dropdown.Divider />
                                        <TimerMenuItems entry={entry} timer={timer} disabled={timerStopping} />
                                    </>
                                )}
                            </Dropdown.Menu>
                        </Dropdown>
                    </div>
                </div>
            </div>
        </li>
    );
}
