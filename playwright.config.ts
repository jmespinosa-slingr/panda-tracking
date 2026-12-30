import { defineConfig, devices } from '@playwright/test';

/** Runs the production build against an in-memory API (e2e/fakeApi.ts); it never contacts Solutions. */
export default defineConfig({
    testDir: './e2e',
    testIgnore: 'live/**',
    fullyParallel: true,
    workers: 6,
    timeout: 20_000,
    reporter: 'list',
    snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
    expect: { timeout: 5_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
    use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://localhost:8090',
        channel: 'chrome',
        viewport: { width: 1280, height: 900 },
        locale: 'en-US',
        timezoneId: 'America/Argentina/Buenos_Aires',
        trace: 'off',
    },
    webServer: { command: 'npx vite build && npx vite preview --port 8090 --strictPort', port: 8090, reuseExistingServer: false },
});
