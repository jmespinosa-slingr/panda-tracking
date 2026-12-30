import { expect, test } from './fixtures';

const HOUR = 3_600_000;

test('creates a global entry', async ({ app, api, page }) => {
    await app.open();
    await app.day('2026-06-10').getByRole('button', { name: 'Add a time entry' }).click();
    const modal = page.locator('#newEntryModal');
    const submit = modal.locator('.modal-footer .btn-primary');
    await expect(submit).toBeDisabled();
    await modal.getByLabel('Project for entry 1').selectOption({ label: 'Internal' });
    await modal.getByLabel(/Duration for entry 1/).fill('2h 40m');
    await modal.getByLabel(/Duration for entry 1/).blur();
    await expect(modal.getByLabel(/Duration for entry 1/)).toHaveValue('2h30m');
    await modal.getByRole('button', { name: 'Add 30 minutes' }).click();
    await modal.getByLabel('Notes for entry 1').fill('Did things');
    await modal.getByLabel('Notes for entry 1').blur();
    await submit.click();
    await expect(app.toast('Entry created.')).toBeVisible();
    await expect(modal).toBeHidden();
    expect(api.writes).toEqual([{ method: 'PUT', path: '/data/timeTracking/logTime', body: {
        project: 'p3', scope: 'global', task: null, ticket: null, forMe: true, timeSpent: 3 * HOUR, notes: 'Did things', date: '2026-06-10',
    } }]);
    await expect(app.day('2026-06-10')).toContainText('Did things');
    await expect(page.locator('#month-progress')).toContainText('64h');
});

test('creates a task entry and lists related entries', async ({ app, api, page }) => {
    await app.open({ defaultProject: 'p1' });
    await app.day('2026-06-10').getByRole('button', { name: 'Add a time entry' }).click();
    const modal = page.locator('#newEntryModal');
    await modal.getByTitle('Task', { exact: true }).click();
    await app.pick(modal, '101 - Build login');
    await expect(modal.locator('.related-entries-panel .badge').first()).toHaveText('21h total · 3 entries');
    await modal.getByRole('button', { name: 'Other entries' }).click();
    await expect(modal.locator('.related-entry')).toHaveCount(3);
    await expect(modal.locator('.related-entry').first()).toContainText('More login');
    await modal.getByLabel('Notes for entry 1').fill('Tasky');
    await modal.getByLabel('Notes for entry 1').blur();
    await modal.locator('.modal-footer .btn-primary').click();
    await expect(modal).toBeHidden();
    expect(api.writes[0]?.body).toMatchObject({ scope: 'task', task: 't1', ticket: null, timeSpent: HOUR });
    expect(await app.stored('defaultScope')).toBe('task');
});

test('filters the task options by status and assignee', async ({ app, page }) => {
    await app.open({ defaultProject: 'p1' });
    await app.day('2026-06-10').getByRole('button', { name: 'Add a time entry' }).click();
    const modal = page.locator('#newEntryModal');
    await modal.getByTitle('Task', { exact: true }).click();
    await modal.getByText('Released', { exact: true }).click();
    await expect(modal.getByText('No tasks for this project.')).toBeVisible();
    await modal.getByLabel('Only show assigned to me').uncheck();
    await app.pick(modal, '103 - Old work');
    await expect(modal).toContainText('103 - Old work');
});

test('creates a scheduled batch, skipping holidays and leave', async ({ app, api, page }) => {
    await app.open({ defaultProject: 'p1', leavedays: '["2026-06-16"]' });
    await app.day('2026-06-10').getByRole('button', { name: 'Add a time entry' }).click();
    const modal = page.locator('#newEntryModal');
    await modal.getByLabel('Notes for entry 1').fill('Daily');
    await modal.getByLabel('Notes for entry 1').blur();
    await modal.getByLabel('Schedule').check();
    await modal.getByLabel('Start date').fill('2026-06-11');
    await modal.getByLabel('End date').fill('2026-06-18');
    await modal.getByLabel('End date').blur();
    await expect(modal).toContainText('4 every business day occurrences, Thu, Jun 11, 2026 through Thu, Jun 18, 2026.');
    await modal.getByRole('button', { name: 'Add entry' }).click();
    await expect(modal.getByLabel('Notes for entry 2')).toBeFocused();
    await modal.getByLabel('Notes for entry 2').fill('Extra');
    await modal.getByLabel('Notes for entry 2').blur();
    await expect(modal).toContainText('5 create requests across 2 entry forms, including 1 scheduled entry.');
    await modal.getByRole('button', { name: 'Log 5 Entries' }).click();
    await expect(app.toast('Created 5 entries across 5 dates.')).toBeVisible();
    expect(api.writes.map(call => call.body?.date)).toEqual(['2026-06-11', '2026-06-12', '2026-06-17', '2026-06-18', '2026-06-10']);
});

