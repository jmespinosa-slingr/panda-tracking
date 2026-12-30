import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { FakeApi } from './fakeApi';

export const PREFIX = 'solutions:timetracking:';
export { expect };

/** CDN files the legacy app loads, cached per worker so tests don't download them repeatedly. */
const cdnCache = new Map<string, { body: Buffer; contentType: string }>();

export class App {
    constructor(readonly page: Page, readonly api: FakeApi, private readonly legacy: boolean) {}

    /** Opens the app signed in, with optional stored preferences. */
    async open(storage: Record<string, string> = {}, { signedIn = true } = {}): Promise<void> {
        const values = { ...(signedIn ? { token: 'tok' } : {}), theme: 'dark', ...storage };
        await this.page.addInitScript(([prefix, items]) => {
            if (sessionStorage.getItem('seeded')) return;
            sessionStorage.setItem('seeded', '1');
            for (const [key, value] of Object.entries(items)) localStorage.setItem(prefix + key, value);
        }, [PREFIX, values] as const);
        await this.page.goto('/');
        if (signedIn) await this.ready();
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

    /** Picks an option in a searchable select (Select2 before the port, react-select after it). */
    async pick(container: Locator, name: string): Promise<void> {
        if (this.legacy) {
            await container.locator('.select2-selection').last().click();
            await this.page.locator('.select2-results__option', { hasText: name }).click();
        } else {
            await container.locator('.search-select__control').last().click();
            await this.page.locator('.search-select__option', { hasText: name }).click();
        }
    }
}

export const test = base.extend<{ app: App; api: FakeApi }>({
    // eslint-disable-next-line no-empty-pattern
    api: async ({}, use) => use(new FakeApi()),
    app: async ({ page, api }, use, testInfo) => {
        await page.clock.install({ time: new Date('2026-06-17T10:00:00-03:00') });
        await page.route(/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|code\.jquery\.com/, async route => {
            const url = route.request().url();
            let file = cdnCache.get(url);
            if (!file) {
                const response = await route.fetch();
                file = { body: await response.body(), contentType: response.headers()['content-type'] ?? 'text/plain' };
                cdnCache.set(url, file);
            }
            await route.fulfill({ ...file, headers: { 'access-control-allow-origin': '*' } });
        });
        await api.install(page);
        await use(new App(page, api, testInfo.project.name === 'legacy'));
    },
});
