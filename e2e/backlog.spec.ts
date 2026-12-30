import { PROJECTS, USER, type TaskRecord } from './fakeApi';
import { expect, test } from './fixtures';
import type { Locator, Page } from '@playwright/test';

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
const region = (page: Page, name: string | RegExp) => page.getByRole('region', { name, exact: true });
const backlog = (page: Page) => region(page, 'Backlog');
const lane = (page: Page, name: string) => region(page, name);
const bar = (page: Page) => page.locator('.planner-bar');
const total = (page: Page) => page.locator('.planner-total');
const row = (scope: Page | Locator, number: number) => scope.locator(`[data-task="b${number}"]`);
const panel = (page: Page, number: number) => page.getByRole('complementary', { name: `Task ${number}` });
const keys = { keybindingsEnabled: 'true' };

test.beforeEach(({ api }) => {
    api.tasks = tasks;
    api.labels = [wishlist, { id: 'l2', label: 'Cutover' }];
    api.packages = [reports, { id: 'k2', label: 'Security' }];
    api.members = [{ user: me, role: 'teamLead' }, { user: other, role: 'developer' }, { user: { id: 'u3', label: 'Quality Panda' }, role: 'qa' }];
});

test('shows the sprint by developer, with what is usual for each one', async ({ app, page }) => {
    await app.open();
    await page.getByRole('link', { name: 'Planning' }).click();
    await expect(total(page)).toHaveText('21');
    await expect(bar(page)).toContainText('19 to reach the minimum of 40');
    await expect(bar(page)).toContainText('Usual sprint: 10 points');
    await expect(bar(page)).toContainText('1 without complexity');
    await expect(lane(page, 'Panda Tester')).toContainText('21 pts · 84h');
    await expect(lane(page, 'Panda Tester')).toContainText('usual 8');
    await expect(lane(page, 'Red Panda')).toContainText('12 below minimum');
    await expect(lane(page, 'Quality Panda')).toHaveCount(0);
    // A shared task is in both lists.
    await expect(row(page, 205)).toHaveCount(2);

    await page.getByRole('button', { name: 'Hide tasks' }).click();
    await expect(row(page, 203)).toBeHidden();
    await expect(lane(page, 'Red Panda')).toContainText('2 tasks');
    await page.getByRole('button', { name: 'Show tasks' }).click();

    await page.getByLabel('Sprint', { exact: true }).selectOption({ label: 'Release 7, in review' });
    await expect(total(page)).toHaveText('14');
    await expect(lane(page, 'Red Panda')).toContainText('In Review');
});

