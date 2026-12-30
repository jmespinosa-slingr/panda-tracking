import { expect, test } from './fixtures';
test('opens every dialog and view without console errors', async ({ app, page }) => {
    const problems: string[] = [];
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text().slice(0, 400)); });
    page.on('pageerror', e => problems.push('PAGE ' + e.message));
    await app.open({ defaultProject: 'p1', defaultScope: 'task', leavedays: '["2026-06-12"]' });
    const close = async () => { await page.waitForTimeout(400); await page.keyboard.press('Escape'); await expect(page.locator('body')).not.toHaveClass(/modal-open/); };
    await app.day('2026-06-10').getByRole('button', { name: 'Add a time entry' }).click(); await close();
    await app.day('2026-06-10').getByRole('button', { name: 'Add a To-Do' }).click(); await close();
    for (const name of ['Edit', 'Copy', /Move$/, 'Remove']) {
        await app.entry('e2').getByRole('button', { name: 'More entry actions' }).click();
        await app.entry('e2').getByRole('button', { name }).click(); await close();
    }
    await page.getByRole('button', { name: 'Settings' }).last().click(); await close();
    await page.keyboard.press('p'); await close();
    await page.keyboard.press('v'); await page.keyboard.press('h'); await close();
    await page.getByRole('tab', { name: 'Matrix' }).click();
    await page.locator('#matrixPanel tbody tr').nth(1).getByRole('button').first().click(); await close();
    await page.getByRole('tab', { name: 'To Do' }).click();
    await page.locator('#calendar [data-vc-months-month="4"]').click();
    await app.ready();
    expect(problems).toEqual([]);
});
