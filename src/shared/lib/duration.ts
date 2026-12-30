export const MINUTE_MS = 60_000;
export const HALF_HOUR_MS = 30 * MINUTE_MS;
export const HOUR_MS = 60 * MINUTE_MS;

/** Parses `1h 30m`, `1.5h`, `45m` or a plain number of hours. Returns 0 when it can't. */
export function parseDuration(value: string): number {
    const text = value.trim().toLowerCase();
    const hours = /(\d*\.?\d+)\s*h/.exec(text);
    const minutes = /(\d+)\s*m/.exec(text);
    if (!hours && !minutes) {
        const plain = text === '' ? NaN : Number(text);
        return Number.isFinite(plain) ? plain * HOUR_MS : 0;
    }
    return Number(hours?.[1] ?? 0) * HOUR_MS + Number(minutes?.[1] ?? 0) * MINUTE_MS;
}

/** e.g. `2h30m`, `8h`, `0m` */
export function formatDuration(ms: number): string {
    const hours = Math.floor(ms / HOUR_MS);
    const minutes = Math.floor((ms / MINUTE_MS) % 60);
    return `${hours > 0 ? `${hours}h` : ''}${minutes > 0 ? `${minutes}m` : ''}` || '0m';
}

/** e.g. `2.5h`, `8h` */
export function formatHours(ms: number): string {
    const hours = ms / HOUR_MS;
    return `${hours % 1 === 0 ? hours : hours.toFixed(1)}h`;
}

/** e.g. `01:05:09` */
export function formatElapsed(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
        .map(part => String(part).padStart(2, '0'))
        .join(':');
}