test('reports a partially created batch', async ({ app, api, page }) => {
    await app.open({ defaultProject: 'p1' });
    api.failWriteNumber = 2;
    await app.day('2026-06-10').getByRole('button', { name: 'Add a time entry' }).click();
    const modal = page.locator('#newEntryModal');
    await modal.getByLabel('Notes for entry 1').fill('One');
    await modal.getByRole('button', { name: 'Add entry' }).click();
    await modal.getByLabel('Notes for entry 2').fill('Two');
    await modal.getByLabel('Notes for entry 2').blur();
    await modal.getByRole('button', { name: 'Log 2 Entries' }).click();
    await expect(app.toast('Created 1 of 2 entries. Entry 2 on Wed, Jun 10, 2026 failed')).toBeVisible();
});

test('warns when a day would go over target and fills missing hours', async ({ app, page }) => {
    await app.open({ defaultProject: 'p1' });
    await app.day('2026-06-16').getByTitle('Fill Missing Hours').click();
    const modal = page.locator('#newEntryModal');
    await expect(modal.getByLabel(/Duration for entry 1/)).toHaveValue('4h');
    await modal.getByRole('button', { name: 'Add 30 minutes' }).click();
    await expect(modal).toContainText('If logged, this would bring the day to 8h30m, 30m above the 8h daily target.');
});

test('edits an entry', async ({ app, api, page }) => {
    await app.open();
    await app.entry('e2').getByRole('button', { name: 'More entry actions' }).click();
    await app.entry('e2').getByRole('button', { name: 'Edit' }).click();
    const modal = page.locator('#editEntryModal');
    await expect(modal).toContainText('Edit Entry for Tue, June 2, 2026');
    await expect(modal).toContainText('101 - Build login');
    await modal.getByRole('button', { name: 'Add 30 minutes' }).click();
    await expect(modal).toContainText("After saving, the day's total would be 8h30m, 30m above the 8h daily target.");
    await modal.getByLabel('Notes', { exact: true }).fill('Changed #done');
    await modal.getByLabel('Notes', { exact: true }).blur();
    await modal.getByRole('button', { name: 'Save Changes' }).click();
    await expect(app.toast('Entry updated successfully.')).toBeVisible();
    expect(api.writes).toEqual([{ method: 'PUT', path: '/data/timeTracking/e2', body: { task: 't1', ticket: null, timeSpent: 5.5 * HOUR, notes: 'Changed #done' } }]);
    await expect(app.entry('e2')).toContainText('5h30m');
});

test('changes an entry to a ticket', async ({ app, api, page }) => {
    await app.open();
    await app.entry('e2').getByRole('button', { name: 'More entry actions' }).click();
    await app.entry('e2').getByRole('button', { name: 'Edit' }).click();
    const modal = page.locator('#editEntryModal');
    await modal.getByTitle('Support Ticket').click();
    await app.pick(modal, '7 - Cannot print');
    await modal.getByRole('button', { name: 'Save Changes' }).click();
    await expect(app.toast('Entry updated successfully.')).toBeVisible();
    expect(api.writes[0]?.body).toMatchObject({ task: null, ticket: 's1' });
    await expect(app.entry('e2')).toContainText('7 - Cannot print');
});

test('adjusts time in 30 minute steps', async ({ app, api, page }) => {
    await app.open();
    await app.entry('e4').getByRole('button', { name: 'Add 30 minutes' }).click();
    await expect(app.entry('e4')).toContainText('6h30m');
    await app.entry('e4').getByRole('button', { name: 'Subtract 30 minutes' }).click();
    await expect(app.entry('e4')).toContainText('6h');
    expect(api.writes[0]?.body).toMatchObject({ id: 'e4', timeSpent: 6.5 * HOUR, notes: 'Warehouse setup' });
    await expect(page.locator('#month-progress')).toContainText('61h');
});

