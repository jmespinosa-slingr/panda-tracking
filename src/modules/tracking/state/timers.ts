import { queryClient } from '@/api/queryClient';
import { getEntry, setEntryTime, type MonthEntries } from '@/entities/timeEntries/api';
import type { TimeEntry } from '@/entities/timeEntries/model';
import { formatDuration } from '@/shared/lib/duration';
import { addToast } from '@/shared/ui/toasts';
import { elapsed, loggableTime, type Timer } from '../model/timers';
import { useTrackingPreferences } from './preferences';
import { setUi, useTrackingUi } from './ui';

const timers = (): Timer[] => useTrackingPreferences.getState().activeTimer;
const setTimers = (activeTimer: Timer[]): void => useTrackingPreferences.setState({ activeTimer });

export const getTimer = (entryId: string): Timer | undefined => timers().find(timer => timer.entryId === entryId);
export const useTimer = (entryId: string): Timer | undefined =>
    useTrackingPreferences(state => state.activeTimer.find(timer => timer.entryId === entryId));

export function dropTimer(entryId: string): void {
    if (getTimer(entryId)) setTimers(timers().filter(timer => timer.entryId !== entryId));
}

/** The entry as last loaded, from any month seen so far. */
export function findLoadedEntry(entryId: string): TimeEntry | undefined {
    return queryClient.getQueriesData<MonthEntries>({ queryKey: ['timeEntries', 'month'] })
        .flatMap(([, data]) => data?.entries ?? [])
        .find(entry => entry.id === entryId);
}

/** Starts, pauses or resumes the timer of an entry. */
export function toggleTimer(entryId: string, notes = ''): void {
    if (useTrackingUi.getState().timerStopping) return;
    const now = Date.now();
    const timer = getTimer(entryId);
    if (!timer) {
        setTimers([...timers(), { entryId, notes, startedAt: now, elapsedMs: 0 }]);
        addToast('Timer started.', 'success');
        return;
    }
    const paused = timer.startedAt === null;
    const next: Timer = paused ? { ...timer, startedAt: now } : { ...timer, startedAt: null, elapsedMs: elapsed(timer, now) };
    setTimers(timers().map(item => item.entryId === entryId ? next : item));
    addToast(paused ? 'Timer resumed.' : 'Timer paused.', paused ? 'success' : 'info');
}

export function discardTimer(entryId: string): void {
    if (useTrackingUi.getState().timerStopping || !getTimer(entryId)) return;
    dropTimer(entryId);
    addToast('Timer discarded. No time was added.', 'info');
}

/** Adds the timer's time to its entry. The timer is kept if that fails. */
export async function stopTimer(entryId: string): Promise<void> {
    const timer = getTimer(entryId);
    if (!timer || useTrackingUi.getState().timerStopping) return;
    setUi({ timerStopping: true });
    try {
        const time = loggableTime(elapsed(timer, Date.now()));
        const entry = findLoadedEntry(entryId) ?? await getEntry(entryId);
        await setEntryTime(entry, (entry.timeSpent || 0) + time);
        dropTimer(entryId);
        addToast(`Timer stopped. Added ${formatDuration(time)} to the entry.`, 'success');
    } catch (error) {
        console.error('Error stopping timer:', error);
        addToast('Error stopping timer. It is still saved; please try again.', 'error');
    } finally {
        setUi({ timerStopping: false });
    }
}
