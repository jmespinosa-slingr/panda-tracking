import { useMemo } from 'react';
import type { ChartConfiguration } from 'chart.js/auto';
import { SCOPES, SCOPE_NAMES } from '@/entities/timeEntries/model';
import { formatDuration, HOUR_MS } from '@/shared/lib/duration';
import { Tabs, type TabItem } from '@/shared/ui/Tabs';
import { refreshDashboard, useDashboard } from '../hooks/useDashboard';
import { monthStats, projectHours, projectHoursSummary, targetProgress } from '../model/stats';
import { setPreferences, useTrackingPreferences } from '../state/preferences';
import { setUi, useTrackingUi, type StatsTab } from '../state/ui';
import { ChartCanvas } from './ChartCanvas';
import { MonthCalendar } from './MonthCalendar';
import { SCOPE_STYLES } from './scopes';

const TABS: TabItem<StatsTab>[] = [
    { value: 'overview', label: 'Overview', id: 'monthlyOverviewTab', panelId: 'monthlyOverviewPanel' },
    { value: 'projectTargets', label: 'Project targets', id: 'monthlyProjectTargetsTab', panelId: 'monthlyProjectTargetsPanel' },
];

const SCOPE_CHART: ChartConfiguration<'doughnut', number[], string>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ({ label, parsed }) => `${label}: ${formatDuration(parsed)}` } },
    },
};

const PROJECT_CHART: ChartConfiguration<'bar', number[], string>['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: { display: false },
        tooltip: {
            callbacks: {
                label: ({ dataset, parsed }) => `${dataset.label}: ${(parsed.x ?? 0).toFixed(1)}h`,
                footer: ([item]) => {
                    const total = item?.chart.data.datasets.reduce((sum, { data }) => sum + Number(data[item.dataIndex] ?? 0), 0) ?? 0;
                    return `Total: ${total.toFixed(1)}h`;
                },
            },
        },
    },
    scales: {
        x: { stacked: true, title: { display: true, text: 'Hours' } },
        y: {
            stacked: true,
            ticks: {
                autoSkip: false,
                callback(value) {
                    const label = this.getLabelForValue(Number(value));
                    return label.length > 20 ? `${label.slice(0, 20)}...` : label;
                },
            },
        },
    },
};

