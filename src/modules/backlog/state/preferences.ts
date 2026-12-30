import { codecs, createPreferences } from '@/shared/preferences/createPreferences';

export type PlanningView = 'plan' | 'history';

interface BacklogPreferences {
    backlogProject: string | null;
    planningView: PlanningView;
    /** Show only what each developer adds up to, to have everyone in view. */
    hideSprintTasks: boolean;
    notesNewestFirst: boolean;
    /** Vim keys in the description editor. */
    vimKeys: boolean;
}

export const useBacklogPreferences = createPreferences<BacklogPreferences>({
    backlogProject: codecs.text(),
    planningView: codecs.option<PlanningView>(['plan', 'history'], 'plan'),
    hideSprintTasks: codecs.boolean(false),
    notesNewestFirst: codecs.boolean(true),
    vimKeys: codecs.boolean(false),
});

export const setBacklogPreferences = (change: Partial<BacklogPreferences>): void => useBacklogPreferences.setState(change);
