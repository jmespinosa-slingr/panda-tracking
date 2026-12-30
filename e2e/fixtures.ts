import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { FakeApi } from './fakeApi';

export const PREFIX = 'solutions:timetracking:';
export { expect };

export class App {
    constructor(readonly page: Page, readonly api: FakeApi) {}

    /** Opens the app signed in, with optional stored preferences. */
    async open(storage: Record<string, string> = {}, { signedIn = true, path = '/' } = {}): Promise<void> {
        const values = { ...(signedIn ? { token: 'tok' } : {}), theme: 'dark', ...storage };
        await this.page.addInitScript(([prefix, items]) => {
            if (sessionStorage.getItem('seeded')) return;
            sessionStorage.setItem('seeded', '1');
            for (const [key, value] of Object.entries(items)) localStorage.setItem(prefix + key, value);
        }, [PREFIX, values] as const);
        await this.page.goto(path);
        if (signedIn && path === '/') await this.ready();
    }

    async ready(): Promise<void> {
        await expect(this.page.locator('#time-tracking-body')).not.toHaveClass(/loading/);
        await expect(this.page.getByLabel('Filter by project').locator('option')).toHaveCount(4);
        await this.page.waitForLoadState('networkidle');
    }

    day(date: string): Locator { return this.page.locator(`[id="${date}"]`); }
    entry(id: string): Locator { return this.page.locator(`#detailsPanel #entry-${id}`); }
    toast(text: string | RegExp): Locator { return this.page.locator('.toast', { hasText: text }).last(); }
    stored(key: string): Promise<string | null> {
        return this.page.evaluate(name => localStorage.getItem(name), PREFIX + key);
    }

    /** Picks an option in a searchable select. */
    async pick(container: Locator, name: string): Promise<void> {
        await container.locator('.search-select__control').last().click();
        await this.page.locator('.search-select__option', { hasText: name }).click();
    }
}

export const test = base.extend<{ app: App; api: FakeApi }>({
    // eslint-disable-next-line no-empty-pattern
    api: async ({}, use) => use(new FakeApi()),
    app: async ({ page, api }, use) => {
        await page.clock.install({ time: new Date('2026-06-17T10:00:00-03:00') });
        await api.install(page);
        await use(new App(page, api));
    },
});
