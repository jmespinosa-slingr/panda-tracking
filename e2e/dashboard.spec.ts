import { expect, test } from './fixtures';

test('signs in, remembers the session and signs out', async ({ app, page }) => {
    await app.open({}, { signedIn: false });
    await page.getByLabel('Email').fill('panda@example.com');
    await page.getByLabel('Password').fill('wrong');
    await page.getByRole('button', { name: 'Sign in to Solutions' }).click();
    await expect(app.toast('Login failed. Check your credentials')).toBeVisible();
    await page.getByLabel('Password').fill('secret');
    await page.getByRole('button', { name: 'Sign in to Solutions' }).click();
    await expect(app.toast('Logged in')).toBeVisible();
    await app.ready();
    expect(await app.stored('token')).toBe('tok');
    expect(await app.stored('email')).toBe('panda@example.com');
    await page.getByRole('button', { name: 'User account' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.locator('#login')).toBeVisible();
    expect(await app.stored('token')).toBeNull();
});

test('drops an expired session', async ({ app, api, page }) => {
    api.expired = true;
    await app.open({ token: 'old' }, { signedIn: false });
    await expect(app.toast('Your saved session expired')).toBeVisible();
    expect(await app.stored('token')).toBeNull();
    await expect(page.locator('#login')).toBeVisible();
});

test('shows monthly totals and what is missing', async ({ app, page }) => {
    await app.open();
    await expect(page.getByRole('heading', { name: 'Monthly overview · June 2026' })).toBeVisible();
    await expect(page.locator('#month-progress')).toContainText('61h');
    await expect(page.locator('#month-progress')).toContainText('Logged through today: 61h of 96h expected.');
    await expect(page.getByRole('heading', { name: '35h below expected through today' })).toBeVisible();
    await expect(page.locator('#month-progress')).toContainText('Task: 21h');
    await expect(page.getByText('Entries shown: 12')).toBeVisible();
});

test('escapes notes and highlights hashtags', async ({ app }) => {
    await app.open();
    await expect(app.entry('e3')).toContainText('Printer <b>bug</b>');
    await expect(app.entry('e2').locator('.badge', { hasText: '#api' })).toBeVisible();
});

test('filters entries, shows chips and remembers them', async ({ app, page }) => {
    await app.open();
    const search = page.getByLabel('Search entries');
    await search.fill('login, printer');
    await expect(page.getByText('Entries shown: 3')).toBeVisible();
    await expect(page.getByText('Search: login, printer')).toBeVisible();
    await page.reload();
    await app.ready();
    await expect(search).toHaveValue('login, printer');
    await page.getByLabel('Remove filter: Search: login, printer').click();
    await page.getByLabel('Filter by project').selectOption({ label: 'Internal' });
    await expect(page.getByText('Entries shown: 2')).toBeVisible();
    await expect(page.getByText('Project: Internal')).toBeVisible();
    await page.getByRole('button', { name: 'Filter scopes' }).click();
    await page.getByLabel('Global', { exact: true }).uncheck();
    await expect(page.getByText('Scopes: Task, Ticket')).toBeVisible();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.locator('.filter-chip-close')).toHaveCount(0);
    await expect(app.day('2026-06-06')).toBeVisible();
    expect(await app.stored('hideWeekends')).toBe('false');
});

test('narrows to missing days, the week and today', async ({ app, page }) => {
    await app.open();
    await page.getByRole('button', { name: 'Show missing days' }).click();
    await expect(app.day('2026-06-03')).toBeVisible();
    await expect(app.day('2026-06-01')).toHaveCount(0);
    await page.getByLabel('Remove filter: Missing hours').click();
    await page.getByLabel('Current time range').selectOption('week');
    await expect(page.locator('#entries .card')).toHaveCount(4);
    await page.getByLabel('Current time range').selectOption('day');
    await expect(page.locator('#entries .card')).toHaveCount(1);
    expect(await app.stored('viewRange')).toBe('day');
});

test('changes month from the calendar', async ({ app, page }) => {
    await app.open({ viewRange: 'week' });
    await page.locator('#calendar [data-vc-months-month="4"]').click();
    await expect(page.getByRole('heading', { name: 'Monthly overview · May 2026' })).toBeVisible();
    await expect(app.entry('e13')).toContainText('May work');
    await expect(page.getByLabel('Current time range')).toBeHidden();
    await page.getByRole('button', { name: 'Log Today' }).click();
    await expect(page.getByRole('heading', { name: 'Monthly overview · June 2026' })).toBeVisible();
    await expect(page.locator('#newEntryModal')).toContainText('New Entry for Wed, June 17, 2026');
});

