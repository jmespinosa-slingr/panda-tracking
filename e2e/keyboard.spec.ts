import { expect, test } from './fixtures';

const HOUR = 3_600_000;
const keys = { keybindingsEnabled: 'true' };

test('navigates days and entries', async ({ app, page }) => {
    await app.open(keys);
    await expect(app.day('2026-06-01')).toHaveClass(/selected-day/);
    await expect(page.getByText('Day Mode').first()).toBeVisible();
    await page.keyboard.press('j');
    await expect(app.day('2026-06-02')).toHaveClass(/selected-day/);
    await page.keyboard.press('Enter');
    await expect(app.entry('e2')).toHaveClass(/selected-entry/);
    await page.keyboard.press('j');
    await expect(app.entry('e3')).toHaveClass(/selected-entry/);
    await page.keyboard.press('j');
    await expect(app.entry('e4')).toHaveClass(/selected-entry/);
    await page.keyboard.press('k');
    await expect(app.entry('e3')).toHaveClass(/selected-entry/);
    await page.keyboard.press('Escape');
    await page.keyboard.press('G');
    await expect(app.day('2026-06-30')).toHaveClass(/selected-day/);
    await page.keyboard.press('g');
    await expect(app.day('2026-06-01')).toHaveClass(/selected-day/);
    await page.keyboard.press('T');
    await expect(app.day('2026-06-17')).toHaveClass(/selected-day/);
});

test('toggles shortcuts and opens help', async ({ app, page }) => {
    await app.open();
    await page.keyboard.press('v');
    await expect(page.locator('.navigation-mode-indicator')).toBeVisible();
    expect(await app.stored('keybindingsEnabled')).toBe('true');
    await page.keyboard.press('h');
    await expect(page.locator('#keybindingsHelpModal')).toBeVisible();
    await page.waitForTimeout(400);
    await page.keyboard.press('q');
    await expect(page.locator('#keybindingsHelpModal')).toBeHidden();
});

test('copies, cuts, edits and adjusts with the keyboard', async ({ app, api, page }) => {
    await app.open(keys);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+c');
    await expect(app.toast('Entry copied.')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('j');
    await page.keyboard.press('Control+v');
    await expect(app.toast('Entry pasted to 2026-06-02')).toBeVisible();
    expect(api.writes[0]?.body).toMatchObject({ project: 'p1', date: '2026-06-02', notes: 'Kickoff #meeting', timeSpent: 8 * HOUR });
    await page.keyboard.press('k');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+x');
    await page.keyboard.press('Escape');
    await page.keyboard.press('j');
    await page.keyboard.press('j');
    await page.keyboard.press('Control+v');
    await expect(app.toast('Entry moved to 2026-06-03')).toBeVisible();
    await expect(app.day('2026-06-01')).toContainText('No entries');
    await page.keyboard.press('Enter');
    await page.keyboard.press('+');
    await expect.poll(() => api.writes.length).toBe(3);
    await expect(app.day('2026-06-03')).toContainText('h30m');
    await page.keyboard.press('e');
    await expect(page.locator('#editEntryModal')).toBeVisible();
    await expect(page.locator('#editEntryModal textarea')).toBeFocused();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.locator('#editEntryModal')).toBeHidden();
});

test('adds entries and To-Dos and confirms removal with Enter', async ({ app, api, page }) => {
    await app.open(keys);
    await page.keyboard.press('a');
    await expect(page.locator('#newEntryModal')).toBeVisible();
    await expect(page.locator('#newEntryModal')).toContainText('June 1');
    await expect(page.locator('#newEntryModal .modal-footer .btn-secondary')).toBeVisible();
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.keyboard.press('q');
    await expect(page.locator('#newEntryModal')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/modal-open/);
    await page.keyboard.press('t');
    await expect(page.locator('#newTodoModal')).toBeVisible();
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.keyboard.press('q');
    await expect(page.locator('#newTodoModal')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/modal-open/);
    await page.keyboard.press('Enter');
    await page.keyboard.press('r');
    await expect(page.locator('#removeConfirmModal')).toBeVisible();
    await page.waitForTimeout(400);
    await page.keyboard.press('Enter');
    await expect(app.toast('Entry removed successfully.')).toBeVisible();
    expect(api.day('2026-06-01')).toHaveLength(0);
});