test('drags a task onto a developer to assign it and add it to the sprint', async ({ app, api, page }) => {
    await app.open({}, { path });
    await row(page, 201).hover();
    await page.mouse.down();
    // The first move starts the drag and the next ones carry the task.
    await page.mouse.move(400, 400, { steps: 3 });
    await expect(row(page, 203)).toBeHidden();
    const target = (await lane(page, 'Red Panda').boundingBox())!;
    await page.mouse.move(target.x + 200, target.y + 20, { steps: 3 });
    await page.mouse.move(target.x + 210, target.y + 20);
    await expect(lane(page, 'Red Panda')).toContainText('8 → 13 pts');
    await page.mouse.up();
    await expect(row(lane(page, 'Red Panda'), 201)).toBeVisible();
    await expect(row(backlog(page), 201)).toHaveCount(0);
    await expect(total(page)).toHaveText('26');
    expect(api.writes).toEqual([{ method: 'PUT', path: '/data/dev.tasks/b201/readyForDevelopment', body: { assignees: ['u2'] } }]);

    // Undo leaves it as it was, with who had it before.
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(row(backlog(page), 201)).toContainText('Panda');
    await expect(total(page)).toHaveText('21');
    await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('drags between developers, and back to the backlog only what has not started', async ({ app, api, page }) => {
    await app.open({}, { path });
    await expect(row(page, 203)).toBeVisible();
    await row(lane(page, 'Panda Tester'), 205).dragTo(lane(page, 'Nobody yet'));
    await expect(row(lane(page, 'Nobody yet'), 205)).toBeVisible();
    await row(lane(page, 'Panda Tester'), 203).dragTo(lane(page, 'Red Panda'));
    await expect(row(lane(page, 'Red Panda'), 203)).toBeVisible();
    await expect.poll(() => api.writes.map(({ body }) => body)).toEqual([{ assignees: [] }, { assignees: ['u2'] }]);

    await row(lane(page, 'Panda Tester'), 206).dragTo(backlog(page));
    await expect(app.toast('#206 already started, so it stays in the sprint.')).toBeVisible();
    await row(lane(page, 'Red Panda'), 203).dragTo(backlog(page));
    await expect(row(backlog(page), 203)).toBeVisible();
    expect(api.writes.at(-1)?.path).toBe('/data/dev.tasks/b203/backToNew');
});

test('drags a whole selection', async ({ app, api, page }) => {
    await app.open({}, { path });
    await page.getByLabel('Select every task in the backlog').check();
    await row(backlog(page), 202).dragTo(lane(page, 'Red Panda'));
    await expect(backlog(page)).toContainText('The backlog is empty.');
    await expect(page.getByRole('toolbar')).toHaveCount(0);
    expect(api.writes.map(write => [write.path.split('/')[3], write.body]).sort()).toEqual([['b201', { assignees: ['u2'] }], ['b202', { assignees: ['u2'] }]]);
});

test('plans with the keyboard', async ({ app, api, page }) => {
    await app.open(keys, { path });
    await expect(row(page, 201)).toHaveClass(/current/);
    await page.keyboard.press('j');
    await page.keyboard.press('4');
    await expect(row(page, 202)).toContainText('L');
    await expect(lane(page, 'Red Panda').locator('kbd')).toHaveText('R');
    await page.keyboard.press('r');
    await expect(row(lane(page, 'Red Panda'), 202)).toBeVisible();
    await expect(total(page)).toHaveText('26');
    await page.keyboard.press('z');
    await expect(row(backlog(page), 202)).toBeVisible();
    await page.keyboard.press('z');
    await expect(row(backlog(page), 202)).toContainText('?');
    await page.keyboard.press('/');
    await page.keyboard.type('xr4');
    await expect(backlog(page)).toContainText('No tasks match');
    expect(api.writes[1]).toMatchObject({ path: '/data/dev.tasks/b202/readyForDevelopment', body: { assignees: ['u2'] } });
    expect(api.tasks.find(({ id }) => id === 'b202')).toMatchObject({ status: 'new', assignees: [] });
});

test('estimates one task after another in the panel', async ({ app, page }) => {
    await app.open(keys, { path });
    await page.getByRole('button', { name: '#201 Design export' }).click();
    await expect(panel(page, 201)).toBeVisible();
    await page.keyboard.press('1');
    await expect(panel(page, 202)).toBeVisible();
    await expect(row(page, 201)).toContainText('XS');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('complementary')).toHaveCount(0);
});

test('keeps shortcuts off until they are turned on', async ({ app, api, page }) => {
    await app.open({}, { path });
    await expect(row(page, 201)).toBeVisible();
    await page.keyboard.press('4');
    await page.getByRole('button', { name: 'Turn on keyboard shortcuts' }).click();
    await expect(row(page, 201)).toHaveClass(/current/);
    expect(api.writes).toEqual([]);
});

test('shares, moves and changes a task from the panel', async ({ app, api, page }) => {
    await app.open({}, { path });
    await page.getByRole('button', { name: '#203 Fix crash' }).click();
    const task = panel(page, 203);
    await task.getByRole('button', { name: 'Red Panda' }).click();
    await expect(row(page, 203)).toHaveCount(2);
    await expect.poll(() => api.writes.length).toBe(1);
    await task.getByRole('button', { name: 'Panda Tester' }).click();
    await expect(row(page, 203)).toHaveCount(1);
    await task.getByRole('button', { name: 'low' }).click();
    await task.getByRole('button', { name: 'Change package' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Security' }).click();
    await task.getByRole('button', { name: 'Change labels' }).click();
    await page.getByRole('dialog').getByLabel('Cutover').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Apply' }).click();
    await expect(task).toContainText('Security');
    await expect(task).toContainText('Cutover');
    await expect.poll(() => api.writes.map(({ body }) => body)).toEqual([{ assignees: [me.id, 'u2'] }, { assignees: ['u2'] }, { priority: 'low' }, { package: 'k2' }, { labels: ['l2'] }]);
    await task.getByRole('button', { name: 'Back to the backlog' }).click();
    await expect(row(backlog(page), 203)).toBeVisible();
});

test('edits several tasks at once, keeping what each one already had', async ({ app, api, page }) => {
    await app.open({}, { path });
    await page.getByLabel('Select every task in the backlog').check();
    const toolbar = page.getByRole('toolbar', { name: 'Selected tasks' });
    await expect(toolbar).toContainText('2 selected · 5 points · 20h');
    await toolbar.getByRole('button', { name: 'Labels' }).click();
    const editor = page.getByRole('dialog', { name: 'Change labels' });
    await expect(editor).toContainText('1 of 2');
    await editor.getByLabel('Cutover').check();
    await editor.getByRole('button', { name: 'Apply' }).click();
    await expect.poll(() => Object.fromEntries(api.writes.map(write => [write.path.slice(-4), write.body?.labels]))).toEqual({ b201: ['l1', 'l2'], b202: ['l2'] });
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => api.tasks.slice(0, 2).map(({ labels }) => (labels as typeof api.labels).map(({ id }) => id))).toEqual([['l1'], []]);

    // A filter hides a selected task, so it is left out of the next change.
    await page.getByLabel('Search the backlog').fill('idea');
    await expect(toolbar).toContainText('1 selected');
    await toolbar.getByLabel('Give the selected tasks to').selectOption('Nobody yet');
    await expect(row(lane(page, 'Nobody yet'), 202)).toBeVisible();
});

test('puts back what could not be saved and says which task it was', async ({ app, api, page }) => {
    api.lockedTasks = ['b202'];
    await app.open({}, { path });
    await row(backlog(page), 202).dragTo(lane(page, 'Red Panda'));
    await expect(app.toast('Could not change #202.')).toBeVisible();
    await expect(row(backlog(page), 202)).toBeVisible();
    await page.getByLabel('Select every task in the backlog').check();
    await page.getByRole('toolbar').getByRole('button', { name: 'Priority' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'hotfix' }).click();
    await expect(row(page, 201).getByLabel('hotfix priority')).toBeVisible();
    await expect(row(page, 202).getByLabel('low priority')).toBeVisible();
});

test('says when the board puts a task in another sprint', async ({ app, api, page }) => {
    // Above the planned card, To Do belongs to the sprint in progress.
    api.tasks = [...tasks.slice(0, 5), release(9, 'toDo'), ...tasks.slice(5)];
    await app.open({}, { path });
    await expect(page.getByLabel('Sprint', { exact: true }).locator('option:checked')).toHaveText('Release 9, planned');
    await row(backlog(page), 201).dragTo(lane(page, 'Red Panda'));
    await expect(app.toast('#201 moved to To Do, where the board puts it in Release 8.')).toBeVisible();
});

test('works with several projects and remembers the last one', async ({ app, page }) => {
    await app.open({}, { path });
    await backlog(page).getByRole('button', { name: 'No complexity' }).click();
    await expect(backlog(page)).toContainText('1 of 2');
    await page.getByLabel('Search the backlog').fill('design');
    await expect(backlog(page)).toContainText('No tasks match');
    await page.getByLabel('Project').selectOption('p2');
    await expect(row(backlog(page), 299)).toBeVisible();
    await expect(page.getByLabel('Sprint', { exact: true }).locator('option:checked')).toHaveText('No release yet, planned');
    await page.reload();
    await expect(row(backlog(page), 299)).toBeVisible();
});

test('compares sprints', async ({ app, page }) => {
    await app.open({ planningView: 'history' }, { path });
    const table = page.getByRole('table');
    await expect(table.getByRole('columnheader')).toHaveText(['Points', 'R4', 'R5', 'R6', 'R7', 'R8', 'Average']);
    await expect(table.getByRole('row', { name: /^Panda Tester/ }).getByRole('cell')).toHaveText(['3', '8', '13', '1', '21', '8']);
    await expect(table.getByRole('row', { name: /^Total/ }).getByRole('cell')).toHaveText(['3', '8', '18', '14', '21', '10']);
});

test('goes back in time in the history, and shows more at once', async ({ app, api, page }) => {
    api.tasks = [release(30, 'inProgress'), task(400, 'Now', 'inProgress', { complexity: 's', assignees: [me] }),
        ...Array.from({ length: 20 }, (_, i) => 29 - i).flatMap(number => [release(number, 'released'), delivered(500 + number, number, 'm')])];
    await app.open({ planningView: 'history' }, { path });
    const heads = page.getByRole('columnheader');
    await expect(page.getByText('Release 23 to Release 30 · 8 of 21')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Newer' })).toBeDisabled();
    await page.getByRole('button', { name: 'Older' }).click();
    await expect(page.getByText('Release 15 to Release 22')).toBeVisible();
    await page.getByRole('button', { name: 'Older' }).click();
    // The last step stops at the first release instead of leaving gaps.
    await expect(page.getByText('Release 10 to Release 17')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Older' })).toBeDisabled();
    await page.getByRole('button', { name: 'Newer' }).click();
    await expect(page.getByText('Release 18 to Release 25')).toBeVisible();
    await page.getByLabel('Show').selectOption('All releases');
    await expect(heads).toHaveCount(23);
    await expect(page.getByText('average of R27, R28, R29: 3')).toBeVisible();
    await page.reload();
    await expect(heads).toHaveCount(23);
});

test('keeps the page still when a menu opens', async ({ app, api, page }) => {
    api.tasks = [...Array.from({ length: 40 }, (_, i) => task(i, `Idea ${i}`, 'new', { complexity: 's' })), ...tasks];
    await page.setViewportSize({ width: 1440, height: 800 });
    await app.open({}, { path });
    const scroll = () => page.evaluate(() => [scrollY, ...[...document.querySelectorAll('.planner-scroll')].map(({ scrollTop }) => scrollTop)].some(Boolean));
    await page.getByRole('button', { name: 'Change complexity of task 3', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: /^S / })).toBeFocused();
    expect(await scroll()).toBe(false);
    await page.getByRole('dialog').getByRole('button', { name: /^L / }).click();
    await expect(row(page, 3)).toContainText('L');
    expect(await scroll()).toBe(false);
    await page.getByRole('button', { name: '#203 Fix crash' }).click();
    await panel(page, 203).getByRole('button', { name: 'L 5' }).hover();
    await expect(page.getByRole('tooltip')).toHaveText('20 hours');
    await panel(page, 203).getByRole('button', { name: 'Change labels' }).click();
    await expect(page.getByRole('dialog').getByLabel('Cutover')).toBeFocused();
    expect(await scroll()).toBe(false);
});

test('shows a task with its notes, without running what is inside them', async ({ app, page }) => {
    await app.open({}, { path });
    await page.getByLabel('Sprint', { exact: true }).selectOption({ label: 'Release 7, in review' });
    await page.getByRole('button', { name: '#207 Review me' }).click();
    const task = panel(page, 207);
    await expect(task).toContainText('Goal');
    await expect(task).toContainText('Red Panda: changes requested');
    await expect(task.locator('.list-group-item').first()).toContainText('Second note');
    await task.getByLabel('Newest first').click();
    await expect(task.locator('.list-group-item').first()).toContainText('First note');
    expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
    await expect(task.locator('script, style, [onerror]')).toHaveCount(0);
});

/** Opens the description of a task in the editor. */
async function editDescription(page: Page, number: number) {
    await panel(page, number).getByRole('button', { name: 'Edit in Markdown' }).click();
    const modal = page.locator('#descriptionModal');
    return { modal, editor: modal.getByRole('textbox', { name: 'Description in Markdown' }) };
}

test('edits a description as Markdown', async ({ app, api, page }) => {
    api.tasks = tasks.map(item => item.id === 'b203' ? { ...item, description: '<p style="color:red">Old <b>text</b></p>' } : item);
    await app.open(keys, { path });
    await page.getByRole('button', { name: '#203 Fix crash' }).click();
    const { modal, editor } = await editDescription(page, 203);
    await expect(editor).toHaveText('Old **text**');
    await expect(modal.getByRole('alert')).toContainText('this is lost: colors');
    await expect(modal.getByRole('button', { name: 'Save' })).toBeDisabled();
    await expect(modal.getByRole('button', { name: 'Close', exact: true })).toHaveCount(2);
    // Letters are text here, not shortcuts, not even the one that opens the focus timer.
    await editor.press('Control+End');
    await page.keyboard.type(' jump 4q');
    await expect(page.locator('#pomodoroModal')).toHaveCount(0);
    expect(api.writes).toEqual([]);

    // Closing, in any way, or looking at another task doesn't lose what was written.
    await modal.locator('.btn-close').click();
    await expect(modal).toHaveCount(0);
    const task = panel(page, 203);
    await expect(task).toContainText('Unsaved changes');
    await task.getByRole('button', { name: 'Next task' }).click();
    await panel(page, 205).getByRole('button', { name: 'Previous task' }).click();
    await editDescription(page, 203);
    await expect(editor).toHaveText('Old **text** jump 4q');
    await modal.locator('.modal-footer').getByRole('button', { name: 'Close' }).click();
    await expect(modal).toHaveCount(0);
    await editDescription(page, 203);
    await modal.getByRole('button', { name: 'Save' }).click();
    await expect(modal).toHaveCount(0);
    await expect(task.locator('.safe-html')).toHaveText('Old text jump 4q');
    await expect(task).not.toContainText('Unsaved changes');
    expect(api.writes.map(({ body }) => body)).toEqual([{ description: '<p>Old <strong>text</strong> jump 4q</p>' }]);
});

test("does not overwrite someone else's description", async ({ app, api, page }) => {
    await app.open({}, { path });
    await page.getByRole('button', { name: '#203 Fix crash' }).click();
    const { modal, editor } = await editDescription(page, 203);
    await editor.fill('Mine');
    api.tasks = api.tasks.map(item => item.id === 'b203' ? { ...item, description: '<p>Theirs</p>' } : item);
    await modal.getByRole('button', { name: 'Save' }).click();
    await expect(app.toast('Someone else changed this description')).toBeVisible();
    await expect(editor).toHaveText('Mine');
    expect(api.writes).toEqual([]);
    await modal.getByRole('button', { name: 'Discard changes' }).click();
    await expect(panel(page, 203)).not.toContainText('Unsaved changes');
});

test('uses Vim keys in the editor without closing it with Escape', async ({ app, page }) => {
    await app.open({ ...keys, vimKeys: 'true' }, { path });
    await page.getByRole('button', { name: '#203 Fix crash' }).click();
    const { editor } = await editDescription(page, 203);
    await expect(editor).toBeFocused();
    await page.keyboard.type('ihello');
    await page.keyboard.press('Escape');
    await page.keyboard.type('x');
    await expect(editor).toHaveText('hell');
});

test('loads every task when there are more than Solutions returns at once', async ({ app, api, page }) => {
    api.tasks = Array.from({ length: 2300 }, (_, i) => task(i, `Bulk item-${i}`, 'new'));
    await app.open({}, { path });
    await expect(backlog(page).getByRole('listitem')).toHaveCount(200);
    await expect(page.getByRole('button', { name: 'Show all 2300 tasks' })).toBeVisible();
    await page.getByLabel('Search the backlog').fill('item-2299');
    await expect(backlog(page).getByRole('listitem')).toHaveCount(1);
});

test('offers to retry when tasks fail to load', async ({ app, page }) => {
    let fail = true;
    await page.route(/dev\.tasks\?.*status=new/, route => fail ? route.fulfill({ status: 500, body: '{}', headers: { 'access-control-allow-origin': '*' } }) : route.fallback());
    await app.open({}, { path });
    await expect(page.locator('main').getByRole('alert')).toContainText('could not be loaded');
    fail = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(backlog(page).getByRole('listitem')).toHaveCount(2);
});

test('returns to the login screen when the session expires while saving', async ({ app, api, page }) => {
    await app.open();
    api.expired = true;
    await app.entry('e2').getByRole('button', { name: 'Add 30 minutes' }).click();
    await expect(page.locator('#login')).toBeVisible();
    await expect(app.toast('Your session expired')).toHaveCount(1);
    expect(await app.stored('token')).toBeNull();
});

for (const theme of ['dark', 'light']) {
    test(`planning looks right, ${theme}`, async ({ app, page }) => {
        const problems: string[] = [];
        page.on('console', message => { if (['error', 'warning'].includes(message.type())) problems.push(message.text()); });
        page.on('pageerror', error => problems.push(error.message));
        await page.setViewportSize({ width: 1440, height: 800 });
        await app.open({ theme, ...keys }, { path });
        await expect(bar(page)).toContainText('Usual sprint');
        await expect(app.toast('Logged in')).toBeVisible();
        await page.clock.runFor(8_000);
        await expect(page.locator('.toast')).toHaveCount(0);
        await page.evaluate(() => document.fonts.ready);
        await page.getByLabel('Select task 202').check();
        await expect(page).toHaveScreenshot(`backlog-${theme}.png`);
        await page.getByRole('button', { name: 'Clear selection' }).click();
        await page.getByRole('button', { name: '#203 Fix crash' }).click();
        await expect(panel(page, 203)).toContainText('No description.');
        await panel(page, 203).getByRole('button', { name: 'Change labels' }).click();
        await expect(page).toHaveScreenshot(`backlog-panel-${theme}.png`);
        await page.keyboard.press('Escape');
        const { modal, editor } = await editDescription(page, 203);
        await editor.fill('## Goal\n\n- One **thing**');
        await expect(modal).toHaveCSS('opacity', '1');
        await expect(page).toHaveScreenshot(`backlog-editor-${theme}.png`, { mask: [page.locator('.cm-cursorLayer')] });
        await modal.getByRole('button', { name: 'Discard changes' }).click();
        // While the dialog fades it covers the page, and Playwright would scroll to look for the button.
        await expect(modal).toHaveCount(0);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        await page.getByRole('button', { name: 'History' }).click();
        await expect(page).toHaveScreenshot(`backlog-history-${theme}.png`);
        expect(problems).toEqual([]);
    });
}
