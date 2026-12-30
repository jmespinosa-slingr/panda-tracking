import { useEffect } from 'react';
import { reloadEntries } from '@/entities/timeEntries/api';
import type { TimeEntry } from '@/entities/timeEntries/model';
import { useDocumentKeydown } from '@/shared/hooks/useDocumentKeydown';
import { blurActiveElement, isFieldFocused, isModalOpen } from '@/shared/lib/dom';
import { HALF_HOUR_MS } from '@/shared/lib/duration';
import { toggleKeybindings, useAppPreferences } from '@/shared/preferences/appPreferences';
import { addToast } from '@/shared/ui/toasts';
import type { VisibleDay } from '../model/filters';
import { adjustTime, pasteOn } from '../state/actions';
import { goToToday, scrollToDay, scrollToEntry, selectDay } from '../state/navigation';
import { discardTimer, stopTimer, toggleTimer } from '../state/timers';
import { openDialog, setUi, useTrackingUi } from '../state/ui';
import { refreshDashboard, type Dashboard } from './useDashboard';

type Shortcuts = Record<string, () => unknown>;

/** Vim-like navigation: Day Mode moves between days and Entry Mode between the entries of a day. */
export function useTrackingKeys({ visible, visibleDays, today }: Dashboard): void {
    const enabled = useAppPreferences(state => state.keybindingsEnabled);
    const { navigationMode: mode, selectedDate, selectedEntryId } = useTrackingUi();
    const dayIndex = visibleDays.findIndex(({ day }) => day.dateStr === selectedDate);
    const current = visibleDays[dayIndex];

    const goToDay = (target: VisibleDay | undefined) => {
        if (!target) return;
        const { dateStr } = target.day;
        selectDay(dateStr, visible.find(({ days }) => days.includes(target))?.week.id);
    };
    const goToEntry = (entry: TimeEntry | undefined, target = current) => {
        if (!entry || !target) return;
        if (target !== current) goToDay(target);
        setUi({ selectedEntryId: entry.id });
        scrollToEntry(entry.id);
    };

    // Keep a day selected when filters or the month change what is on screen.
    const first = visibleDays[0]?.day.dateStr ?? null;
    const lostDay = mode === 'day' && !current && first !== selectedDate;
    useEffect(() => {
        if (!enabled || !lostDay) return;
        setUi({ selectedDate: first });
        if (first) scrollToDay(first);
    }, [enabled, lostDay, first]);

    const dayShortcuts = (): Shortcuts => ({
        j: () => goToDay(visibleDays[dayIndex + 1]),
        k: () => goToDay(visibleDays[dayIndex - 1]),
        g: () => goToDay(visibleDays[0]),
        G: () => goToDay(visibleDays.at(-1)),
        T: goToToday,
        ...(current && {
            a: () => openDialog({ type: 'newEntry', date: current.day.dateStr }),
            t: () => openDialog({ type: 'newTodo', date: current.day.dateStr }),
            r: () => reloadEntries(),
            Enter: () => {
                setUi({ navigationMode: 'entry', selectedEntryId: null });
                goToEntry(current.entries[0]);
            },
            'Ctrl+v': () => pasteOn(current.day.dateStr),
        }),
    });

    const entryShortcuts = ({ day, entries }: VisibleDay): Shortcuts => {
        const index = entries.findIndex(entry => entry.id === selectedEntryId);
        const entry = entries[index];
        const nextDay = visibleDays.slice(dayIndex + 1).find(item => item.entries.length > 0);
        const previousDay = visibleDays.slice(0, Math.max(dayIndex, 0)).findLast(item => item.entries.length > 0);
        const leave = () => {
            setUi({ navigationMode: 'day', selectedEntryId: null });
            scrollToDay(day.dateStr);
        };
        const withTimer = (action: (item: TimeEntry) => unknown) => () => {
            if (!entry) return;
            if (day.dateStr === today) action(entry);
            else addToast('Use More actions to manage timers on previous-day entries.', 'info');
        };
        return {
            j: () => entries[index + 1] ? goToEntry(entries[index + 1]) : goToEntry(nextDay?.entries[0], nextDay),
            k: () => index > 0 ? goToEntry(entries[index - 1]) : goToEntry(previousDay?.entries.at(-1), previousDay),
            g: () => goToEntry(entries[0]),
            G: () => goToEntry(entries.at(-1)),
            q: leave,
            Escape: leave,
            a: () => openDialog({ type: 'newEntry', date: day.dateStr }),
            'Ctrl+v': () => pasteOn(day.dateStr),
            s: withTimer(item => toggleTimer(item.id, item.notes ?? '')),
            x: withTimer(item => stopTimer(item.id)),
            d: withTimer(item => discardTimer(item.id)),
            ...(entry && {
                e: () => openDialog({ type: 'edit', entry }),
                r: () => openDialog({ type: 'remove', entry }),
                '+': () => adjustTime(entry, HALF_HOUR_MS),
                '-': () => adjustTime(entry, -HALF_HOUR_MS),
                'Ctrl+c': () => {
                    setUi({ clipboard: { action: 'copy', entry } });
                    addToast('Entry copied.', 'success');
                },
                'Ctrl+x': () => {
                    setUi({ clipboard: { action: 'cut', entry } });
                    addToast('Entry cut. Press Ctrl+V on a day to paste.', 'success');
                },
            }),
        };
    };

    useDocumentKeydown(event => {
        const ctrl = event.ctrlKey || event.metaKey;
        const run = (action: () => unknown) => {
            event.preventDefault();
            void action();
        };
        if (ctrl && event.key === 'r') return run(refreshDashboard);
        if (isModalOpen()) return;
        if (isFieldFocused()) {
            if (event.key === 'Escape') run(blurActiveElement);
            return;
        }
        if (!ctrl && event.key === 'v') return run(toggleKeybindings);
        if (!enabled) return;
        if (!ctrl && event.key === 'h') return run(() => openDialog({ type: 'help' }));

        const shortcuts = mode === 'day' ? dayShortcuts() : mode === 'entry' && current ? entryShortcuts(current) : {};
        const key = { ArrowDown: 'j', ArrowUp: 'k' }[event.key] ?? event.key;
        // `+` needs Shift on many keyboards, so only Ctrl and Cmd make a different shortcut.
        const action = shortcuts[ctrl ? `Ctrl+${key}` : key];
        if (action) run(action);
    });
}
