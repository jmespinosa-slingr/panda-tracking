import { create, type StoreApi, type UseBoundStore } from 'zustand';

/** Prefix used since the first version of the app. Changing it would discard everyone's saved settings. */
export const STORAGE_PREFIX = 'solutions:timetracking:';

/** Reads one preference from its stored text and writes it back. `null` means "not stored". */
export interface Codec<T> {
    read: (raw: string | null) => T;
    write: (value: T) => string | null;
}

function parseJson(raw: string | null): unknown {
    if (raw === null) return undefined;
    try {
        return JSON.parse(raw) as unknown;
    } catch {
        return undefined;
    }
}

export const codecs = {
    boolean: (fallback: boolean): Codec<boolean> => ({
        read: raw => {
            const value = parseJson(raw);
            return typeof value === 'boolean' ? value : fallback;
        },
        write: value => JSON.stringify(value),
    }),
    /** Plain text limited to a set of options. */
    option: <T extends string>(options: readonly T[], fallback: T): Codec<T> => ({
        read: raw => options.find(option => option === raw) ?? fallback,
        write: value => value,
    }),
    /** Plain text, removed from storage when empty. */
    text: (): Codec<string | null> => ({ read: raw => raw || null, write: value => value || null }),
    integer: (fallback: number): Codec<number> => ({
        read: raw => Number.parseInt(raw ?? '', 10) || fallback,
        write: value => String(value),
    }),
    json: <T>(parse: (value: unknown) => T): Codec<T> => ({
        read: raw => parse(parseJson(raw)),
        write: value => JSON.stringify(value),
    }),
};

export const parseStringArray = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

export function readStored(key: string): string | null {
    return localStorage.getItem(STORAGE_PREFIX + key);
}

export function writeStored(key: string, value: string | null): void {
    if (value === null) localStorage.removeItem(STORAGE_PREFIX + key);
    else localStorage.setItem(STORAGE_PREFIX + key, value);
}

type Codecs<T> = { [K in keyof T]: Codec<T[K]> };

/**
 * A store whose fields are each kept under their own localStorage key.
 * A field is only written when it changes, so defaults are never saved on the user's behalf.
 */
export function createPreferences<T extends object>(fields: Codecs<T>): UseBoundStore<StoreApi<T>> {
    const keys = Object.keys(fields) as Array<keyof T & string>;
    const initial = Object.fromEntries(keys.map(key => [key, fields[key].read(readStored(key))])) as T;
    const store = create<T>()(() => initial);
    store.subscribe((state, previous) => {
        for (const key of keys) {
            if (!Object.is(state[key], previous[key])) writeStored(key, fields[key].write(state[key]));
        }
    });
    return store;
}