test('runs entry timers across reloads', async ({ app, api, page }) => {
    await app.open();
    await app.entry('e11').getByRole('button', { name: 'Start timer' }).click();
    await expect(app.toast('Timer started.')).toBeVisible();
    const panel = page.locator('.timer-floating-panel');
    await expect(panel).toContainText('Morning sync #meeting');
    await page.clock.fastForward('50:00');
    await expect(panel.locator('code')).toContainText('00:50:');
    await page.reload();
    await app.ready();
    await expect(panel).toContainText('Running');
    await panel.getByRole('button', { name: 'Pause timer' }).click();
    await expect(panel).toContainText('Paused');
    await panel.getByRole('button', { name: 'Minimize timers' }).click();
    await expect(panel.locator('code')).toBeHidden();
    expect(await app.stored('timerPanelMinimized')).toBe('true');
    await panel.getByRole('button', { name: 'Expand timers' }).click();
    await panel.getByRole('button', { name: 'Stop timer and add time' }).click();
    await expect(app.toast('Timer stopped. Added 1h to the entry.')).toBeVisible();
    expect(api.writes[0]?.body).toMatchObject({ timeSpent: 3 * HOUR });
    expect(await app.stored('activeTimer')).toBeNull();
    await expect(panel).toBeHidden();
});

test('controls timers with the keyboard, only for today', async ({ app, page }) => {
    await app.open(keys);
    await page.keyboard.press('Enter');
    await page.keyboard.press('s');
    await expect(app.toast('Use More actions to manage timers')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('T');
    await page.keyboard.press('Enter');
    await page.keyboard.press('s');
    await expect(app.toast('Timer started.')).toBeVisible();
    await page.keyboard.press('d');
    await expect(app.toast('Timer discarded. No time was added.')).toBeVisible();
    await expect(page.locator('.timer-floating-panel')).toBeHidden();
});

test('runs a focus session', async ({ app, page }) => {
    await app.open();
    await page.keyboard.press('p');
    const modal = page.locator('#pomodoroModal');
    await expect(modal).toBeVisible();
    await expect(modal.getByRole('timer')).toHaveText('50:00');
    await modal.getByLabel(/Focus duration/).fill('1m');
    await modal.getByLabel(/Focus duration/).blur();
    await modal.getByRole('button', { name: 'Start focus' }).click();
    await expect(modal).toContainText('Time remaining');
    await modal.getByRole('button', { name: 'Hide' }).click();
    await expect(modal).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open focus timer' })).toContainText('00:');
    await expect(page).toHaveTitle(/^\d\d:\d\d - Panda Tracking$/);
    await page.clock.runFor(61_000);
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Time is up');
    await modal.getByRole('button', { name: 'Restart' }).click();
    await expect(modal).toContainText('Time remaining');
    await modal.getByRole('button', { name: 'Stop' }).click();
    await expect(modal).toBeHidden();
    await expect(page).toHaveTitle('Panda Tracking');
});

test('keeps a selection after removing an entry', async ({ app, page }) => {
    await app.open(keys);
    await page.keyboard.press('j');
    await page.keyboard.press('Enter');
    await page.keyboard.press('r');
    await page.waitForTimeout(400);
    await page.keyboard.press('Enter');
    await expect(app.entry('e2')).toHaveCount(0);
    await expect(app.entry('e3')).toHaveClass(/selected-entry/);
});

test('never takes a To-Do below zero', async ({ app, api, page }) => {
    await app.open(keys);
    await page.keyboard.press('T');
    await page.keyboard.press('k');
    await page.keyboard.press('Enter');
    await page.keyboard.press('j');
    await expect(app.entry('e10')).toHaveClass(/selected-entry/);
    await page.keyboard.press('-');
    await page.waitForTimeout(300);
    expect(api.writes).toEqual([]);
});

test('does not load task lists until a form needs them', async ({ app, api }) => {
    await app.open({ defaultScope: 'task', defaultProject: 'p1', suggestionsEnabled: 'false' });
    expect(api.reads.filter(path => path.startsWith('/data/dev.tasks'))).toEqual([]);
});

test('keeps a cut entry in the clipboard when moving it fails', async ({ app, api, page }) => {
    await app.open(keys);
    api.failWriteNumber = 1;
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+x');
    await page.keyboard.press('Escape');
    await page.keyboard.press('j');
    await page.keyboard.press('Control+v');
    await expect(app.toast('Error moving entry.')).toBeVisible();
    await page.keyboard.press('Control+v');
    await expect(app.toast('Entry moved to 2026-06-02')).toBeVisible();
});
