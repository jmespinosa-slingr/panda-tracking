import { HOURS_PER_POINT, storyPoints } from '@/entities/tasks/model';
import { referenceSprints, usualPoints, type Person } from '../model/planner';
import { sprintName, type Sprint } from '../model/sprints';

const SHOWN = 8;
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

const short = (points: number): string => String(Math.round(points * 10) / 10);

/** Points of the last sprints, in total and by person. */
export function History({ sprints, sprint, people, loading, failed, onRetry }: { sprints: readonly Sprint[]; sprint: Sprint; people: readonly Person[]; loading: boolean; failed: boolean; onRetry: () => void }) {
    const shown = sprints.filter(({ tasks }) => tasks > 0).slice(0, SHOWN).reverse();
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
    if (shown.length === 0) return <div className="alert alert-info">This project has no sprints with tasks yet.</div>;
    return (
        <section className="card shadow-sm history" aria-label="Points by sprint">
            <div className="card-header d-flex flex-wrap align-items-center gap-3">
                <h2 className="h6 mb-0 me-auto">Points by sprint</h2>
                {legend.map(({ id, label, color }) => <span key={id} className="small"><i className="legend-mark" style={{ background: color }} />{label}</span>)}
            </div>
            <div className="history-chart">
                {columns.map(({ item, parts }) => (
                    <div key={item.id} className={`history-bar ${item.finished ? '' : 'unfinished'}`}>
                        <strong>{item.points}</strong>
                        {[...parts].reverse().map(({ id, label, color, points }) => (
                            <span key={id} className="history-part" style={{ height: height(points), background: color }} title={`${label}, ${sprintName(item)}: ${short(points)} points, ${short(points * HOURS_PER_POINT)}h`} />
                        ))}
                    </div>
                ))}
                {usual !== null && <div className="history-usual" style={{ bottom: height(usual) }}><span>average of {reference.length === 1 ? 'the last one' : `the last ${reference.length}`}: {usual}</span></div>}
            </div>
            <div className="history-names">
                {shown.map(item => <span key={item.id}>{sprintName(item)}{!item.finished && <span className="d-block text-body-secondary">not finished</span>}</span>)}
            </div>
            <div className="table-responsive border-top">
                <table className="table table-sm mb-0">
                    <thead><tr><th scope="col">Points</th>{shown.map(item => <th key={item.id} scope="col">{sprintName(item).replace('Release ', 'R')}</th>)}<th scope="col">Average</th></tr></thead>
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
