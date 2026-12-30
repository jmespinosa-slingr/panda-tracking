import { useAppPreferences } from '@/shared/preferences/appPreferences';
import { Tabs, type TabItem } from '@/shared/ui/Tabs';
import { DailyView } from './components/DailyView';
import { MatrixView } from './components/MatrixView';
import { MonthOverview } from './components/MonthOverview';
import { TodoView } from './components/TodoView';
import { Toolbar } from './components/Toolbar';
import { Dialogs } from './dialogs/Dialogs';
import { DashboardContext, useDashboardData } from './hooks/useDashboard';
import { useTrackingKeys } from './hooks/useTrackingKeys';
import type { View } from './state/preferences';
import { setUi, useTrackingUi } from './state/ui';

const VIEWS: TabItem<View>[] = [
    { value: 'daily', label: 'Details', id: 'detailsTab', panelId: 'detailsPanel' },
    { value: 'matrix', label: 'Matrix', id: 'matrixTab', panelId: 'matrixPanel' },
    { value: 'todo', label: 'To Do', id: 'todoTab', panelId: 'todoPanel' },
];

function NavigationModeIndicator() {
    const enabled = useAppPreferences(state => state.keybindingsEnabled);
    const mode = useTrackingUi(state => state.navigationMode);
    if (!enabled || mode === 'none') return null;
    return (
        <div className="navigation-mode-indicator bg-secondary-subtle text-secondary-emphasis border rounded-pill shadow-sm">
            <i className="bi bi-keyboard-fill me-1" /> <span>{mode === 'day' ? 'Day Mode' : 'Entry Mode'}</span>{' '}
            <span className="ms-1">(<kbd>h</kbd> for help)</span>
        </div>
    );
}

/** Monthly time tracking: totals, calendar and the entries as days, matrix or To-Dos. */
export default function TrackingPage() {
    const dashboard = useDashboardData();
    const view = useTrackingUi(state => state.activeView);
    useTrackingKeys(dashboard);

    return (
        <DashboardContext value={dashboard}>
            <div id="time-tracking-body" className={dashboard.loading ? 'loading' : ''} aria-busy={dashboard.loading}>
                {dashboard.entriesFailed && (
                    <div className="alert alert-warning py-2" role="alert">Time entries could not be loaded. Check your connection and refresh.</div>
                )}
                {dashboard.holidaysFailed && (
                    <div className="alert alert-warning py-2" role="status">Argentina holiday data could not be loaded; missing-hours totals may include public holidays.</div>
                )}
                <MonthOverview />
                <Toolbar />
                <Tabs label="Time entry views" tabs={VIEWS} active={view} onChange={activeView => setUi({ activeView })} />
                <div id="detailsPanel" role="tabpanel" aria-labelledby="detailsTab" tabIndex={0} hidden={view !== 'daily'}>
                    {view === 'daily' && <DailyView />}
                </div>
                <div id="matrixPanel" role="tabpanel" aria-labelledby="matrixTab" tabIndex={0} hidden={view !== 'matrix'} className="card shadow-sm">
                    {view === 'matrix' && <MatrixView />}
                </div>
                <div id="todoPanel" role="tabpanel" aria-labelledby="todoTab" tabIndex={0} hidden={view !== 'todo'} className="card shadow-sm">
                    {view === 'todo' && <TodoView />}
                </div>
            </div>
            <NavigationModeIndicator />
            <Dialogs />
        </DashboardContext>
    );
}
