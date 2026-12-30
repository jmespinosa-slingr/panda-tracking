import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

if (existsSync('.env.e2e')) process.loadEnvFile('.env.e2e');

// Built apart from dist/, so a build that points to dev can't be published by mistake.
const outDir = 'node_modules/.cache/panda-tracking-live';

/** Runs the app against the Solutions dev environment, with the account in .env.e2e. */
export default defineConfig({
    testDir: './e2e/live',
    globalSetup: './e2e/live/cleanup.ts',
    globalTeardown: './e2e/live/cleanup.ts',
    fullyParallel: true,
    workers: 3,
    timeout: 60_000,
    reporter: 'list',
    expect: { timeout: 15_000 },
    use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://localhost:8093',
        channel: 'chrome',
        viewport: { width: 1280, height: 900 },
        locale: 'en-US',
        timezoneId: 'America/Argentina/Buenos_Aires',
        // Traces and videos would record the session token and password.
        trace: 'off',
        video: 'off',
    },
    webServer: {
        command: `npx vite build --outDir ${outDir} --emptyOutDir && npx vite preview --outDir ${outDir} --port 8093 --strictPort`,
        env: { VITE_SOLUTIONS_ENV: 'dev' },
        port: 8093,
        reuseExistingServer: false,
    },
});
