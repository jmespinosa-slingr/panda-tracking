import { queryClient } from '@/api/queryClient';
import { deleteEntry, logTime, moveEntry, reloadEntries, setEntryTime, updateEntry, type MonthEntries } from '@/entities/timeEntries/api';
import { duplicateFor, type NewTimeEntry, type TimeEntry, type TimeEntryChanges } from '@/entities/timeEntries/model';
import { formatShortDate } from '@/shared/lib/dates';
import { addToast } from '@/shared/ui/toasts';
import type { EntryDraft, EntryRequest } from '../model/drafts';
import { scrollToEntry } from './navigation';
import { dismissSuggestion } from './suggestions';
import { dropTimer, getTimer } from './timers';
import { closeDialog, setUi, useTrackingUi } from './ui';

/** Runs a change, reporting a failure to the user. Returns whether it worked. */
async function save(errorMessage: string, change: () => Promise<void>): Promise<boolean> {
    setUi({ saving: true });
    try {
        await change();
        return true;
    } catch (error) {
        console.error(errorMessage, error);
        addToast(errorMessage, 'error');
        return false;
    } finally {
        setUi({ saving: false });
    }
}

const reloadAfterLogging = async (): Promise<void> => {
    void queryClient.invalidateQueries({ queryKey: ['suggestions'] });
    await reloadEntries();
};

export async function adjustTime(entry: TimeEntry, amount: number): Promise<void> {
    const timeSpent = Math.max(0, entry.timeSpent + amount);
    if (timeSpent === entry.timeSpent || useTrackingUi.getState().saving) return;
    await save('Error updating time entry.', async () => { await setEntryTime(entry, timeSpent); });
}

export async function saveEntry(entry: TimeEntry, changes: TimeEntryChanges): Promise<void> {
    await save('Error updating entry.', async () => {
        await updateEntry(entry, changes);
        closeDialog();
        addToast('Entry updated successfully.', 'success');
    });
}

/** Removes an entry and its timer. `siblings` are the day's visible entries, used to move the selection. */
export async function removeEntry(entry: TimeEntry, siblings: readonly TimeEntry[]): Promise<void> {
    const hadTimer = Boolean(getTimer(entry.id));
    await save('Error removing entry.', async () => {
        await deleteEntry(entry);
        dropTimer(entry.id);
        if (useTrackingUi.getState().selectedEntryId === entry.id) {
            const index = siblings.findIndex(item => item.id === entry.id);
            setUi({ selectedEntryId: (siblings[index + 1] ?? siblings[index - 1])?.id ?? null });
        }
        closeDialog();
        addToast(hadTimer ? 'Entry removed and its timer discarded without logging time.' : 'Entry removed successfully.', 'success');
    });
}

export async function copyEntryTo(entry: TimeEntry, date: string): Promise<void> {
    await save('Error copying entry.', async () => {
        await logTime(duplicateFor(entry, date));
        closeDialog();
        addToast(`Entry copied to ${date}`, 'success');
        await reloadAfterLogging();
    });
}

/** Returns whether the entry ended up on that date. */
export async function moveEntryTo(entry: TimeEntry, date: string): Promise<boolean> {
    if (entry.date === date) {
        addToast('Entry is already on this day.', 'info');
        closeDialog();
        return true;
    }
    return save('Error moving entry.', async () => {
        await moveEntry(entry, date);
        closeDialog();
        addToast(`Entry moved to ${date}`, 'success');
    });
}

/** Pastes the copied or cut entry on a date. */
export async function pasteOn(date: string): Promise<void> {
    const { clipboard } = useTrackingUi.getState();
    if (!clipboard) {
        addToast('Nothing in clipboard to paste.', 'warning');
    } else if (clipboard.action === 'copy') {
        await save('Error pasting entry.', async () => {
            await logTime(duplicateFor(clipboard.entry, date));
            addToast(`Entry pasted to ${date}`, 'success');
            await reloadAfterLogging();
        });
    } else if (await moveEntryTo(clipboard.entry, date)) {
        setUi({ clipboard: null });
    }
}

export async function logTodo(todo: NewTimeEntry): Promise<void> {
    await save('Error logging To-Do.', async () => {
        await logTime(todo);
        await reloadEntries();
        closeDialog();
        addToast('To-Do item added.', 'success');
    });
}

/**
 * Creates the entries one by one, stopping at the first failure.
 * The dialog stays open only if nothing was created.
 */
export async function logBatch(drafts: readonly EntryDraft[], requests: readonly EntryRequest[], onStatus: (status: string) => void): Promise<void> {
    if (useTrackingUi.getState().saving) return;
    await save('Could not create any entries. Review the forms and try again.', async () => {
        let failure: EntryRequest | null = null;
        let created = 0;
        for (const request of requests) {
            onStatus(requests.length > 1 ? `Creating entry ${created + 1} of ${requests.length}…` : 'Creating entry…');
            try {
                await logTime(request.entry);
                created++;
            } catch (error) {
                if (created === 0) throw error;
                console.error('A batch stopped before finishing:', error);
                failure = request;
                break;
            }
        }
        for (const [index, draft] of drafts.entries()) {
            const logged = requests.slice(0, created).some(request => request.formIndex === index);
            if (draft.suggestion && logged) dismissSuggestion(draft.suggestion);
        }
        onStatus('Refreshing entries…');
        await reloadAfterLogging();
        closeDialog();
        if (requests[0]) selectNewest(requests[0].entry.date);

        const dates = new Set(requests.map(request => request.entry.date)).size;
        if (failure) {
            addToast(
                `Created ${created} of ${requests.length} entries. Entry ${failure.formIndex + 1} on ${formatShortDate(failure.entry.date)} failed; remaining requests were skipped.`,
                'warning', 'Batch Partially Created',
            );
        } else if (requests.length > 1) {
            addToast(`Created ${requests.length} entries across ${dates} date${dates === 1 ? '' : 's'}.`, 'success');
        } else {
            addToast('Entry created.', 'success');
        }
    });
    onStatus('');
}

/** In Entry Mode, selects the entry that was just added to a day. */
function selectNewest(date: string): void {
    if (useTrackingUi.getState().navigationMode !== 'entry') return;
    const newest = queryClient.getQueriesData<MonthEntries>({ queryKey: ['timeEntries', 'month'] })
        .flatMap(([, data]) => data?.entries ?? [])
        .findLast(entry => entry.date === date);
    if (!newest) return;
    setUi({ selectedDate: date, selectedEntryId: newest.id });
    scrollToEntry(newest.id);
}
