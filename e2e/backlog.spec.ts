import { PROJECTS, USER, type TaskRecord } from './fakeApi';
import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

const me = { id: USER.id, label: USER.label };
const other = { id: 'u2', label: 'Red Panda' };
const wishlist = { id: 'l1', label: 'Wishlist' };
const reports = { id: 'k1', label: 'Reports' };
const task = (number: number, title: string, status: string, fields: Partial<TaskRecord> = {}): TaskRecord => ({
    id: `b${number}`, number, label: `${number} - ${title}`, title, status, type: 'feature', priority: 'medium', project: PROJECTS[0]!, assignees: [], reviewers: [], reviewStatus: 'approved', ...fields,
});
const release = (number: number, status: string): TaskRecord =>
    task(900 + number, `Release ${number}`, status, { type: 'release', priority: null, releaseInformation: { number } });
const delivered = (number: number, inRelease: number, complexity: string, assignees = [me]): TaskRecord =>
    task(number, `Delivered ${number}`, 'released', { complexity, assignees, release: { id: `b${900 + inRelease}`, label: `Release ${inRelease}` } });

/** Release 8 is in progress and 7 in review, as in a real project. Listed in board order. */
const tasks = [
    task(201, 'Design export', 'new', { complexity: 'l', assignees: [me], package: reports, labels: [wishlist] }),
    task(202, 'Unsized idea', 'new', { priority: 'low' }),
    task(203, 'Fix crash', 'toDo', { type: 'bug', priority: 'hotfix', complexity: 'xl', assignees: [me] }),
    task(204, 'Unsized work', 'toDo', { assignees: [other] }),
    task(205, 'Shared work', 'toDo', { complexity: 'xl', assignees: [me, other] }),
    release(8, 'inProgress'),
    task(206, 'Build import', 'inProgress', { complexity: 'l', assignees: [me] }),
    release(7, 'inReview'),
    task(207, 'Review me', 'inReview', {
        complexity: 'xxl', assignees: [other], reviewers: [me, other], reviewStatus: 'pending',
        reviewFeedbacks: [{ reviewer: other, feedback: 'changesRequested' }],
        description: '<h3>Goal</h3><p>Keep <b>this</b><img src="x" onerror="window.hacked = true"><script>window.hacked = true</script></p>',
        notes: [
            { id: 'n1', note: '<p>First note</p>', timestamp: 1_781_000_000_000, addedBy: other },
            { id: 'n2', note: '<p>Second note</p><style>body{display:none}</style>', timestamp: 1_781_100_000_000, addedBy: me },
        ],
    }),
    task(208, 'Approved work', 'completed', { complexity: 'xs', assignees: [me] }),
    release(6, 'released'), delivered(301, 6, 'xxl'), delivered(302, 6, 'l', [other]),
    release(5, 'released'), delivered(303, 5, 'xl'),
    release(4, 'released'), delivered(304, 4, 'm', [me, other]),
    task(299, 'Elsewhere', 'new', { project: PROJECTS[1]! }),
];
const path = '/backlog';
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const summary = (page: Page) => section(page, 'Sprint summary');
/** The text of each cell in a row of the sprint summary. */
const cells = (page: Page, name: string) => summary(page).getByRole('row', { name: new RegExp(`^${name}`) }).getByRole('cell');

test.beforeEach(({ api }) => {
    api.tasks = tasks;
    api.labels = [wishlist, { id: 'l2', label: 'Cutover' }];
    api.packages = [reports, { id: 'k2', label: 'Security' }];
    api.members = [{ user: me, role: 'teamLead' }, { user: other, role: 'developer' }, { user: { id: 'u3', label: 'Quality Panda' }, role: 'qa' }];
});

test('adds up the sprint in progress by developer and compares it with others', async ({ app, page }) => {
    await app.open();
    await page.getByRole('link', { name: 'Planning' }).click();
    await expect(summary(page).getByRole('columnheader')).toHaveText(['Developer', 'Points', 'Hours', 'Release 7 (open)', 'Release 6', 'Release 5', 'Release 4', 'Average of last 3']);
    await expect(cells(page, 'Panda Tester')).toHaveText(['21', '84h', '1', '13', '8', '3', '8']);
    await expect(cells(page, 'Red Panda')).toHaveText(['812 below', '32h', '13', '5', '0', '3', '2.7']);
    await expect(cells(page, 'Total')).toHaveText(['21', '84h', '14', '18', '8', '3', '9.7']);
    await expect(summary(page)).toContainText('minimum 40');
    await expect(summary(page)).toContainText('1 task without complexity');
    await expect(summary(page)).not.toContainText('Quality Panda');

    await page.getByLabel('Sprint', { exact: true }).selectOption('Release 6');
    await expect(cells(page, 'Total')).toHaveText(['18', '72h', '8', '3', '5.5']);
});

