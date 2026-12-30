import { expect, test } from './fixtures';

test('estimates, assigns and plans a task', async ({ app, api, page }) => {
    const { id, number } = await api.borrowTask();
    await app.open({}, '/backlog');
    const row = page.locator(`#task-${id}`);
    await row.getByRole('button', { name: `Change complexity of task ${number}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^L / }).click();
    await expect(row).toContainText('L · 5 pt');
    await row.getByRole('button', { name: `Change assignees of task ${number}` }).click();
    await page.getByRole('dialog').getByRole('checkbox').first().check();
    await page.getByRole('dialog').getByRole('button', { name: 'Apply' }).click();
    await expect(row).not.toContainText('Unassigned');
    await expect.poll(async () => { const task = await api.task(id); return [task.complexity, task.assignees?.length]; }).toEqual(['l', 1]);

    await page.getByLabel(`Select task ${number}`).check();
    await page.getByRole('button', { name: 'Move to To Do' }).click();
    await expect(page.getByRole('region', { name: 'To Do' }).locator(`#task-${id}`)).toBeVisible();
    expect(await api.task(id)).toMatchObject({ status: 'toDo', complexity: 'l', assignees: [{}] });

    await page.reload();
    await expect(row).toContainText('L · 5 pt');
    await row.locator('.task-title').click();
    await expect(page.locator('#taskModal')).toContainText('Description');
    await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
});
