/**
 * Compares how fast two versions of the app are: `npm run bench -- [base] [candidate] [--rounds=5]`.
 * Defaults to origin/main and origin/develop. Everything runs locally with made-up data.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { CONDITIONS, measure, type Sample } from './measure.ts';
import { serve } from './server.ts';

const args = process.argv.slice(2);
const [base = 'origin/main', candidate = 'origin/develop'] = args.filter(arg => !arg.startsWith('--'));
const rounds = Number(args.find(arg => arg.startsWith('--rounds='))?.split('=')[1] ?? 5);
if (!Number.isInteger(rounds) || rounds < 1) throw new Error('--rounds must be a positive number.');
const work = mkdtempSync(join(tmpdir(), 'panda-bench-'));

/** Checks out a version in a temporary folder and returns the files to serve. */
function prepare(ref: string, name: string): string {
    const directory = join(work, name);
    mkdirSync(directory);
    execFileSync('tar', ['-x', '-C', directory], { input: execFileSync('git', ['archive', ref], { maxBuffer: 1 << 28 }) });
    // Versions before the React port have no build step.
    if (!existsSync(join(directory, 'vite.config.ts'))) return join(directory, 'src');

    const lockfile = (path: string) => readFileSync(join(path, 'package-lock.json'), 'utf8');
    if (lockfile(directory) === lockfile('.')) symlinkSync(resolve('node_modules'), join(directory, 'node_modules'));
    else execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: directory, stdio: 'ignore' });
    execFileSync('npx', ['vite', 'build'], { cwd: directory, stdio: 'ignore' });
    return join(directory, 'dist');
}

function quantile(values: number[], q: number): number {
    const sorted = values.toSorted((a, b) => a - b);
    const position = (sorted.length - 1) * q;
    const low = sorted[Math.floor(position)] ?? NaN;
    return low + ((sorted[Math.ceil(position)] ?? NaN) - low) * (position % 1);
}

function compare(before: Sample[], after: Sample[]): Record<string, Record<string, string>> {
    const unitless = /\(|requests|nodes/;
    return Object.fromEntries(Object.keys(before[0] ?? {}).map(name => {
        const [a, b] = [before, after].map(samples => samples.map(sample => sample[name] ?? NaN)) as [number[], number[]];
        const [x, y] = [quantile(a, 0.5), quantile(b, 0.5)];
        const isTime = !unitless.test(name) || /saves|loads/.test(name);
        const show = (value: number) => `${value < 10 && !isTime ? value.toFixed(1) : Math.round(value)}${isTime ? ' ms' : ''}`;
        // Only call it a difference when the middle halves of the runs don't overlap.
        const clear = quantile(a, 0.75) < quantile(b, 0.25) || quantile(b, 0.75) < quantile(a, 0.25);
        const change = x === y ? '=' : `${y > x ? '+' : ''}${x ? Math.round((y / x - 1) * 100) : '∞'}%`;
        const spread = (values: number[]) => `${show(quantile(values, 0.25))} – ${show(quantile(values, 0.75))}`;
        return [name, { [base]: show(x), [candidate]: show(y), Change: change, Verdict: Math.abs(y - x) <= x * 0.05 ? 'about the same' : !clear ? 'too close to call' : y < x ? 'better' : 'WORSE', [`${base} range`]: spread(a), [`${candidate} range`]: spread(b) }];
    }));
}

try {
    console.log(`Preparing ${base} and ${candidate}…`);
    const versions = [
        { url: 'http://localhost:8094/', root: prepare(base, 'base'), samples: [] as Sample[] },
        { url: 'http://localhost:8095/', root: prepare(candidate, 'candidate'), samples: [] as Sample[] },
    ] as const;
    const servers = await Promise.all(versions.map(({ root, url }) => serve(root, Number(new URL(url).port))));
    // Nothing outside this computer can be reached, so the real API is never involved.
    const browser = await chromium.launch({ channel: 'chrome', args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost'] });
    try {
        for (const { url } of versions) await measure(browser, url); // Warms up the servers; not counted.
        for (let round = 0; round < rounds; round++) {
            // One at a time and taking turns to go first, so other activity on the computer affects both.
            for (const version of round % 2 ? versions.toReversed() : versions) version.samples.push(await measure(browser, version.url));
            process.stdout.write(`\rRound ${round + 1} of ${rounds}`);
        }
    } finally {
        await browser.close();
        servers.forEach(server => server.close());
    }
    console.log(`\n\nMedian of ${rounds} rounds. ${CONDITIONS}. Lower is better.`);
    console.table(compare(versions[0].samples, versions[1].samples));
} finally {
    rmSync(work, { recursive: true, force: true });
}
