export class AuthError extends Error {
    override name = 'AuthError';
}

export type QueryParams = Record<string, string | number>;
export interface ListResponse<T> { items: T[]; offset?: string | number }

/** The most records Solutions returns at once. */
const PAGE_SIZE = 1000;

/** Client for the Solutions REST API. */
export class SolutionsClient {
    token: string | null = null;
    /** Called when Solutions rejects a request because the current session is no longer valid. */
    onSessionExpired: (() => void) | null = null;
    private readonly url: string;

    constructor(app: string, environment: string) {
        this.url = `https://${app}.slingrs.io/${environment}/runtime/api`;
    }

    async login(email: string, password: string): Promise<string> {
        const response = await fetch(`${this.url}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });
        if (!response.ok) throw new Error(`[${response.status}] ${response.statusText}`);
        const { token } = await response.json() as { token: string };
        this.token = token;
        return token;
    }

    get<T>(path: string, params: QueryParams = {}): Promise<T> { return this.request<T>('GET', path, params); }
    post<T>(path: string, body?: object): Promise<T> { return this.request<T>('POST', path, {}, body); }
    put<T>(path: string, body?: object): Promise<T> { return this.request<T>('PUT', path, {}, body); }
    delete<T>(path: string): Promise<T> { return this.request<T>('DELETE', path); }

    /** Every record that matches, however many pages it takes. */
    async list<T>(entity: string, params: QueryParams = {}): Promise<T[]> {
        const all: T[] = [];
        let offset: string | number = '';
        for (;;) {
            const page: Partial<ListResponse<T>> = await this.get(`/data/${entity}`, { _size: PAGE_SIZE, ...params, ...(offset ? { _offset: offset } : {}) });
            const items = page.items ?? [];
            all.push(...items);
            // The last page also has an offset, so a page that isn't full is what ends the list.
            if (items.length < PAGE_SIZE || !page.offset || page.offset === offset) return all;
            offset = page.offset;
        }
    }

    private async request<T>(method: string, path: string, params: QueryParams = {}, body?: object): Promise<T> {
        const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
        const { token } = this;
        const response = await fetch(`${this.url}${path}?${query}`, {
            method,
            headers: { 'Content-Type': 'application/json', Token: token ?? '' },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
        if (!response.ok) {
            const message = `[${response.status}] ${response.statusText}`;
            if (response.status !== 401) throw new Error(message);
            // A late answer to an earlier session says nothing about the current one.
            if (token === this.token) this.onSessionExpired?.();
            throw new AuthError(message);
        }
        return await response.json() as T;
    }
}

/** `prod` unless the app is built or started with VITE_SOLUTIONS_ENV, e.g. `dev`. */
export const solutions = new SolutionsClient('solutions', import.meta.env.VITE_SOLUTIONS_ENV || 'prod');
