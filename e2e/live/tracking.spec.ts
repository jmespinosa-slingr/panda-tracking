import { account } from './devApi';
import { expect, test } from './fixtures';

const HOUR = 3_600_000;

test('signs in, keeps the session and signs out', async ({ app, page }) => {
    const { email, password } = account();
    await page.goto('/');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in to Solutions' }).click();
    await expect(app.toast('Logged in')).toBeVisible();
    await app.ready();
    await page.reload();
    await app.ready();
    await page.getByRole('button', { name: 'User account' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.locator('#login')).toBeVisible();
});

test('creates, edits, adjusts and removes an entry', async ({ app, api, page, notes }) => {
    const date = '2026-06-02';
    await app.open();
    await app.day(date).getByRole('button', { name: 'Add a time entry' }).click();
    const form = page.locator('#newEntryModal');
    await form.getByLabel('Project for entry 1').selectOption({ index: 1 });
    await form.getByLabel('Notes for entry 1').fill(notes);
    await form.getByRole('button', { name: 'Log Entry' }).click();
    await expect(app.toast('Entry created.')).toBeVisible();
    await expect(app.entry(date, notes)).toContainText('1h');
    expect(await api.entries(notes)).toMatchObject([{ date, timeSpent: HOUR, notes }]);

    // Assign it to a task.
    await app.entry(date, notes).getByRole('button', { name: 'More entry actions' }).click();
    await app.entry(date, notes).getByRole('button', { name: 'Edit' }).click();
    const edit = page.locator('#editEntryModal');
    await edit.getByTitle('Task', { exact: true }).click();
    const task = await app.pickFirstTask(edit);
    await edit.getByLabel('Notes', { exact: true }).fill(`${notes} edited`);
    await edit.getByRole('button', { name: 'Save Changes' }).click();
    await expect(app.toast('Entry updated successfully.')).toBeVisible();
    await expect(app.entry(date, notes)).toContainText(task);

    await app.entry(date, notes).getByRole('button', { name: 'Add 30 minutes' }).click();
    await expect(app.entry(date, notes)).toContainText('1h30m');
    expect(await api.entries(notes)).toMatchObject([{ date, timeSpent: 1.5 * HOUR, notes: `${notes} edited`, task: { label: task } }]);

    // What is on screen after a reload comes from the server.
    await page.reload();
    await app.ready();
    await expect(app.entry(date, `${notes} edited`)).toContainText('1h30m');

    await app.entry(date, notes).getByRole('button', { name: 'More entry actions' }).click();
    await app.entry(date, notes).getByRole('button', { name: 'Remove' }).click();
    await page.locator('#removeConfirmModal').getByRole('button', { name: 'Delete' }).click();
    await expect(app.toast('Entry removed successfully.')).toBeVisible();
    await expect(app.entry(date, notes)).toHaveCount(0);
    expect(await api.entries(notes)).toEqual([]);
});

test('logs a scheduled batch, then copies and moves an entry', async ({ app, api, page, notes }) => {
    await app.open({ defaultScope: 'task' });
    await app.day('2026-06-04').getByRole('button', { name: 'Add a time entry' }).click();
    const form = page.locator('#newEntryModal');
    await form.getByLabel('Project for entry 1').selectOption({ index: 1 });
    await app.pickFirstTask(form);
    await form.getByLabel('Notes for entry 1').fill(notes);
    await form.getByLabel('Schedule').check();
    await form.getByLabel('End date').fill('2026-06-08');
    await form.getByRole('button', { name: 'Log 3 Entries' }).click();
    await expect(app.toast('Created 3 entries across 3 dates.')).toBeVisible();
    const dates = async () => (await api.entries(notes)).map(entry => entry.date).sort();
    expect(await dates()).toEqual(['2026-06-04', '2026-06-05', '2026-06-08']);

    for (const [action, target] of [['Copy', '2026-06-09'], ['Move', '2026-06-10']] as const) {
        const entry = app.entry('2026-06-04', notes);
        await entry.getByRole('button', { name: 'More entry actions' }).click();
        await entry.getByRole('button', { name: new RegExp(`${action}$`) }).click();
        const modal = page.locator(`#${action.toLowerCase()}EntryModal`);
        await modal.locator(`[data-vc-date="${target}"] button`).click();
        await modal.getByRole('button', { name: action }).click();
        await expect(app.entry(target, notes)).toBeVisible();
        await expect(modal).toBeHidden();
    }
    await expect(app.entry('2026-06-04', notes)).toHaveCount(0);
    expect(await dates()).toEqual(['2026-06-05', '2026-06-08', '2026-06-09', '2026-06-10']);
    expect((await api.entries(notes)).every(entry => entry.task)).toBe(true);
});

test('adds a To-Do and logs its time with a timer', async ({ app, api, page, notes }) => {
    const today = '2026-06-17';
    await app.open();
    await app.day(today).getByRole('button', { name: 'Add a To-Do' }).click();
    const form = page.locator('#newTodoModal');
    await form.getByLabel('Project', { exact: true }).selectOption({ index: 1 });
    await form.getByLabel('To-Do notes').fill(notes);
    await form.getByRole('button', { name: 'Log To-Do' }).click();
    await expect(app.toast('To-Do item added.')).toBeVisible();
    expect(await api.entries(notes)).toMatchObject([{ date: today, timeSpent: 0 }]);

    await app.entry(today, notes).getByRole('button', { name: 'Start timer' }).click();
    await page.clock.fastForward('50:00');
    await page.getByRole('button', { name: 'Stop timer and add time' }).click();
    await expect(app.toast('Timer stopped. Added 1h to the entry.')).toBeVisible();
    await expect(app.entry(today, notes)).toContainText('1h');
    expect(await api.entries(notes)).toMatchObject([{ date: today, timeSpent: HOUR }]);
});
