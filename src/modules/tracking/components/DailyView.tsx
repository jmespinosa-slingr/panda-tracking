import Collapse from 'react-bootstrap/Collapse';
import { useDashboard } from '../hooks/useDashboard';
import type { Suggestion } from '../model/suggestions';
import { useTrackingPreferences } from '../state/preferences';
import { toggleWeek, useTrackingUi } from '../state/ui';
import { DayCard } from './DayCard';

const NO_SUGGESTIONS: Suggestion[] = [];

/** The month as a list of days, grouped in collapsible weeks. */
export function DailyView() {
    const { visible, suggestions, dailyTargetMs, today, chips, filters } = useDashboard();
    const grouping = useTrackingPreferences(state => state.entryGroupingMode);
    const collapsedWeeks = useTrackingUi(state => state.collapsedWeeks);
    const searching = filters.filterByNotes.trim() !== '';

    return (
        <div id="entries">
            {visible.map(({ week, days }) => {
                const open = !collapsedWeeks.includes(week.id);
                return (
                    <div key={week.id}>
                        <h2 className="h5 mt-4">
                            <button type="button" className="btn btn-link w-100 d-flex justify-content-between align-items-center px-0 text-decoration-none" aria-controls={week.id} aria-expanded={open} onClick={() => toggleWeek(week.id)}>
                                <span>
                                    <span>{week.title}</span> <small className="text-body-secondary ms-2 fw-normal">{week.dateRange}</small>
                                </span>
                                <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-up'}`} aria-hidden="true" />
                            </button>
                        </h2>
                        <Collapse in={open}>
                            <div id={week.id}>
                                {days.filter(({ entries }) => !searching || entries.length > 0).map(visibleDay => (
                                    <DayCard
                                        key={visibleDay.day.dateStr}
                                        visibleDay={visibleDay}
                                        suggestions={visibleDay.day.isToday ? suggestions : NO_SUGGESTIONS}
                                        grouping={grouping}
                                        dailyTargetMs={dailyTargetMs}
                                        today={today}
                                        filtered={chips.length > 0}
                                    />
                                ))}
                            </div>
                        </Collapse>
                    </div>
                );
            })}
        </div>
    );
}
