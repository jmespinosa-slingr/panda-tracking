import Dropdown from 'react-bootstrap/Dropdown';
import { SCOPES, SCOPE_NAMES } from '@/entities/timeEntries/model';
import { addToast } from '@/shared/ui/toasts';
import { CheckField } from '@/shared/ui/CheckField';
import { useDashboard, type Dashboard } from '../hooks/useDashboard';
import { buildCsv } from '../model/csv';
import type { ViewRange } from '../model/filters';
import { logToday } from '../state/navigation';
import { clearFilters, setPreferences, useTrackingPreferences } from '../state/preferences';
import { openDialog, useTrackingUi } from '../state/ui';

const SCOPE_INPUT_IDS = { global: 'scopeGlobal', task: 'scopeTask', supportTicket: 'scopeTicket' };

function exportCsv({ visible }: Dashboard): void {
    const csv = buildCsv(visible);
    if (!csv) {
        addToast('No visible entries to export.', 'info', 'Export');
        return;
    }
    const { year, month } = useTrackingUi.getState();
    const monthName = new Date(year, month, 1).toLocaleString('default', { month: 'long' });
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `time-entries-${monthName}-${year}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast('Your time entries have been exported.', 'success', 'Export Successful');
}

/** Actions and filters for the list of entries. */
export function Toolbar() {
    const dashboard = useDashboard();
    const { filters, chips, visibleDays, visibleProjects, isCurrentMonth, busy } = dashboard;
    const viewRange = useTrackingPreferences(state => state.viewRange);
    const holidaysEnabled = useTrackingPreferences(state => state.argentinaHolidaysEnabled);
    const count = visibleDays.reduce((sum, { entries }) => sum + entries.length, 0);

    return (
        <>
            <div className="d-md-flex justify-content-between align-items-center mb-3">
                <h2 className="h5 mb-2 mb-md-0">Time entries</h2>
                <div className="d-flex align-items-center flex-wrap justify-content-start justify-content-md-end" style={{ gap: '0.5rem' }}>
                    <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => openDialog({ type: 'settings' })}>
                        <i className="bi bi-sliders" /> Settings
                    </button>
                    <button onClick={() => void logToday()} disabled={busy} className="btn btn-sm btn-outline-primary" title="Log an entry for today">
                        <i className="bi bi-calendar-event" /> Log Today
                    </button>
                    <button onClick={() => exportCsv(dashboard)} disabled={busy} className="btn btn-sm btn-outline-success" title="Export visible entries to CSV">
                        <i className="bi bi-file-earmark-spreadsheet" /> Export
                    </button>
                </div>
            </div>
            <div className="row mb-3 g-3 align-items-end">
                <div className="col-md-2 d-flex justify-content-md-end">
                    <Dropdown className="w-100 w-md-auto">
                        <Dropdown.Toggle size="sm" variant="outline-secondary" className="w-100">Hide/Show{' '}</Dropdown.Toggle>
                        <Dropdown.Menu align="end" className="p-3" style={{ minWidth: 240 }}>
                            <CheckField id="filterHideLeaveDays" label="Hide Leaves" className="mb-2" labelClassName="small" checked={filters.filterHideLeaveDays} onChange={filterHideLeaveDays => setPreferences({ filterHideLeaveDays })} />
                            {holidaysEnabled && (
                                <CheckField id="filterHideHolidays" label="Hide holidays" className="mb-2" labelClassName="small" checked={filters.filterHideHolidays} onChange={filterHideHolidays => setPreferences({ filterHideHolidays })} />
                            )}
                            <CheckField id="hideWeekends" label="Hide Weekends" className="mb-2" labelClassName="small" checked={filters.hideWeekends} onChange={hideWeekends => setPreferences({ hideWeekends })} />
                            {isCurrentMonth && (
                                <CheckField id="filterMissingHours" label="Show days below target" className="mb-2" labelClassName="small" checked={filters.filterMissingHours} onChange={filterMissingHours => setPreferences({ filterMissingHours })} />
                            )}
                        </Dropdown.Menu>
                    </Dropdown>
                </div>
                {isCurrentMonth && (
                    <div className="col-md-2">
                        <div className="input-group input-group-sm" style={{ maxWidth: 300 }}>
                            <label className="input-group-text small" htmlFor="viewRangeSelect">Current</label>
                            <select id="viewRangeSelect" className="form-select form-select-sm" aria-label="Current time range" value={viewRange} onChange={event => setPreferences({ viewRange: event.target.value as ViewRange })}>
                                <option value="month">Month</option>
                                <option value="week">Week</option>
                                <option value="day">Day</option>
                            </select>
                        </div>
                    </div>
                )}
            </div>
            <div className="row mb-3 g-3 align-items-end">
                <div className="col-md-4">
                    <div className="input-group input-group-sm">
                        <span className="input-group-text"><i className="bi bi-search" /></span>
                        <input
                            type="search"
                            className="form-control"
                            aria-label="Search entries"
                            placeholder="Search notes, projects, or tasks (comma-separated)…"
                            value={filters.filterByNotes}
                            onChange={event => setPreferences({ filterByNotes: event.target.value })}
                        />
                    </div>
                </div>
                <div className="col-md-4">
                    <select className="form-select form-select-sm" aria-label="Filter by project" value={filters.filterByProject ?? ''} onChange={event => setPreferences({ filterByProject: event.target.value || null })}>
                        <option value="">All projects</option>
                        {visibleProjects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </select>
                </div>
                <div className="col-md-4 d-flex justify-content-md-end">
                    <Dropdown className="w-100 w-md-auto">
                        <Dropdown.Toggle size="sm" variant="outline-secondary" className="w-100">Filter scopes{' '}</Dropdown.Toggle>
                        <Dropdown.Menu align="end" className="p-3" style={{ minWidth: 200 }}>
                            {SCOPES.map(scope => (
                                <CheckField
                                    key={scope}
                                    id={SCOPE_INPUT_IDS[scope]}
                                    label={SCOPE_NAMES[scope]}
                                    className={scope === 'supportTicket' ? '' : 'mb-2'}
                                    labelClassName="small"
                                    checked={filters.filterByScope[scope]}
                                    onChange={checked => setPreferences({ filterByScope: { ...filters.filterByScope, [scope]: checked } })}
                                />
                            ))}
                        </Dropdown.Menu>
                    </Dropdown>
                </div>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3" aria-live="polite" aria-atomic="true">
                <span className="small text-body-secondary">Entries shown: {count}</span>
                {chips.map(chip => (
                    <span key={chip.label} className="badge rounded-pill text-bg-secondary d-inline-flex align-items-center gap-1">
                        <span>{chip.label}</span>
                        <button type="button" className="btn-close btn-close-white filter-chip-close" aria-label={`Remove filter: ${chip.label}`} onClick={() => setPreferences(chip.clear)} />
                    </span>
                ))}
                {chips.length > 0 && <button type="button" className="btn btn-sm btn-link py-0" onClick={clearFilters}>Clear all</button>}
            </div>
        </>
    );
}
