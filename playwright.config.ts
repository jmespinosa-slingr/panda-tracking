import { defineConfig, devices } from '@playwright/test';

const only = process.argv.join(' ');
const legacy = only.includes('legacy');

/**
 * The same specs run against two builds: `legacy` (the original Knockout app, from git history)
 * and `react`. Screenshots are recorded from `legacy` and compared by `react`.
 */
export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    workers: 6,
    timeout: 20_000,
    reporter: 'list',
    snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
    expect: { timeout: 5_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
    use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
        viewport: { width: 1280, height: 900 },
        locale: 'en-US',
        timezoneId: 'America/Argentina/Buenos_Aires',
        trace: 'off',
    },
    projects: [
        { name: 'react', use: { baseURL: 'http://localhost:8090' } },
        { name: 'legacy', use: { baseURL: 'http://localhost:8091' } },
    ],
    webServer: legacy
        ? { command: './e2e/serve-legacy.sh', port: 8091, reuseExistingServer: true }
        : { command: 'npx vite build && npx vite preview --port 8090 --strictPort', port: 8090, reuseExistingServer: false },
});