test('shows which release each task belongs to', async ({ app, page }) => {
    await app.open({}, { path });
    await expect(section(page, 'To Do').getByText('Release 8')).toHaveCount(3);
    await expect(section(page, 'New').getByText('Release 8')).toHaveCount(0);
    await page.getByRole('tab', { name: 'In development' }).click();
    await expect(page.locator('#task-b207')).toContainText('Release 7');
});

test('estimates a task and updates the totals right away', async ({ app, api, page }) => {
    await app.open({}, { path });
    await page.getByRole('button', { name: 'Missing complexity' }).click();
    await expect(section(page, 'To Do').getByRole('listitem')).toHaveCount(1);
    await page.getByRole('button', { name: 'Change complexity of task 204' }).click();
    await page.getByRole('dialog', { name: 'Change complexity' }).getByRole('button', { name: /^L / }).click();
    await expect(section(page, 'To Do')).toContainText('No tasks match');
    await expect(cells(page, 'Red Panda').first()).toHaveText('137 below');
    await expect(cells(page, 'Total').first()).toHaveText('26');
    expect(api.writes).toEqual([{ method: 'PUT', path: '/data/dev.tasks/b204', body: { complexity: 'l' } }]);
});

test('changes priority, package, labels and assignees from the list', async ({ app, api, page }) => {
    await app.open({}, { path });
    const row = page.locator('#task-b202');
    const edit = (field: string) => row.getByRole('button', { name: `Change ${field} of task 202` }).click();
    await edit('priority');
    await page.getByRole('dialog').getByRole('button', { name: 'high' }).click();
    await edit('package');
    await page.getByRole('dialog').getByRole('button', { name: 'Security' }).click();
    await edit('labels');
    await page.getByRole('dialog').getByLabel('Cutover').check();
    await page.getByRole('dialog').getByLabel('Wishlist').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Apply' }).click();
    await edit('assignees');
    await page.getByRole('dialog').getByLabel('Red Panda').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Apply' }).click();
    for (const text of ['high', 'Security', 'Cutover', 'Wishlist', 'Red Panda']) await expect(row).toContainText(text);
    await expect.poll(() => api.writes.map(({ body }) => body)).toEqual([{ priority: 'high' }, { package: 'k2' }, { labels: ['l2', 'l1'] }, { assignees: ['u2'] }]);
    await page.reload();
    await expect(row).toContainText('Security');
});

test('edits several tasks at once, keeping what each one already had', async ({ app, api, page }) => {
    await app.open({}, { path });
    await page.getByLabel('Select every task in New').check();
    await page.getByLabel('Select task 203').check();
    const bar = page.getByRole('toolbar', { name: 'Selected tasks' });
    await expect(bar).toContainText('3 selected · 13 points · 52h');
    await bar.getByRole('button', { name: 'Labels' }).click();
    const editor = page.getByRole('dialog', { name: 'Change labels' });
    await expect(editor).toContainText('1 of 3');
    await editor.getByLabel('Cutover').check();
    await editor.getByRole('button', { name: 'Apply' }).click();
    await expect(app.toast('3 tasks updated.')).toBeVisible();
    expect(Object.fromEntries(api.writes.map(write => [write.path.slice(-4), write.body?.labels]))).toEqual({ b201: ['l1', 'l2'], b202: ['l2'], b203: ['l2'] });

    // A filter hides a selected task, so it is left out of the next change.
    await page.getByLabel('Search tasks').fill('idea');
    await expect(bar).toContainText('1 selected');
});

test('adds tasks to the sprint and takes them out', async ({ app, api, page }) => {
    await app.open({}, { path });
    await page.getByLabel('Select task 201').check();
    await page.getByRole('button', { name: 'Move to To Do' }).click();
    await expect(app.toast('Task #201 moved to To Do.')).toBeVisible();
    await expect(section(page, 'To Do')).toContainText('Design export');
    await expect(cells(page, 'Panda Tester').first()).toHaveText('26');
    await page.getByLabel('Select task 201').check();
    await page.getByRole('button', { name: 'Back to New' }).click();
    await expect(cells(page, 'Panda Tester').first()).toHaveText('21');
    expect(api.writes.map(write => write.path)).toEqual(['/data/dev.tasks/b201/readyForDevelopment', '/data/dev.tasks/b201/backToNew']);
});

test('puts back what could not be saved and says which task it was', async ({ app, api, page }) => {
    api.lockedTasks = ['b202'];
    await app.open({}, { path });
    await page.getByLabel('Select every task in New').check();
    await page.getByRole('toolbar').getByRole('button', { name: 'Priority' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'hotfix' }).click();
    await expect(app.toast('Could not change #202.')).toBeVisible();
    await expect(page.locator('#task-b201')).toContainText('hotfix');
    await expect(page.locator('#task-b202')).toContainText('low');
});

