import { codecs, createPreferences } from '@/shared/preferences/createPreferences';

/** How many sprints the history shows at once. 0 is all of them. */
export const HISTORY_SIZES = [8, 12, 16, 24, 0] as const;
export type PlanningView = 'plan' | 'history';

interface BacklogPreferences {
    backlogProject: string | null;
    planningView: PlanningView;
    historySize: string;
    /** Show only what each developer adds up to, to have everyone in view. */
    hideSprintTasks: boolean;
    notesNewestFirst: boolean;
    /** Vim keys in the description editor. */
    vimKeys: boolean;
}

export const useBacklogPreferences = createPreferences<BacklogPreferences>({
    backlogProject: codecs.text(),
    planningView: codecs.option<PlanningView>(['plan', 'history'], 'plan'),
    historySize: codecs.option(HISTORY_SIZES.map(String), '8'),
    hideSprintTasks: codecs.boolean(false),
    notesNewestFirst: codecs.boolean(true),
    vimKeys: codecs.boolean(false),
});

export const setBacklogPreferences = (change: Partial<BacklogPreferences>): void => useBacklogPreferences.setState(change);
