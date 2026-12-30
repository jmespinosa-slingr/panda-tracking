import { useTrackingPreferences } from '../state/preferences';
import { newTarget, changeTarget, type Target } from '../model/drafts';
import { useDashboard } from './useDashboard';

/** The target a new form starts with: the given project, or else the default one, or else the filtered one. */
export function useInitialTarget(projectId?: string): Target {
    const { projects, filters } = useDashboard();
    const { defaultProject, defaultScope } = useTrackingPreferences.getState();
    const known = [projectId, defaultProject, filters.filterByProject].find(id => projects.some(project => project.id === id));
    return newTarget(known ?? null, defaultScope);
}

/** Applies a change made by the user, remembering the scope for the next form. */
export function applyTargetChange(target: Target, change: Partial<Target>): Target {
    if (change.scope) useTrackingPreferences.setState({ defaultScope: change.scope });
    return changeTarget(target, change);
}
