import { codecs, createPreferences, parseStringArray } from '@/shared/preferences/createPreferences';
import { TAB_KEYS, type BacklogTab } from '../model/tabs';

interface BacklogPreferences {
    backlogProject: string | null;
    backlogTab: BacklogTab;
    /** Statuses whose section is closed. */
    backlogCollapsed: string[];
    notesNewestFirst: boolean;
}

export const useBacklogPreferences = createPreferences<BacklogPreferences>({
    backlogProject: codecs.text(),
    backlogTab: codecs.option<BacklogTab>(TAB_KEYS, 'planning'),
    backlogCollapsed: codecs.json(parseStringArray),
    notesNewestFirst: codecs.boolean(true),
});

export const setBacklogPreferences = (change: Partial<BacklogPreferences>): void => useBacklogPreferences.setState(change);

export function toggleSection(status: string): void {
    useBacklogPreferences.setState(({ backlogCollapsed: closed }) => ({
        backlogCollapsed: closed.includes(status) ? closed.filter(item => item !== status) : [...closed, status],
    }));
}
