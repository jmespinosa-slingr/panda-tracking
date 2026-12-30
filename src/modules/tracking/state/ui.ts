import { create } from 'zustand';
import type { TimeEntry } from '@/entities/timeEntries/model';
import { useAppPreferences } from '@/shared/preferences/appPreferences';
import type { Suggestion } from '../model/suggestions';
import { setPreferences, useTrackingPreferences, type View } from './preferences';

export type Dialog =
    | { type: 'newEntry'; date: string; projectId?: string; timeSpent?: number; suggestion?: Suggestion }
    | { type: 'newTodo'; date: string }
    | { type: 'edit'; entry: TimeEntry; timeSpent?: number }
    | { type: 'copy' | 'move' | 'remove'; entry: TimeEntry }
    | { type: 'settings' }
    | { type: 'help' };

export type NavigationMode = 'none' | 'day' | 'entry';
export type StatsTab = 'overview' | 'projectTargets';

interface TrackingUi {
    year: number;
    month: number;
    activeView: View;
    statsTab: StatsTab;
    collapsedWeeks: string[];
    navigationMode: NavigationMode;
    selectedDate: string | null;
    selectedEntryId: string | null;
    clipboard: { action: 'copy' | 'cut'; entry: TimeEntry } | null;
    dialog: Dialog | null;
    /** The day and project whose entries are open from the matrix. Other dialogs can open on top. */
    matrixCell: { date: string; projectId: string | null } | null;
    /** True while a change is being sent to Solutions. */
    saving: boolean;
    timerStopping: boolean;
    /** Suggestions discarded or logged in this browser session. */
    dismissedSuggestions: string[];
}

const now = new Date();

export const useTrackingUi = create<TrackingUi>()(() => ({
    year: now.getFullYear(),
    month: now.getMonth(),
    activeView: useTrackingPreferences.getState().preferredView,
    statsTab: 'overview',
    collapsedWeeks: [],
    navigationMode: useAppPreferences.getState().keybindingsEnabled ? 'day' : 'none',
    selectedDate: null,
    selectedEntryId: null,
    clipboard: null,
    dialog: null,
    matrixCell: null,
    saving: false,
    timerStopping: false,
    dismissedSuggestions: [],
}));

export const setUi = (change: Partial<TrackingUi>): void => useTrackingUi.setState(change);
export const openDialog = (dialog: Dialog): void => setUi({ dialog });
export const closeDialog = (): void => setUi({ dialog: null });

useAppPreferences.subscribe(({ keybindingsEnabled }, previous) => {
    if (keybindingsEnabled !== previous.keybindingsEnabled) {
        setUi({ navigationMode: keybindingsEnabled ? 'day' : 'none', selectedDate: null, selectedEntryId: null });
    }
});

useTrackingPreferences.subscribe(({ preferredView }, previous) => {
    if (preferredView !== previous.preferredView) setUi({ activeView: preferredView });
});

/** Shows a month. Filters that only make sense for the current month are reset when leaving it. */
export function showMonth(year: number, month: number): void {
    const today = new Date();
    const current = year === today.getFullYear() && month === today.getMonth();
    if (!current) setPreferences({ viewRange: 'month', filterMissingHours: false });
    setUi({
        year,
        month,
        collapsedWeeks: [],
        ...(useAppPreferences.getState().keybindingsEnabled ? { navigationMode: 'day', selectedEntryId: null } : {}),
    });
}

export function toggleWeek(id: string): void {
    useTrackingUi.setState(({ collapsedWeeks }) => ({
        collapsedWeeks: collapsedWeeks.includes(id) ? collapsedWeeks.filter(item => item !== id) : [...collapsedWeeks, id],
    }));
}
