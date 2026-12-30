import Dropdown from 'react-bootstrap/Dropdown';
import { isTodo, totalTime } from '@/entities/timeEntries/model';
import type { Project } from '@/entities/projects/api';
import { formatHours } from '@/shared/lib/duration';
import { useDashboard } from '../hooks/useDashboard';
import { dayOff, type Day } from '../model/calendar';
import { hidesEmptyDays, type VisibleDay } from '../model/filters';
import { toggleLeave } from '../state/preferences';
import { openDialog, setUi } from '../state/ui';

function dayLabel({ date }: Day): string {
    const number = date.getDate();
    const suffix = number >= 11 && number <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[number % 10] ?? 'th';
    return `${number}${suffix} (${date.toLocaleDateString(undefined, { weekday: 'short' })})`;
}

function DayActions({ day, label }: { day: Day; label: string }) {
    const date = day.dateStr;
    return (
        <Dropdown align="end">
            <Dropdown.Toggle size="sm" variant="outline-secondary" title="Day actions" aria-label={`Actions for ${label}`}>
                <i className="bi bi-three-dots-vertical" aria-hidden="true" />
            </Dropdown.Toggle>
            <Dropdown.Menu>
                {day.missingMs > 0 && (
                    <Dropdown.Item as="button" onClick={() => openDialog({ type: 'newEntry', date, timeSpent: day.missingMs })}><i className="bi bi-battery-charging me-2" />Fill missing hours</Dropdown.Item>
                )}
                <Dropdown.Item as="button" onClick={() => openDialog({ type: 'newTodo', date })}><i className="bi bi-check2-square me-2" />New To-Do</Dropdown.Item>
                <Dropdown.Item as="button" onClick={() => openDialog({ type: 'newEntry', date })}><i className="bi bi-plus-lg me-2" />New Entry</Dropdown.Item>
                <Dropdown.Item as="button" onClick={() => toggleLeave(date)}>
                    <i className={`bi bi-person-slash me-2 ${day.isLeave ? 'text-info' : 'text-muted'}`} />{day.isLeave ? 'Unmark as Leave' : 'Mark as Leave'}
                </Dropdown.Item>
            </Dropdown.Menu>
        </Dropdown>
    );
}

function MatrixRow({ visibleDay: { day, entries }, projects, dailyTargetMs }: { visibleDay: VisibleDay; projects: readonly Project[]; dailyTargetMs: number }) {
    const off = dayOff(day);
    const label = dayLabel(day);
    const where = `${label}${off ? `, ${off.title}` : ''}`;
    const cells = projects.map(project => ({ project, ms: totalTime(entries.filter(entry => entry.project.id === project.id)) }));
    const totalMs = cells.reduce((sum, cell) => sum + cell.ms, 0);
    const show = (ms: number) => ms > 0 ? formatHours(ms) : off ? '—' : '0h';
    const color = (ms: number) => ms > 0 ? 'text-success' : 'text-muted';
    const percentage = Math.min((totalMs / dailyTargetMs) * 100, 100);
    const progressColor = totalMs < dailyTargetMs ? 'bg-warning' : totalMs === dailyTargetMs ? 'bg-success' : 'bg-danger';
    const open = (projectId: string | null) => setUi({ matrixCell: { date: day.dateStr, projectId } });

    return (
        <tr className={off ? 'matrix-non-working-day' : ''}>
            <td className="fw-semibold monthly-matrix-day-cell">
                <button type="button" className="btn btn-link monthly-matrix-cell-button" aria-label={`Open entries for ${where}`} onClick={() => open(null)}>
                    <span>{label}</span>{' '}
                    {off && <span className={`badge ms-1 matrix-day-status ${off.label === 'Leave' ? 'text-bg-info' : 'text-bg-secondary'}`} title={off.title}>{off.label}</span>}
                </button>
            </td>
            {cells.map(({ project, ms }) => (
                <td key={project.id} className={`text-center align-middle monthly-matrix-cell ${color(ms)}`}>
                    <button type="button" className="btn btn-link monthly-matrix-cell-button" title={`${off ? `${off.title} · ` : ''}${project.name}: ${show(ms)}`} aria-label={`Open entries for ${project.name} on ${where}, ${show(ms)}`} onClick={() => open(project.id)}>
                        <span className="fw-semibold matrix-cell-value">{show(ms)}</span>
                    </button>
                </td>
            ))}
            <td className={`text-center align-middle monthly-matrix-total-cell ${color(totalMs)}`}>
                {day.isBusinessDay && totalMs > 0 ? (
                    <div className="d-flex align-items-center justify-content-center gap-2">
                        <div className="progress monthly-matrix-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}>
                            <div className={`progress-bar ${progressColor}`} style={{ width: `${percentage}%` }} />
                        </div>
                        <span className="fw-semibold matrix-cell-value">{show(totalMs)}</span>
                    </div>
                ) : <span className="fw-semibold matrix-cell-value text-muted">{show(totalMs)}</span>}
            </td>
            <td className="text-nowrap monthly-matrix-actions"><DayActions day={day} label={label} /></td>
        </tr>
    );
}

/** Hours per day and project. */
export function MatrixView() {
    const { visibleDays, visibleProjects, dailyTargetMs, filters } = useDashboard();
    const rows = visibleProjects.length ? visibleDays.filter(({ entries }) => !hidesEmptyDays(filters) || entries.length > 0) : [];
    return (
        <div className="card-body">
            <div className="small text-muted mb-3">
                <i className="bi bi-info-circle me-2" />{' '}
                Click any project/day cell to inspect its entries. Use the actions column to add a new entry for that day.
            </div>
            <div className="table-responsive">
                <table className="table table-sm align-middle mb-0 monthly-matrix-table">
                    <thead>
                        <tr>
                            <th scope="col">Day</th>
                            {visibleProjects.map(({ id, name }) => (
                                <th key={id} scope="col" className="text-center" title={name} aria-label={name}>{name.length > 15 ? `${name.slice(0, 15)}…` : name}</th>
                            ))}
                            <th scope="col" className="text-center">Total</th>
                            <th scope="col" className="text-nowrap">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(row => (
                            <MatrixRow
                                key={row.day.dateStr}
                                visibleDay={{ ...row, entries: row.entries.filter(entry => !isTodo(entry)) }}
                                projects={visibleProjects}
                                dailyTargetMs={dailyTargetMs}
                            />
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
