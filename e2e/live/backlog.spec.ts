import { expect, test } from './fixtures';

test('estimates a task, writes its description and adds it to the sprint', async ({ app, api, page }) => {
    const { id, number } = await api.borrowTask();
    await app.open({}, '/backlog');
    const backlog = page.getByRole('region', { name: 'Backlog' });
    const row = page.locator(`[data-task="${id}"]`);
    await page.getByLabel('Search the backlog').fill(`#${number}`);
    await row.getByRole('button', { name: `Change complexity of task ${number}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^L / }).click();
    await expect(row).toContainText('L');

    await row.locator('.plan-row-title').click();
    const panel = page.getByRole('complementary', { name: `Task ${number}` });
    await panel.getByRole('button', { name: 'Edit in Markdown' }).click();
    const text = `Written at ${Date.now()}`;
    const modal = page.locator('#descriptionModal');
    await modal.getByRole('textbox', { name: 'Description in Markdown' }).fill(`## Goal\n\n- **${text}**`);
    await modal.getByRole('button', { name: 'Save' }).click();
    await expect(modal).toHaveCount(0);
    await expect(panel.locator('.safe-html').first()).toContainText(text);
    await panel.getByRole('button', { name: 'Close task' }).click();

    // One drag assigns it and moves it to To Do.
    const lane = page.getByRole('region', { name: 'Sprint by developer' }).getByRole('region').first();
    const person = await lane.getAttribute('aria-label');
    await row.dragTo(lane);
    await expect(backlog.locator(`[data-task="${id}"]`)).toHaveCount(0);
    await expect.poll(async () => {
        const task = await api.task(id);
        return [task.status, task.complexity, task.assignees?.map(({ label }) => label)];
    }).toEqual(['toDo', 'l', [person]]);
    expect((await api.task(id) as { description?: string }).description).toContain(`<strong>${text}</strong>`);

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(row).toBeVisible();
    await expect.poll(async () => { const task = await api.task(id); return [task.status, task.assignees?.length ?? 0]; }).toEqual(['new', 0]);
    await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
});