test('shows the matrix and its day entries', async ({ app, page }) => {
    await app.open();
    await page.getByRole('tab', { name: 'Matrix' }).click();
    const row = page.locator('#matrixPanel tbody tr', { hasText: '2nd (Tue)' });
    await expect(row).toContainText('8h');
    await row.getByRole('button', { name: /Open entries for Acme Portal/ }).click();
    const modal = page.locator('#projectDayEntriesModal');
    await expect(modal.getByRole('listitem').filter({ hasText: 'Login form' })).toBeVisible();
    await modal.getByRole('button', { name: 'Add entry' }).click();
    await expect(page.locator('#newEntryModal')).toContainText('New Entry for Tue, June 2, 2026');
    await expect(page.getByLabel('Project for entry 1').locator('option:checked')).toHaveText('Acme Portal');
});

test('moves between tabs with the arrow keys', async ({ app, page }, testInfo) => {
    test.fail(testInfo.project.name === 'legacy', 'The original handler read the wrong argument, so arrow keys did nothing.');
    await app.open();
    await page.getByRole('tab', { name: 'Details' }).press('ArrowLeft');
    await expect(page.getByRole('tab', { name: 'To Do' })).toBeFocused();
    await expect(page.locator('#todoPanel')).toContainText('Write the docs');
    await expect(page.locator('#todoPanel li')).toHaveCount(2);
    await page.getByRole('tab', { name: 'Overview' }).press('ArrowRight');
    await expect(page.locator('#monthlyProjectTargetsPanel')).toContainText('Other projects');
});

test('marks and unmarks leave', async ({ app, page }) => {
    await app.open({ filterHideLeaveDays: 'false' });
    await app.day('2026-06-10').getByTitle('Mark as Leave', { exact: true }).click();
    await expect(app.day('2026-06-10')).toHaveClass(/border-info/);
    expect(await app.stored('leavedays')).toBe('["2026-06-10"]');
    await expect(page.locator('#month-progress')).toContainText('of 88h expected.');
    await app.day('2026-06-10').getByTitle('Unmark as Leave').click();
    await expect(page.locator('#month-progress')).toContainText('of 96h expected.');
});

test('warns when holidays cannot load', async ({ app, api, page }) => {
    api.holidaysFail = true;
    await app.open();
    await expect(page.getByText('Argentina holiday data could not be loaded')).toBeVisible();
    await expect(page.locator('#month-progress')).toContainText('of 104h expected.');
});

test('exports visible entries to CSV', async ({ app, page }) => {
    await app.open();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('time-entries-June-2026.csv');
    const stream = await file.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    const lines = Buffer.concat(chunks).toString().split('\r\n');
    expect(lines).toHaveLength(13);
    expect(lines[0]).toBe('Date,Project,Scope,Task/Ticket,Duration,Notes');
    expect(lines[2]).toBe('2026-06-02,"Acme Portal","Task","101 - Build login","5h","Login form #api"');
});

test('settings persist and affect the dashboard', async ({ app, page }) => {
    await app.open();
    await page.getByRole('button', { name: 'Settings' }).last().click();
    const modal = page.locator('#settingsModal');
    await modal.getByLabel('Daily target').selectOption('6');
    await expect(page.locator('#month-progress')).toContainText('of 72h expected.');
    await modal.getByLabel('Default project').selectOption({ label: 'Internal' });
    await expect(app.toast('Default project saved.')).toBeVisible();
    await modal.getByLabel('Group daily entries by').selectOption('project');
    await modal.getByLabel('Open dashboard to').selectOption('matrix');
    await modal.getByLabel('Target hours for Acme Portal in June 2026').fill('40');
    await modal.getByLabel('Target hours for Acme Portal in June 2026').blur();
    await modal.getByLabel('Show project Internal').uncheck();
    await modal.getByLabel('Argentina public holidays').uncheck();
    await modal.getByRole('button', { name: 'Close' }).last().click();
    await expect(page.locator('#matrixPanel')).toBeVisible();
    await expect(page.locator('#matrixPanel thead')).not.toContainText('Internal');
    expect(await app.stored('dailyWorkHours')).toBe('6');
    expect(await app.stored('defaultProject')).toBe('p3');
    expect(await app.stored('entryGroupingMode')).toBe('project');
    expect(await app.stored('preferredView')).toBe('matrix');
    expect(await app.stored('projectTargetHoursByMonth')).toBe('{"2026-06":{"p1":40}}');
    expect(await app.stored('hiddenProjects')).toBe('["p3"]');
    expect(await app.stored('argentinaHolidaysEnabled')).toBe('false');
    expect(await app.stored('filterHideHolidays')).toBe('false');
    await page.getByRole('tab', { name: 'Project targets' }).click();
    await expect(page.locator('#monthlyProjectTargetsPanel li', { hasText: 'Acme Portal' })).toContainText('38h / 40h');
});

test('switches theme', async ({ app, page }) => {
    await app.open();
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: 'Dark mode' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light');
    expect(await app.stored('theme')).toBe('light');
});
