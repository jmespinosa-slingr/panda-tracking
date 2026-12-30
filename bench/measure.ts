import type { Browser, CDPSession, Page } from '@playwright/test';
import { ENTRIES_PER_DAY, monthEntries, months, SEARCH } from './data.ts';

export type Sample = Record<string, number>;

const NETWORK = { offline: false, latency: 40, downloadThroughput: 10_000_000 / 8, uploadThroughput: 5_000_000 / 8 };
const CPU_SLOWDOWN = 4;
export const CONDITIONS = `${CPU_SLOWDOWN}x slower CPU, 10 Mbps, 40 ms latency`;

declare global {
    interface Window {
        bench: {
            blocked: number;
            /** Milliseconds since `start` until a frame shows the condition met. */
            until(condition: () => boolean, start?: number): Promise<number>;
            entries(prefix: string): number;
            visible(selector: string): boolean;
        };
    }
}

/** Runs in the page before the app does. */
function installHelpers(): void {
    window.bench = {
        blocked: 0,
        until: (condition, start = 0) => new Promise((resolve, reject) => {
            const check = () => {
                if (condition()) setTimeout(() => resolve(performance.now() - start));
                else if (performance.now() - start > 20_000) reject(new Error(`Timed out: ${condition}`));
                else requestAnimationFrame(check);
            };
            requestAnimationFrame(check);
        }),
        entries: prefix => document.querySelectorAll(`#entries [id^="entry-${prefix}"]`).length,
        visible: selector => [...document.querySelectorAll<HTMLElement>(selector)].some(element => element.offsetParent !== null),
    };
    new PerformanceObserver(list => {
        for (const { duration } of list.getEntries()) window.bench.blocked += duration - 50;
    }).observe({ type: 'longtask', buffered: true });
    localStorage.setItem('solutions:timetracking:token', 'token');
    localStorage.setItem('solutions:timetracking:theme', 'dark');
}

const current = { prefix: `m${months.current}-`, count: monthEntries(months.current).length };
const other = { prefix: `m${months.other}-`, count: monthEntries(months.other).length };

/** Time until the whole month is on screen and usable. */
const untilReady = (page: Page): Promise<number> => page.evaluate(({ prefix, count }) => window.bench.until(() =>
    window.bench.entries(prefix) === count && !document.querySelector('#time-tracking-body')?.classList.contains('loading')), current);

async function interactions(page: Page): Promise<Sample> {
    const search = (text: string, count: number) => page.evaluate(([value, expected, prefix]) => {
        const input = document.querySelector<HTMLInputElement>('input[type="search"]');
        const start = performance.now();
        // React only notices values set through the native setter.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
        input?.dispatchEvent(new Event('input', { bubbles: true }));
        return window.bench.until(() => window.bench.entries(prefix) === expected, start);
    }, [text, count, current.prefix] as const);
    const click = (selector: string, shown: string) => page.evaluate(([target, result]) => {
        const start = performance.now();
        document.querySelector<HTMLElement>(target)?.click();
        return window.bench.until(() => window.bench.visible(result), start);
    }, [selector, shown] as const);

    const sample: Sample = {};
    sample['Search entries'] = await search(SEARCH, current.count / ENTRIES_PER_DAY);
    sample['Clear search'] = await search('', current.count);
    sample['Open matrix'] = await click('#matrixTab', '#matrixPanel tbody tr');
    sample['Back to details'] = await click('#detailsTab', '#entries [id^="entry-"]');
    sample['Add 30 minutes (saves)'] = await page.evaluate(prefix => {
        const entry = document.querySelector<HTMLElement>(`#entries [id^="entry-${prefix}"]`);
        const start = performance.now();
        entry?.querySelector<HTMLElement>('[aria-label="Add 30 minutes"]')?.click();
        return window.bench.until(() => entry?.textContent?.includes('1h30m') ?? false, start);
    }, current.prefix);
    await page.evaluate(() => window.bench.until(() => !document.querySelector('.loading')));
    sample['Open new entry form'] = await click('#entries [aria-label="Add a time entry"]', '#newEntryModal textarea');
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.body.classList.contains('modal-open'));
    sample['Change month (loads)'] = await page.evaluate(({ prefix, count, month }) => {
        const start = performance.now();
        document.querySelector<HTMLElement>(`#calendar [data-vc-months-month="${month}"]`)?.click();
        return window.bench.until(() => window.bench.entries(prefix) === count && !document.querySelector('.loading'), start);
    }, { ...other, month: months.other });
    return sample;
}

async function memory(session: CDPSession): Promise<Sample> {
    await session.send('HeapProfiler.collectGarbage');
    const { metrics } = await session.send('Performance.getMetrics');
    const value = (name: string): number => metrics.find(metric => metric.name === name)?.value ?? NaN;
    return { 'JS memory (MB)': value('JSHeapUsedSize') / 1_048_576, 'DOM nodes': value('Nodes') };
}

/** One visit with an empty cache, a second one with it, and the common actions. */
export async function measure(browser: Browser, url: string): Promise<Sample> {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' });
    try {
        const page = await context.newPage();
        const session = await context.newCDPSession(page);
        await session.send('Network.enable');
        await session.send('Performance.enable');
        await session.send('Network.emulateNetworkConditions', NETWORK);
        await session.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
        let bytes = 0;
        let apiCalls = 0;
        session.on('Network.loadingFinished', event => { bytes += event.encodedDataLength; });
        session.on('Network.requestWillBeSent', ({ request }) => { if (request.url.includes('/runtime/api/')) apiCalls++; });
        await page.addInitScript(installHelpers);

        const visit = async (): Promise<number> => {
            await page.goto(url, { waitUntil: 'commit' });
            return untilReady(page);
        };
        const ready = await visit();
        await page.waitForLoadState('networkidle');
        const paint = await page.evaluate(() => ({
            first: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? NaN,
            blocked: window.bench.blocked,
        }));
        const first: Sample = {
            'First paint': paint.first,
            'Month ready': ready,
            'Page blocked': paint.blocked,
            'Download (KB)': bytes / 1024,
            'API requests': apiCalls,
        };
        const repeat = await visit();
        await page.waitForLoadState('networkidle');
        const usage = await memory(session);
        return { ...first, 'Month ready, repeat visit': repeat, ...await interactions(page), ...usage };
    } finally {
        await context.close();
    }
}
