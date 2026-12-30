import { expect, test, type App } from './fixtures';

/** Charts and spinners animate on their own clocks; wait for them and for toasts to go away. */
async function settle(app: App): Promise<void> {
    await expect(app.toast('Logged in')).toBeVisible();
    await app.page.clock.runFor(8_000);
    await expect(app.page.locator('.toast')).toHaveCount(0);
    await app.page.clock.pauseAt(new Date('2026-06-17T10:05:00-03:00'));
    await app.page.evaluate(() => document.fonts.ready);
    await app.page.mouse.move(0, 0);
}
/** Text that carries the time of the last refresh. */
const mask = (app: App) => [app.page.getByText(/^Updated /)];

for (const theme of ['dark', 'light']) {
    test(`dashboard, ${theme}`, async ({ app, page }) => {
        await app.open({ theme });
        await settle(app);
        await expect(page).toHaveScreenshot(`dashboard-${theme}.png`, { fullPage: true, mask: mask(app) });
    });
    test(`matrix, ${theme}`, async ({ app, page }) => {
        await app.open({ theme, preferredView: 'matrix', filterHideHolidays: 'false', hideWeekends: 'false' });
        await settle(app);
        await expect(page.locator('#matrixPanel')).toHaveScreenshot(`matrix-${theme}.png`);
    });
    test(`new entry form, ${theme}`, async ({ app, page }) => {
        await app.open({ theme, defaultProject: 'p1', defaultScope: 'task' });
        await settle(app);
        await app.day('2026-06-10').getByRole('button', { name: 'Add a time entry' }).click();
        await page.clock.runFor(1_000);
        const modal = page.locator('#newEntryModal');
        await app.pick(modal, '101 - Build login');
        await modal.getByLabel('Schedule').check();
        await page.clock.runFor(1_000);
        await modal.getByLabel('Notes for entry 1').focus();
        await expect(modal.locator('.modal-content')).toHaveScreenshot(`new-entry-${theme}.png`);
    });
}

test('dashboard, mobile', async ({ app, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await app.open();
    await settle(app);
    await expect(page).toHaveScreenshot('dashboard-mobile.png', { fullPage: true, mask: mask(app) });
});

test('login', async ({ app, page }) => {
    await app.open({}, { signedIn: false });
    await expect(page).toHaveScreenshot('login.png');
});

test('settings', async ({ app, page }) => {
    await app.open();
    await settle(app);
    await page.getByRole('button', { name: 'Settings' }).last().click();
    await page.clock.runFor(1_000);
    await expect(page.locator('#settingsModal .modal-content')).toHaveScreenshot('settings.png');
});

test('focus session', async ({ app, page }) => {
    await app.open();
    await settle(app);
    await page.keyboard.press('p');
    await page.clock.runFor(1_000);
    await expect(page.locator('#pomodoroModal .modal-content')).toHaveScreenshot('focus.png');
});

test('To-Do form', async ({ app, page }) => {
    await app.open({ defaultProject: 'p1', defaultScope: 'task' });
    await settle(app);
    await app.day('2026-06-10').getByRole('button', { name: 'Add a To-Do' }).click();
    await page.clock.runFor(1_000);
    await expect(page.locator('#newTodoModal .modal-content')).toHaveScreenshot('new-todo.png');
});

test('edit form', async ({ app, page }) => {
    await app.open();
    await settle(app);
    await app.entry('e2').getByRole('button', { name: 'More entry actions' }).click();
    await app.entry('e2').getByRole('button', { name: 'Edit' }).click();
    await page.clock.runFor(1_000);
    await expect(page.locator('#editEntryModal .modal-content')).toHaveScreenshot('edit-entry.png');
});
