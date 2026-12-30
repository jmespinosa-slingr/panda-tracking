import { beforeEach, describe, expect, it, vi } from 'vitest';

const PREFIX = 'solutions:timetracking:';

/** Loads the store as a new visit would, with the given stored values. */
async function load(stored: Record<string, string>) {
    for (const [key, value] of Object.entries(stored)) localStorage.setItem(PREFIX + key, value);
    vi.resetModules();
    return import('./preferences');
}

describe('preferences saved by earlier versions', () => {
    beforeEach(() => localStorage.clear());

    it('reads plain text and JSON values', async () => {
        const { useTrackingPreferences } = await load({
            dailyWorkHours: '6', defaultProject: 'p1', defaultScope: 'task', preferredView: 'matrix', hideWeekends: 'false',
            filterByScope: '{"task":false}', leavedays: '["2026-06-10"]', activeTimer: '{"entryId":"e1","startedAt":5}',
        });
        expect(useTrackingPreferences.getState()).toMatchObject({
            dailyWorkHours: 6, defaultProject: 'p1', defaultScope: 'task', preferredView: 'matrix', hideWeekends: false,
            filterByScope: { global: true, task: false, supportTicket: true }, leavedays: ['2026-06-10'],
            activeTimer: [{ entryId: 'e1', startedAt: 5, elapsedMs: 0 }],
        });
    });

    it('falls back when values are damaged', async () => {
        const { useTrackingPreferences } = await load({ filterByScope: '{oops', dailyWorkHours: 'x', viewRange: 'year', hiddenProjects: '5' });
        expect(useTrackingPreferences.getState()).toMatchObject({ dailyWorkHours: 8, viewRange: 'month', hiddenProjects: [], filterByScope: { task: true } });
    });

    it('moves the old single set of targets to the current month', async () => {
        const { useTrackingPreferences } = await load({ projectTargetHours: '{"p1":40}' });
        expect(Object.values(useTrackingPreferences.getState().projectTargetHoursByMonth)).toEqual([{ p1: 40 }]);
    });

    it('writes only what changes, in the same format', async () => {
        const { setPreferences, setProjectTarget } = await load({});
        setPreferences({ defaultProject: 'p2', hideWeekends: false });
        setProjectTarget('2026-06', 'p1', 40);
        expect({ ...localStorage }).toEqual({
            [`${PREFIX}defaultProject`]: 'p2', [`${PREFIX}hideWeekends`]: 'false', [`${PREFIX}projectTargetHoursByMonth`]: '{"2026-06":{"p1":40}}',
        });
        setPreferences({ defaultProject: null });
        setProjectTarget('2026-06', 'p1', null);
        expect(localStorage.getItem(`${PREFIX}defaultProject`)).toBeNull();
        expect(localStorage.getItem(`${PREFIX}projectTargetHoursByMonth`)).toBe('{}');
    });
});
