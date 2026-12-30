import { useEffect, useRef, useState } from 'react';
import { HOURS_PER_POINT, storyPoints } from '@/entities/tasks/model';
import { referenceSprints, usualPoints, type Person } from '../model/planner';
import { sprintName, type Sprint } from '../model/sprints';
import { HISTORY_SIZES, setBacklogPreferences, useBacklogPreferences } from '../state/preferences';

/** With more columns than this, only `R12` fits under each one. */
const LONG_NAMES = 12;
/** There are colors for this many people. The rest share the last one. */
const COLORS = 7;

interface Part { id: string; label: string; color: string; points: number }

/** A sprint's points by person. Shared tasks are split, so the parts add up to the total. */
function partsOf(sprint: Sprint, people: readonly Person[]): Part[] {
    const shares = new Map<string, number>();
    for (const task of sprint.items) {
        const assignees = task.assignees ?? [];
        for (const { id } of assignees) shares.set(id, (shares.get(id) ?? 0) + storyPoints([task]) / assignees.length);
    }
    const parts = people.slice(0, COLORS).map(({ id, label }, index) => ({ id, label, color: `var(--series-${index + 1})`, points: shares.get(id) ?? 0 }));
    const others = people.slice(COLORS).reduce((sum, { id }) => sum + (shares.get(id) ?? 0), 0);
    return [...parts, { id: 'others', label: 'Others', color: 'var(--series-8)', points: others }, { id: 'nobody', label: 'Nobody', color: 'var(--bs-secondary-color)', points: sprint.unassigned }];
}

const brief = (sprint: Sprint): string => sprintName(sprint).replace('Release ', 'R');
const short = (points: number): string => String(Math.round(points * 10) / 10);

/** Points of the last sprints, in total and by person. */
export function History({ sprints, sprint, people, loading, failed, onRetry }: { sprints: readonly Sprint[]; sprint: Sprint; people: readonly Person[]; loading: boolean; failed: boolean; onRetry: () => void }) {
    const size = Number(useBacklogPreferences(state => state.historySize));
    /** How many of the newest sprints are left out, after going back in time. */
    const [skipped, setSkipped] = useState(0);
    const box = useRef<HTMLDivElement>(null);
    const all = sprints.filter(({ tasks }) => tasks > 0);
    const count = size || all.length;
    const oldest = Math.max(0, all.length - count);
    const start = Math.min(skipped, oldest);
    const shown = all.slice(start, start + count).reverse();
    const [first, last] = [shown[0], shown.at(-1)];
    // When they don't all fit, the newest ones are the first to see.
    useEffect(() => { if (box.current) box.current.scrollLeft = box.current.scrollWidth; }, [count, start, loading]);
    const reference = referenceSprints(sprints, sprint);
    const usual = usualPoints(reference);
    const top = Math.max(1, usual ?? 0, ...shown.map(({ points }) => points)) * 1.12;
    const height = (points: number) => `${points / top * 100}%`;
    const columns = shown.map(item => ({ item, parts: partsOf(item, people).filter(({ points }) => points > 0) }));
    const legend = [...new Map(columns.flatMap(({ parts }) => parts).map(part => [part.id, part])).values()];
    const rows = people.filter(({ id }) => shown.some(item => item.people.has(id)));

    if (failed) {
        return (
            <div className="alert alert-warning py-2 d-flex align-items-center justify-content-between" role="alert">
                <span>Past sprints could not be loaded.</span>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onRetry}>Retry</button>
            </div>
        );
    }
    if (loading) return <div className="text-center p-5"><span className="spinner-border" role="status" aria-label="Loading past sprints" /></div>;
    if (!first || !last) return <div className="alert alert-info">This project has no sprints with tasks yet.</div>;
    return (
        <section className="card shadow-sm history" aria-label="Points by sprint">
            <div className="card-header d-flex flex-wrap align-items-center gap-3">
                <h2 className="h6 mb-0 me-auto">Points by sprint</h2>
                {legend.map(({ id, label, color }) => <span key={id} className="small"><i className="legend-mark" style={{ background: color }} />{label}</span>)}
            </div>
            <div className="history-range">
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={start >= oldest} onClick={() => setSkipped(Math.min(start + count, oldest))}><i className="bi bi-chevron-left" aria-hidden="true" /> Older</button>
                <span aria-live="polite">{first === last ? sprintName(first) : `${sprintName(first)} to ${sprintName(last)}`} <span className="text-body-secondary">· {shown.length} of {all.length}</span></span>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={start === 0} onClick={() => setSkipped(Math.max(0, start - count))}>Newer <i className="bi bi-chevron-right" aria-hidden="true" /></button>
                <label className="ms-auto d-flex align-items-center gap-2 small">Show
                    <select className="form-select form-select-sm w-auto" value={size} onChange={event => setBacklogPreferences({ historySize: event.target.value })}>
                        {HISTORY_SIZES.map(option => <option key={option} value={option}>{option ? `${option} releases` : 'All releases'}</option>)}
                    </select>
                </label>
            </div>
            <div ref={box} className="history-scroll">
                <div className="history-plot" style={{ minWidth: `${shown.length * 3 + 14}rem` }}>
                    <div className="history-chart">
                        {columns.map(({ item, parts }) => (
                            <div key={item.id} className={`history-bar ${item.finished ? '' : 'unfinished'}`}>
                                <strong>{item.points}</strong>
                                {[...parts].reverse().map(({ id, label, color, points }) => (
                                    <span key={id} className="history-part" style={{ height: height(points), background: color }} title={`${label}, ${sprintName(item)}: ${short(points)} points, ${short(points * HOURS_PER_POINT)}h`} />
                                ))}
                            </div>
                        ))}
                        {usual !== null && <div className="history-usual" style={{ bottom: height(usual) }}><span>average of {[...reference].reverse().map(brief).join(', ')}: {usual}</span></div>}
                    </div>
                    <div className="history-names">
                        {shown.map(item => <span key={item.id}>{shown.length > LONG_NAMES ? brief(item) : sprintName(item)}{!item.finished && <span className="d-block text-body-secondary">not finished</span>}</span>)}
                    </div>
                </div>
            </div>
            <div className="table-responsive border-top">
                <table className="table table-sm mb-0">
                    <thead><tr><th scope="col">Points</th>{shown.map(item => <th key={item.id} scope="col">{brief(item)}</th>)}<th scope="col">Average</th></tr></thead>
                    <tbody>
                        {rows.map(({ id, label }) => (
                            <tr key={id}><th scope="row" className="fw-normal">{label}</th>{shown.map(item => <td key={item.id}>{item.people.get(id)?.points ?? 0}</td>)}<td>{usualPoints(reference, id) ?? '–'}</td></tr>
                        ))}
                    </tbody>
                    <tfoot><tr><th scope="row">Total</th>{shown.map(item => <td key={item.id}><strong>{item.points}</strong></td>)}<td><strong>{usual ?? '–'}</strong></td></tr></tfoot>
                </table>
            </div>
            <p className="card-footer small text-body-secondary mb-0">1 point = {HOURS_PER_POINT} hours. In the table a shared task counts in full for each person, but once in the total. The chart splits it between them.</p>
        </section>
    );
}
