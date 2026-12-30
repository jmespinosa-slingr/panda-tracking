import { PROJECTS, USER, type TaskRecord } from './fakeApi';
import { expect, test } from './fixtures';

const me = { id: USER.id, label: USER.label };
const other = { id: 'u2', label: 'Red Panda' };
let number = 200;
const task = (title: string, status: string, fields: Partial<TaskRecord> = {}): TaskRecord => {
    number++;
    return { id: `b${number}`, number, label: `${number} - ${title}`, title, status, type: 'feature', priority: 'medium', project: PROJECTS[0]!, assignees: [], reviewers: [], reviewStatus: 'approved', ...fields };
};
const tasks = [
    task('Design export', 'new', { complexity: 'l', assignees: [me], package: { id: 'k1', label: 'Reports' }, labels: [{ id: 'l1', label: 'Wishlist' }] }),
    task('Unsized idea', 'new', { priority: 'low' }),
    task('Fix crash', 'toDo', { type: 'bug', priority: 'hotfix', complexity: 's' }),
    task('Release 7', 'toDo', { type: 'release', priority: null }),
    task('Build import', 'inProgress', { complexity: 'm', assignees: [me] }),
    task('Review me', 'inReview', {
        complexity: 'xl', assignees: [other], reviewers: [me, other], reviewStatus: 'pending',
        reviewFeedbacks: [{ reviewer: other, feedback: 'changesRequested' }],
        description: '<h3>Goal</h3><p>Keep <b>this</b><img src="x" onerror="window.hacked = true"><script>window.hacked = true</script></p>',
        notes: [
            { id: 'n1', note: '<p>First note</p>', timestamp: 1_781_000_000_000, addedBy: other },
            { id: 'n2', note: '<p>Second note</p><style>body{display:none}</style>', timestamp: 1_781_100_000_000, addedBy: me },
        ],
    }),
    task('Approved work', 'inReview', { complexity: 'xs', reviewers: [other], reviewFeedbacks: [{ reviewer: other, feedback: 'approved' }] }),
    task('Elsewhere', 'new', { project: PROJECTS[1]! }),
];
const path = '/backlog';

test.beforeEach(({ api }) => { api.tasks = tasks; });

test('opens from the navbar and shows each tab\'s statuses with their points', async ({ app, api, page }) => {
    await app.open();
    await page.getByRole('link', { name: 'Backlog' }).click();
    await expect(page.getByRole('region', { name: 'New' }).getByRole('listitem')).toHaveCount(2);
    await expect(page.getByRole('region', { name: 'New' })).toContainText('5 points');
    await expect(page.getByRole('region', { name: 'To Do' })).toContainText('2 points');
    await expect(page.getByText('Elsewhere')).toHaveCount(0);
    const loaded = () => api.reads.filter(read => read.includes('dev.tasks') && read.includes('_sortField=rank')).map(read => /&status=(\w+)/.exec(read)?.[1]);
    expect(loaded().sort()).toEqual(['new', 'toDo']);

    await page.getByRole('tab', { name: 'Development' }).click();
    await expect(page.getByRole('region', { name: 'In Review' }).getByRole('listitem')).toHaveCount(2);
    await expect(page.getByRole('region', { name: 'New' })).toHaveCount(0);
    expect(loaded()).toContain('inProgress');
    await page.reload();
    await expect(page.getByRole('tab', { name: 'Development' })).toHaveAttribute('aria-selected', 'true');
});

test('searches and filters', async ({ app, page }) => {
    await app.open({ backlogTab: 'development' }, { path });
    const review = page.getByRole('region', { name: 'In Review' });
    await expect(review.getByRole('listitem')).toHaveCount(2);
    await page.getByRole('button', { name: 'Pending approval' }).click();
    await expect(review.getByRole('listitem')).toHaveCount(1);
    await expect(review).toContainText('1 of 2');
    await expect(page.getByRole('region', { name: 'To Do' })).toContainText('No tasks match the current filters.');

    // Planning doesn't offer that filter, so it doesn't apply there.
    await page.getByRole('tab', { name: 'Planning' }).click();
    const fresh = page.getByRole('region', { name: 'New' });
    await expect(fresh.getByRole('listitem')).toHaveCount(2);
    await page.getByRole('button', { name: 'Missing complexity' }).click();
    await expect(fresh.getByRole('listitem')).toContainText('Unsized idea');
    await page.getByRole('button', { name: 'Missing complexity' }).click();
    await page.getByLabel('Search tasks').fill('wishlist reports');
    await expect(fresh.getByRole('listitem')).toContainText('Design export');
});

test('remembers the project and closed sections', async ({ app, page }) => {
    await app.open({}, { path });
    await page.getByLabel('Project').selectOption('p2');
    await expect(page.getByText('Elsewhere')).toBeVisible();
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
    await expect(modal).toContainText('Panda Tester: pending');
    await expect(modal).toContainText('Red Panda: changes requested');
    await expect(modal.locator('.list-group-item').first()).toContainText('Second note');
    await modal.getByLabel('Newest first').click();
    await expect(modal.locator('.list-group-item').first()).toContainText('First note');
    expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
    await expect(modal.locator('script, style, [onerror]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
});

test('loads every task when there are more than Solutions returns at once', async ({ app, api, page }) => {
    api.tasks = Array.from({ length: 2300 }, (_, i) => task(`Bulk item-${i}`, 'new'));
    await app.open({}, { path });
    await expect(page.getByRole('button', { name: /^New/ })).toContainText('2300');
    expect(api.reads.filter(read => read.includes('status=new'))).toHaveLength(3);
    await expect(page.locator('#backlog-new li')).toHaveCount(200);
    await expect(page.getByRole('button', { name: 'Show all 2300 tasks' })).toBeVisible();
    await page.getByLabel('Search tasks').fill('item-2299');
    await expect(page.getByRole('region', { name: 'New' }).getByRole('listitem')).toHaveCount(1);
});

test('offers to retry when tasks fail to load', async ({ app, page }) => {
    let fail = true;
    await page.route(/dev\.tasks\?.*status=new/, route => fail ? route.fulfill({ status: 500, body: '{}', headers: { 'access-control-allow-origin': '*' } }) : route.fallback());
    await app.open({}, { path });
    const section = page.getByRole('region', { name: 'New' });
    await expect(section.getByRole('alert')).toBeVisible();
    await expect(page.getByText('Fix crash')).toBeVisible();
    fail = false;
    await section.getByRole('button', { name: 'Retry' }).click();
    await expect(section.getByRole('listitem')).toHaveCount(2);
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
    test(`backlog looks right, ${name}`, async ({ app, page }) => {
        const problems: string[] = [];
        page.on('console', message => { if (['error', 'warning'].includes(message.type())) problems.push(message.text()); });
        page.on('pageerror', error => problems.push(error.message));
        await page.setViewportSize({ width, height: 844 });
        await app.open({ theme, backlogTab: 'development' }, { path });
        await expect(page.getByText('Approved work')).toBeVisible();
        await expect(app.toast('Logged in')).toBeVisible();
        await page.clock.runFor(8_000);
        await expect(page.locator('.toast')).toHaveCount(0);
        await page.evaluate(() => document.fonts.ready);
        await expect(page).toHaveScreenshot(`backlog-${name}.png`, { fullPage: true });
        await page.getByRole('button', { name: 'Build import' }).click();
        await expect(page.locator('#taskModal')).toContainText('No description.');
        expect(problems).toEqual([]);
    });
}
