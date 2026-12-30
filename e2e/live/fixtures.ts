import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { DEV_API, DevApi, TAG } from './devApi';

export { expect };

export class LiveApp {
    constructor(readonly page: Page, private readonly token: string) {}

    /** Opens the app with a session that is already signed in. */
    async open(storage: Record<string, string> = {}, path = '/'): Promise<void> {
        await this.page.addInitScript(values => {
            if (sessionStorage.getItem('seeded')) return;
            sessionStorage.setItem('seeded', '1');
            for (const [key, value] of Object.entries(values)) localStorage.setItem(`solutions:timetracking:${key}`, value);
        }, { token: this.token, suggestionsEnabled: 'false', ...storage });
        await this.page.goto(path);
        if (path === '/') await this.ready();
    }

    async ready(): Promise<void> {
        await expect(this.page.locator('#time-tracking-body')).toHaveAttribute('aria-busy', 'false');
        await expect(this.page.getByLabel('Filter by project').locator('option').nth(1)).toBeAttached();
    }

    day(date: string): Locator { return this.page.locator(`[id="${date}"]`); }
    entry(date: string, notes: string): Locator { return this.day(date).locator('[id^="entry-"]', { hasText: notes }); }
    toast(text: string): Locator { return this.page.locator('.toast', { hasText: text }).last(); }

    async pickFirstTask(form: Locator): Promise<string> {
        await form.locator('.search-select__control').click();
        const option = this.page.locator('.search-select__option').first();
        const name = await option.innerText();
        await option.click();
        return name;
    }
}

export const test = base.extend<{ app: LiveApp; notes: string }, { api: DevApi }>({
    // eslint-disable-next-line no-empty-pattern
    api: [async ({}, use) => use(await DevApi.signIn()), { scope: 'worker' }],
    /** Notes that identify the entries of one test. */
    // eslint-disable-next-line no-empty-pattern
    notes: async ({}, use, testInfo) => use(`${TAG} ${testInfo.title} ${testInfo.testId}-${testInfo.retry}`),
    app: async ({ page, api }, use) => {
        // A weekday in the middle of a month, so results don't depend on when the tests run.
        await page.clock.install({ time: new Date('2026-06-17T10:00:00-03:00') });
        const blocked: string[] = [];
        await page.route(url => url.hostname.endsWith('slingrs.io') && !url.href.startsWith(`${DEV_API}/`), route => {
            blocked.push(new URL(route.request().url()).pathname);
            return route.abort();
        });
        // Holidays come from another service, which these tests should not depend on.
        await page.route('**/v1/feriados/**', route => route.fulfill({ json: [] }));
        await use(new LiveApp(page, api.token));
        expect(blocked, 'requests to environments other than dev').toEqual([]);
    },
});