test('copies and moves an entry to another date', async ({ app, api, page }) => {
    await app.open();
    await app.entry('e4').getByRole('button', { name: 'More entry actions' }).click();
    await app.entry('e4').getByRole('button', { name: 'Copy' }).click();
    const copy = page.locator('#copyEntryModal');
    await expect(copy.getByRole('button', { name: 'Copy' })).toBeDisabled();
    await copy.locator('[data-vc-date="2026-06-10"] button').click();
    await copy.getByRole('button', { name: 'Copy' }).click();
    await expect(app.toast('Entry copied to 2026-06-10')).toBeVisible();
    await expect(app.day('2026-06-10')).toContainText('Warehouse setup');
    await expect(copy).toBeHidden();
    await app.entry('e4').getByRole('button', { name: 'More entry actions' }).click();
    await app.entry('e4').getByRole('button', { name: /Move$/ }).click();
    const move = page.locator('#moveEntryModal');
    await move.locator('[data-vc-date="2026-06-11"] button').click();
    await move.getByRole('button', { name: 'Move' }).click();
    await expect(app.toast('Entry moved to 2026-06-11')).toBeVisible();
    await expect(app.day('2026-06-11')).toContainText('Warehouse setup');
    await expect(app.day('2026-06-03')).not.toContainText('Warehouse setup');
    expect(api.writes[1]).toMatchObject({ method: 'PUT', path: '/data/timeTracking/e4', body: { id: 'e4', date: '2026-06-11' } });
});

test('removes an entry after confirming', async ({ app, api, page }) => {
    await app.open();
    await app.entry('e3').getByRole('button', { name: 'More entry actions' }).click();
    await app.entry('e3').getByRole('button', { name: 'Remove' }).click();
    const modal = page.locator('#removeConfirmModal');
    await expect(modal).toContainText('Printer <b>bug</b>');
    await modal.getByRole('button', { name: 'Delete' }).click();
    await expect(app.toast('Entry removed successfully.')).toBeVisible();
    await expect(app.entry('e3')).toHaveCount(0);
    expect(api.day('2026-06-02')).toHaveLength(1);
    await expect(page.locator('#month-progress')).toContainText('58h');
});

test('adds a To-Do and confirms it', async ({ app, api, page }) => {
    await app.open({ defaultProject: 'p1' });
    await app.day('2026-06-10').getByRole('button', { name: 'Add a To-Do' }).click();
    const modal = page.locator('#newTodoModal');
    await modal.getByText('Task', { exact: true }).first().click();
    await expect(modal.getByText('Loading tasks...')).toBeHidden();
    await app.pick(modal, '104 - Plan sprint');
    await modal.getByLabel('To-Do notes').fill('Remember');
    await modal.getByLabel('To-Do notes').blur();
    await modal.getByRole('button', { name: 'Log To-Do' }).click();
    await expect(app.toast('To-Do item added.')).toBeVisible();
    expect(api.writes[0]?.body).toMatchObject({ project: 'p1', scope: 'task', task: 't4', timeSpent: 0, notes: 'Remember', date: '2026-06-10' });
    await expect(app.day('2026-06-10')).toContainText('Task: 104 - Plan sprint');
    await expect(modal).toBeHidden();
    await app.entry('e10').getByRole('button', { name: 'Log time for this To-Do' }).click();
    const edit = page.locator('#editEntryModal');
    await expect(edit.getByLabel(/Duration, in hours/)).toHaveValue('1h');
    await edit.getByRole('button', { name: 'Save Changes' }).click();
    await expect(app.toast('Entry updated successfully.')).toBeVisible();
    expect(api.writes[1]?.body).toMatchObject({ timeSpent: HOUR, notes: 'Call the client' });
});

test('suggests, logs and discards entries', async ({ app, api, page }) => {
    await app.open();
    const today = app.day('2026-06-17');
    await expect(today.locator('.suggested-entry')).toHaveCount(3);
    await today.getByRole('button', { name: 'Discard suggestion for 7 - Cannot print' }).click();
    await expect(today.locator('.suggested-entry')).toHaveCount(2);
    await today.getByRole('button', { name: 'Log one hour for 102 - Fix report' }).click();
    const modal = page.locator('#newEntryModal');
    await expect(modal.getByLabel('Notes for entry 1')).toHaveValue('Review');
    await expect(modal).toContainText('102 - Fix report');
    await modal.locator('.modal-footer .btn-primary').click();
    await expect(app.toast('Entry created.')).toBeVisible();
    expect(api.writes[0]?.body).toMatchObject({ project: 'p2', scope: 'task', task: 't2', notes: 'Review', timeSpent: HOUR });
    await expect(today.locator('.suggested-entry')).toHaveCount(1);
});