test('closes the quick edit with Escape without changing anything', async ({ app, api, page }) => {
    await app.open({}, { path });
    const button = page.getByRole('button', { name: 'Change priority of task 202' });
    await button.click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button).toBeFocused();
    expect(api.writes).toEqual([]);
});

test('searches, filters and remembers the project and closed sections', async ({ app, page }) => {
    await app.open({ backlogTab: 'development' }, { path });
    await page.getByRole('button', { name: 'Pending approval' }).click();
    await expect(section(page, 'In Review')).toContainText('1 of 2');
    await expect(section(page, 'In Progress')).toContainText('No tasks match the current filters.');
    // The other tab doesn't offer that filter, so it doesn't apply there.
    await page.getByRole('tab', { name: 'To plan' }).click();
    await expect(section(page, 'New').getByRole('listitem')).toHaveCount(2);
    await page.getByLabel('Search tasks').fill('wishlist reports');
    await expect(section(page, 'New').getByRole('listitem')).toContainText('Design export');

    await page.getByLabel('Project').selectOption('p2');
    await expect(page.getByText('Elsewhere')).toBeVisible();
    await expect(page.getByText('no sprint to add up')).toBeVisible();
    await page.getByRole('button', { name: /^To Do/ }).click();
    await page.reload();
    await expect(page.getByText('Elsewhere')).toBeVisible();
    await expect(page.getByRole('button', { name: /^To Do/ })).toHaveAttribute('aria-expanded', 'false');
});

test('shows a task with its notes, without running what is inside them', async ({ app, page }) => {
    await app.open({ backlogTab: 'development' }, { path });
    await page.getByRole('button', { name: 'Review me' }).click();
    const modal = page.locator('#taskModal');
    await expect(modal).toContainText('Goal');
    await expect(modal).toContainText('Red Panda: changes requested');
    await expect(modal.locator('.list-group-item').first()).toContainText('Second note');
    await modal.getByLabel('Newest first').click();
    await expect(modal.locator('.list-group-item').first()).toContainText('First note');
    expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
    await expect(modal.locator('script, style, [onerror]')).toHaveCount(0);
});

test('loads every task when there are more than Solutions returns at once', async ({ app, api, page }) => {
    api.tasks = Array.from({ length: 2300 }, (_, i) => task(i, `Bulk item-${i}`, 'new'));
    await app.open({}, { path });
    await expect(page.locator('#backlog-new li')).toHaveCount(200);
    await expect(page.getByRole('button', { name: 'Show all 2300 tasks' })).toBeVisible();
    await page.getByLabel('Search tasks').fill('item-2299');
    await expect(section(page, 'New').getByRole('listitem')).toHaveCount(1);
});

test('offers to retry when tasks fail to load', async ({ app, page }) => {
    let fail = true;
    await page.route(/dev\.tasks\?.*status=new/, route => fail ? route.fulfill({ status: 500, body: '{}', headers: { 'access-control-allow-origin': '*' } }) : route.fallback());
    await app.open({}, { path });
    await expect(page.locator('main').getByRole('alert')).toContainText('could not be loaded');
    fail = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(section(page, 'New').getByRole('listitem')).toHaveCount(2);
});

test('returns to the login screen when the session expires while saving', async ({ app, api, page }) => {
    await app.open();
    api.expired = true;
    await app.entry('e2').getByRole('button', { name: 'Add 30 minutes' }).click();
    await expect(page.locator('#login')).toBeVisible();
    await expect(app.toast('Your session expired')).toHaveCount(1);
    expect(await app.stored('token')).toBeNull();
});

for (const [name, theme, width] of [['dark', 'dark', 1280], ['light', 'light', 1280], ['mobile', 'dark', 390]] as const) {
    test(`planning looks right, ${name}`, async ({ app, page }) => {
        const problems: string[] = [];
        page.on('console', message => { if (['error', 'warning'].includes(message.type())) problems.push(message.text()); });
        page.on('pageerror', error => problems.push(error.message));
        await page.setViewportSize({ width, height: 844 });
        await app.open({ theme }, { path });
        await expect(summary(page)).toContainText('Average of last 3');
        await expect(app.toast('Logged in')).toBeVisible();
        await page.clock.runFor(8_000);
        await expect(page.locator('.toast')).toHaveCount(0);
        await page.evaluate(() => document.fonts.ready);
        await page.getByLabel('Select task 202').check();
        await expect(page).toHaveScreenshot(`backlog-${name}.png`, { fullPage: true });
        await page.getByRole('button', { name: 'Change labels of task 201' }).click();
        await expect(page.locator('#fieldEditor')).toHaveScreenshot(`field-editor-${name}.png`);
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Fix crash' }).click();
        await expect(page.locator('#taskModal')).toContainText('No description.');
        expect(problems).toEqual([]);
    });
}
