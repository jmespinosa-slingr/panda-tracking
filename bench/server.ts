import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { respond } from './data.ts';

const TYPES: Record<string, string> = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.txt': 'text/plain', '.woff2': 'font/woff2', '.woff': 'font/woff',
};
const CDN_CACHE = 'node_modules/.cache/panda-bench-cdn';
/** Time Solutions takes to answer, on top of the simulated network. */
const API_DELAY_MS = 80;

/** Points the app's external addresses to this server, so every version runs under the same conditions. */
function localize(text: string, origin: string): string {
    return text
        .replace(/https:\/\/\$\{[^}]+\}\.slingrs\.io/g, origin)
        .replaceAll('https://api.argentinadatos.com', `${origin}/holidays`)
        .replace(/https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|code\.jquery\.com)\//g, '/cdn/$1/');
}

/** Libraries that a version loads from a CDN, downloaded once. */
async function cdnFile(path: string): Promise<Buffer> {
    const file = join(CDN_CACHE, normalize(path));
    if (!existsSync(file)) {
        const response = await fetch(`https://${path}`);
        if (!response.ok) throw new Error(`Could not download ${path}: ${response.status}`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    }
    return readFileSync(file);
}

async function readBody(request: IncomingMessage): Promise<object | null> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    return chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) as object : null;
}

interface File { content: Buffer; gzipped: boolean; type: string; etag: string }

/** Serves a built version the way Netlify does (gzip, revalidation) along with a fake API. */
export function serve(root: string, port: number): Promise<Server> {
    const origin = `http://localhost:${port}`;
    const files = new Map<string, File>();

    const load = async (path: string): Promise<File> => {
        const cached = files.get(path);
        if (cached) return cached;
        const local = join(root, normalize(path));
        const target = existsSync(local) && statSync(local).isFile() ? local : join(root, 'index.html');
        const raw = path.startsWith('/cdn/') ? await cdnFile(path.slice(5)) : readFileSync(target);
        const type = TYPES[extname(path.startsWith('/cdn/') ? path : target)] ?? 'application/octet-stream';
        const gzipped = type.startsWith('text/');
        const content = gzipped ? gzipSync(localize(raw.toString(), origin)) : raw;
        const file = { content, gzipped, type, etag: `"${createHash('sha1').update(content).digest('hex')}"` };
        files.set(path, file);
        return file;
    };

    const server = createServer((request, response) => {
        const url = new URL(request.url ?? '/', origin);
        const handle = async (): Promise<void> => {
            if (url.pathname.startsWith('/holidays/')) {
                response.writeHead(200, { 'Content-Type': 'application/json' }).end('[]');
                return;
            }
            const api = /^\/\w+\/runtime\/api(\/.*)$/.exec(url.pathname)?.[1];
            if (api) {
                const body = await readBody(request);
                await new Promise(resolve => setTimeout(resolve, API_DELAY_MS));
                const result = respond(request.method ?? 'GET', api, url.searchParams, body);
                const headers = { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' };
                response.writeHead(result === undefined ? 404 : 200, headers).end(gzipSync(JSON.stringify(result ?? {})));
                return;
            }
            const file = await load(url.pathname);
            const cache = url.pathname.startsWith('/cdn/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate';
            const headers = { ETag: file.etag, 'Cache-Control': cache };
            if (request.headers['if-none-match'] === file.etag) response.writeHead(304, headers).end();
            else response.writeHead(200, { ...headers, 'Content-Type': file.type, ...(file.gzipped ? { 'Content-Encoding': 'gzip' } : {}) }).end(file.content);
        };
        handle().catch((error: unknown) => {
            console.error(`${url.pathname}:`, error);
            response.writeHead(500).end();
        });
    });
    return new Promise(resolve => server.listen(port, () => resolve(server)));
}
