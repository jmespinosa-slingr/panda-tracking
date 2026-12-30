import { queryClient } from '@/api/queryClient';
import { monthEntriesQuery } from '@/entities/timeEntries/api';
import { toDateString } from '@/shared/lib/dates';
import { useAppPreferences } from '@/shared/preferences/appPreferences';
import { openDialog, setUi, showMonth, useTrackingUi } from './ui';

/** Runs after React has rendered the latest state. */
const afterRender = (action: () => void): void => { setTimeout(action, 50); };

export function scrollToDay(date: string): void {
    afterRender(() => {
        const element = document.getElementById(date);
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element?.focus({ preventScroll: true });
    });
}

export function scrollToEntry(entryId: string): void {
    afterRender(() => document.getElementById(`entry-${entryId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
}

export function selectDay(date: string, weekId?: string): void {
    useTrackingUi.setState(({ collapsedWeeks }) => ({
        selectedDate: date,
        collapsedWeeks: collapsedWeeks.filter(id => id !== weekId),
    }));
    scrollToDay(date);
}

/** Shows the current month, waiting for it to load, and scrolls to today. */
export async function goToToday(): Promise<string> {
    const now = new Date();
    const today = toDateString(now);
    const { year, month } = useTrackingUi.getState();
    if (year !== now.getFullYear() || month !== now.getMonth()) {
        showMonth(now.getFullYear(), now.getMonth());
        await queryClient.fetchQuery(monthEntriesQuery(now.getFullYear(), now.getMonth())).catch(() => undefined);
    }
    if (useAppPreferences.getState().keybindingsEnabled) selectDay(today);
    else scrollToDay(today);
    return today;
}

export async function logToday(): Promise<void> {
    const today = await goToToday();
    setUi({ selectedDate: today });
    openDialog({ type: 'newEntry', date: today });
}

export async function addTodoToday(): Promise<void> {
    openDialog({ type: 'newTodo', date: await goToToday() });
}
