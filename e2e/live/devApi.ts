import type { TimeEntry } from '../../src/entities/timeEntries/model';

/** Fixed to dev on purpose: these tests write data. */
export const DEV_API = 'https://solutions.slingrs.io/dev/runtime/api';
/** Starts the notes of every entry the tests create, so they can be found and removed. */
export const TAG = '[e2e]';

export interface Account { email: string; password: string }

export function account(): Account {
    const { SOLUTIONS_E2E_EMAIL: email, SOLUTIONS_E2E_PASSWORD: password } = process.env;
    if (!email || !password) throw new Error('Set SOLUTIONS_E2E_EMAIL and SOLUTIONS_E2E_PASSWORD in .env.e2e (see the README).');
    return { email, password };
}

/** Talks to dev directly, to check what the app really saved. */
export class DevApi {
    private constructor(readonly token: string, private readonly userId: string) {}

    static async signIn(): Promise<DevApi> {
        const { token } = await request<{ token: string }>('POST', '/auth/login', null, account());
        const { id } = await request<{ id: string }>('GET', '/users/current', token);
        return new DevApi(token, id);
    }

    /** Entries created by the tests whose notes contain a text. */
    async entries(text = TAG): Promise<TimeEntry[]> {
        const query = new URLSearchParams({ person: this.userId, _size: '1000' });
        const { items } = await request<{ items?: TimeEntry[] }>('GET', `/data/timeTracking?${query}`, this.token);
        return (items ?? []).filter(({ notes }) => notes?.startsWith(TAG) && notes.includes(text));
    }

    async removeAll(): Promise<void> {
        for (const { id } of await this.entries()) await request('DELETE', `/data/timeTracking/${id}`, this.token);
    }
}

async function request<T>(method: string, path: string, token: string | null, body?: object): Promise<T> {
    const response = await fetch(DEV_API + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Token: token } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`${method} ${path.split('?')[0]} failed: ${response.status}`);
    return await response.json() as T;
}