function showMissingHours(): void {
    setPreferences({ viewRange: 'month', filterMissingHours: true });
    setUi({ activeView: 'daily' });
    setTimeout(() => document.getElementById('entries')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

/** The month at a glance: calendar, totals, charts, project targets and missing hours. */
export function MonthOverview() {
    const { days, today, dailyTargetMs, visibleProjects, monthLabel, monthKey, updatedAt, loading } = useDashboard();
    const targets = useTrackingPreferences(state => state.projectTargetHoursByMonth[monthKey]);
    const tab = useTrackingUi(state => state.statsTab);

    const stats = useMemo(() => monthStats(days, dailyTargetMs, today), [days, dailyTargetMs, today]);
    const hours = useMemo(() => projectHours(days, visibleProjects), [days, visibleProjects]);
    const capacityHours = days.filter(day => day.isBusinessDay).length * dailyTargetMs / HOUR_MS;
    const progress = targetProgress(hours, targets ?? {}, visibleProjects, capacityHours);

    const scopeData = useMemo(() => ({
        labels: stats.scopes.map(({ scope }) => SCOPE_NAMES[scope]),
        datasets: [{ data: stats.scopes.map(({ ms }) => ms), backgroundColor: stats.scopes.map(({ scope }) => SCOPE_STYLES[scope].color) }],
    }), [stats]);
    const projectData = useMemo(() => ({
        labels: hours.map(({ project }) => project.name),
        datasets: SCOPES.map(scope => ({
            label: SCOPE_NAMES[scope],
            data: hours.map(({ totals }) => totals[scope] / HOUR_MS),
            backgroundColor: SCOPE_STYLES[scope].color,
        })),
    }), [hours]);

    return (
        <div className="card shadow-sm mb-4">
            <div className="card-header d-flex justify-content-between align-items-center">
                <div>
                    <h1 className="h5 card-title mb-1">Monthly overview · <span>{monthLabel}</span></h1>
                    <span className="small text-body-secondary">
                        {updatedAt ? `Updated ${new Date(updatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Not yet updated'}
                    </span>
                </div>
                <button onClick={refreshDashboard} disabled={loading} className="btn btn-sm btn-outline-secondary" aria-label="Refresh time data">
                    <i className="bi bi-arrow-clockwise" aria-hidden="true" /> Refresh
                </button>
            </div>
            <div className="card-body d-lg-flex justify-content-start align-items-start">
                <MonthCalendar />
                <div id="stats" className="flex-grow-1">
                    <Tabs label="Monthly overview statistics" tabs={TABS} active={tab} onChange={statsTab => setUi({ statsTab })} />
                    <div id="monthlyOverviewPanel" role="tabpanel" aria-labelledby="monthlyOverviewTab" tabIndex={0} hidden={tab !== 'overview'}>
                        <div className="mb-4 row">
                            <div className="col-md-5">
                                <div id="month-progress">
                                    <div className="d-flex justify-content-between align-items-center">
                                        <h2 className="h6">Hours this month</h2>
                                        <div><span className="fw-bold">{formatDuration(stats.totalMs)}</span></div>
                                    </div>
                                    <div style={{ position: 'relative', height: 150, width: 150, margin: 'auto' }}>
                                        <ChartCanvas id="monthScopeChart" label="Logged hours by scope" type="doughnut" data={scopeData} options={SCOPE_CHART} />
                                    </div>
                                    <div className="d-flex justify-content-center flex-wrap mt-2 small text-muted">
                                        {stats.scopes.map(({ scope, ms }) => (
                                            <span key={scope} className="mx-2 d-flex align-items-center">
                                                <i className={`bi bi-circle-fill me-1 ${SCOPE_STYLES[scope].text}`} />
                                                {SCOPE_NAMES[scope]}: <b className="ms-1">{formatDuration(ms)}</b>
                                            </span>
                                        ))}
                                    </div>
                                    <p className="small text-body-secondary text-center mt-2 mb-0">
                                        Logged through today: <strong>{formatDuration(stats.loggedToDateMs)}</strong> of{' '}
                                        <strong>{formatDuration(stats.expectedToDateMs)}</strong> expected.
                                    </p>
                                </div>
                            </div>
                            <div className="col-md-7">
                                <div id="projects" hidden={visibleProjects.length === 0}>
                                    <h2 className="h6 mt-2">Project breakdown</h2>
                                    <div style={{ position: 'relative', height: 200 }}>
                                        <ChartCanvas id="projectHoursChart" label="Logged hours by project" type="bar" data={projectData} options={PROJECT_CHART} />
                                    </div>
                                    <span className="visually-hidden">{projectHoursSummary(hours)}</span>
                                </div>
                                {visibleProjects.length === 0 && (
                                    <div className="text-center text-muted py-5">
                                        <div><i className="bi bi-eye-slash fs-2 mb-2" /></div>
                                        <p className="mb-0">No visible projects selected. Show projects in project settings.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div id="monthlyProjectTargetsPanel" role="tabpanel" aria-labelledby="monthlyProjectTargetsTab" tabIndex={0} hidden={tab !== 'projectTargets'}>
                        <h2 className="h6">Monthly project targets</h2>
                        <p className="small text-body-secondary">
                            Hours logged against each visible project’s target for {monthLabel}. Remaining monthly work hours are allocated to other projects.
                        </p>
                        {progress.length > 0 ? (
                            <ul className="list-unstyled row row-cols-1 row-cols-sm-2 g-3 mb-0">
                                {progress.map(item => (
                                    <li key={item.id} className="col">
                                        <div className="d-flex justify-content-between gap-2 small mb-1">
                                            <span className="text-truncate" title={item.name}>{item.name}</span>
                                            <span className="text-nowrap"><strong>{item.logged}</strong> / <span>{item.target}</span></span>
                                        </div>
                                        <div
                                            className="progress"
                                            role="progressbar"
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                            aria-valuenow={Math.round(item.percentage)}
                                            aria-valuetext={item.description}
                                            aria-label={`Monthly target progress for ${item.name}`}
                                        >
                                            <div className={`progress-bar ${item.reached ? 'bg-success' : 'bg-primary'}`} style={{ width: `${item.percentage}%` }} />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="alert alert-light border mb-0" role="status">
                                No visible projects have a target yet. Set target hours in project settings.
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {stats.missingMs > 0 && (
                <div className="card-footer alert-warning">
                    <div className="d-flex align-items-center">
                        <i className="bi bi-exclamation-triangle-fill me-3 fs-4 text-warning" />
                        <div>
                            <h2 className="h6 alert-heading mb-0">{formatDuration(stats.missingMs)} below expected through today</h2>
                            <small>Based on your daily target of {dailyTargetMs / HOUR_MS} hours.</small>
                        </div>
                        <button type="button" className="btn btn-sm btn-outline-warning ms-auto" onClick={showMissingHours}>Show missing days</button>
                    </div>
                </div>
            )}
        </div>
    );
}
