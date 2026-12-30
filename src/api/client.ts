export class AuthError extends Error {
    override name = 'AuthError';
}

export type QueryParams = Record<string, string | number>;
export interface ListResponse<T> { items: T[] }

/** Client for the Solutions REST API. */
export class SolutionsClient {
    token: string | null = null;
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

    async list<T>(entity: string, params: QueryParams = {}): Promise<T[]> {
        const { items } = await this.get<Partial<ListResponse<T>>>(`/data/${entity}`, { _size: 1000, ...params });
        return items ?? [];
    }

    private async request<T>(method: string, path: string, params: QueryParams = {}, body?: object): Promise<T> {
        const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
        const response = await fetch(`${this.url}${path}?${query}`, {
            method,
            headers: { 'Content-Type': 'application/json', Token: this.token ?? '' },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
        if (!response.ok) {
            const message = `[${response.status}] ${response.statusText}`;
            throw response.status === 401 ? new AuthError(message) : new Error(message);
        }
        return await response.json() as T;
    }
}

/** `prod` unless the app is built or started with VITE_SOLUTIONS_ENV, e.g. `dev`. */
export const solutions = new SolutionsClient('solutions', import.meta.env.VITE_SOLUTIONS_ENV || 'prod');
