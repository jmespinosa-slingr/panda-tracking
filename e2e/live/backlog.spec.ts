import { expect, test } from './fixtures';

test('shows the project\'s tasks and their details', async ({ app, page }) => {
    await app.open({}, '/backlog');
    const section = page.getByRole('region', { name: 'New' });
    const title = section.getByRole('button', { name: 'Test Task', exact: true });
    await expect(title).toBeVisible();
    await page.getByRole('button', { name: 'My tasks' }).click();
    await page.getByLabel('Search tasks').fill('test task');
    await expect(title).toBeVisible();
    await title.click();
    await expect(page.locator('#taskModal')).toContainText('Description');
    await expect(page.locator('#taskModal').getByRole('alert')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Development' }).click();
    await expect(page.getByRole('region', { name: 'In Review' })).toContainText(/No tasks|#\d+/);
    await expect(page.getByRole('alert')).toHaveCount(0);
});
