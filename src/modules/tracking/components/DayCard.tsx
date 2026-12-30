import { memo } from 'react';
import { SCOPES, SCOPE_NAMES } from '@/entities/timeEntries/model';
import { formatDuration } from '@/shared/lib/duration';
import { isShallowEqual } from '@/shared/lib/equality';
import { useAppPreferences } from '@/shared/preferences/appPreferences';
import { canToggleLeave, isSameDay, type Day } from '../model/calendar';
import type { VisibleDay } from '../model/filters';
import { groupEntries, scopeTotals, type EntryGroupingMode } from '../model/stats';
import type { Suggestion } from '../model/suggestions';
import { toggleLeave } from '../state/preferences';
import { openDialog, useTrackingUi } from '../state/ui';
import { EntryItem } from './EntryItem';
import { SCOPE_STYLES } from './scopes';
import { SuggestionItem } from './SuggestionItem';

/** Logged time against the daily target; hovering splits it by scope. */
function DayProgress({ day, dailyTargetMs }: { day: Day; dailyTargetMs: number }) {
    if (day.durationMs <= 0) return null;
    const totals = scopeTotals(day.entries);
    const scopes = SCOPES.filter(scope => totals[scope] > 0);
    const percentage = day.isBusinessDay ? Math.min((day.durationMs / dailyTargetMs) * 100, 100) : 0;
    const color = day.durationMs < dailyTargetMs ? 'bg-warning' : day.durationMs === dailyTargetMs ? 'bg-success' : 'bg-danger';
    const summary = [`${formatDuration(day.durationMs)} logged`, ...scopes.map(scope => `${SCOPE_NAMES[scope]}: ${formatDuration(totals[scope])}`)].join(' · ');
    return (
        <div className="progress daily-progress" role="progressbar" style={{ width: 100, height: 20 }} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage} aria-valuetext={summary} title={summary} aria-label={`Logged time for ${day.title}`}>
            <div className={`progress-bar daily-progress-fill text-light ${color}`} style={{ width: `${percentage}%` }}>
                <span className="daily-progress-label">{formatDuration(day.durationMs)}</span>
                <div className="daily-progress-scopes">
                    {scopes.map(scope => (
                        <span key={scope} className={`daily-progress-scope ${SCOPE_STYLES[scope].background}`} style={{ width: `${(totals[scope] / day.durationMs) * 100}%` }} title={`${SCOPE_NAMES[scope]}: ${formatDuration(totals[scope])}`}>
                            {formatDuration(totals[scope])}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}

function DayIcons({ day }: { day: Day }) {
    const icon = (name: string, title?: string) => <span title={title}><i className={`bi ${name}`} /> </span>;
    return (
        <>
            {day.isLeave && icon('bi-person-slash text-info', 'Leave')}
            {day.holiday && !day.isLeave && icon('bi-calendar-x-fill text-warning', day.holiday)}
            {day.isWeekend && icon('bi-calendar-x-fill text-danger', 'Weekend')}
            {day.isBusinessDay && icon('bi-calendar-check-fill text-primary')}
        </>
    );
}

interface DayCardProps {
    visibleDay: VisibleDay;
    suggestions: Suggestion[];
    grouping: EntryGroupingMode;
    dailyTargetMs: number;
    today: string;
    filtered: boolean;
}

/** The days are rebuilt after every change, so compare what they contain to redraw only the ones that changed. */
function isSameCard(before: DayCardProps, after: DayCardProps): boolean {
    const { visibleDay: a, ...rest } = before;
    const { visibleDay: b, ...others } = after;
    return isShallowEqual(rest, others) && isShallowEqual(a.entries, b.entries) && isSameDay(a.day, b.day);
}

export const DayCard = memo(function DayCard({ visibleDay: { day, entries }, suggestions, grouping, dailyTargetMs, today, filtered }: DayCardProps) {
    const { dateStr: date, title } = day;
    const selected = useTrackingUi(state => state.selectedDate === date);
    const focusable = useAppPreferences(state => state.keybindingsEnabled);
    const classes = [
        'card shadow-sm mt-3',
        day.isToday && 'border-primary',
        day.holiday && !day.isLeave && 'border-warning',
        day.isWeekend && 'border-danger',
        day.isLeave && 'border-info',
        selected && 'selected-day',
    ].filter(Boolean).join(' ');

    return (
        <div id={date} tabIndex={focusable ? 0 : undefined} className={classes} style={{ outline: 'none' }}>
            <div className="card-header d-flex justify-content-between align-items-center">
                <h6 className="card-title mb-0"><DayIcons day={day} /><span>{title}</span></h6>
                <div className="d-flex align-items-center">
                    <DayProgress day={day} dailyTargetMs={dailyTargetMs} />
                    {canToggleLeave(day) && (
                        <button className="btn btn-sm py-0 px-1 me-2" onClick={() => toggleLeave(date)} title={day.isLeave ? 'Unmark as Leave' : 'Mark as Leave'} aria-label={`${day.isLeave ? 'Unmark' : 'Mark'} ${title} as leave`}>
                            <i className={`bi bi-person-slash ${day.isLeave ? 'text-info' : 'text-muted'}`} />
                        </button>
                    )}
                    {day.isBusinessDay && (
                        <>
                            {day.missingMs > 0 && (
                                <button className="btn btn-sm btn-outline-primary ms-2" type="button" title="Fill Missing Hours" aria-label={`Fill missing hours for ${title}: ${formatDuration(day.missingMs)} remaining`} onClick={() => openDialog({ type: 'newEntry', date, timeSpent: day.missingMs })}>
                                    <i className="bi bi-battery-charging" />{' '}
                                </button>
                            )}
                            <button className="btn btn-sm btn-outline-secondary ms-2" type="button" title="New To-Do" aria-label="Add a To-Do" onClick={() => openDialog({ type: 'newTodo', date })}>
                                <i className="bi bi-check2-square" />
                            </button>
                            <button className="btn btn-sm btn-primary ms-2" type="button" title="New Entry" aria-label="Add a time entry" onClick={() => openDialog({ type: 'newEntry', date })}>
                                <i className="bi bi-plus-lg" />
                            </button>
                        </>
                    )}
                </div>
            </div>
            <div className="card-body">
                {entries.length > 0 || suggestions.length > 0 ? (
                    <ul className="list-group list-group-flush">
                        {groupEntries(entries, suggestions, grouping).flatMap(group => [
                            group.label && <li key={`group-${group.label}`} className="list-group-item bg-body-tertiary fw-semibold small px-0 py-2">{group.label}</li>,
                            ...group.entries.map(entry => <EntryItem key={entry.id} entry={entry} today={today} />),
                            ...group.suggestions.map(item => <SuggestionItem key={`${item.scope}-${item.targetId}`} suggestion={item} />),
                        ])}
                    </ul>
                ) : (
                    <div className="text-center text-body-secondary p-3">
                        <span>{filtered ? 'No entries match the current filters.' : 'No entries logged for this day yet.'}</span>
                    </div>
                )}
            </div>
        </div>
    );
}, isSameCard);
