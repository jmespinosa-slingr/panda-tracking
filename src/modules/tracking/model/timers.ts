import { HALF_HOUR_MS } from '@/shared/lib/duration';

export interface Timer {
    entryId: string;
    notes: string;
    /** When it was last started, or null while paused. */
    startedAt: number | null;
    /** Time accumulated before the last start. */
    elapsedMs: number;
}

/** Reads saved timers, including the single-timer format of earlier versions. */
export function parseTimers(value: unknown): Timer[] {
    const saved: unknown[] = Array.isArray(value) ? value : value ? [{ elapsedMs: 0, ...value }] : [];
    return saved.flatMap(item => {
        const { entryId, notes, startedAt, elapsedMs } = item as Partial<Record<keyof Timer, unknown>>;
        const validStart = startedAt === null || Number.isFinite(startedAt);
        if (!entryId || !validStart || typeof elapsedMs !== 'number' || !(elapsedMs >= 0)) return [];
        return [{ entryId: String(entryId), notes: typeof notes === 'string' ? notes : '', startedAt: startedAt as number | null, elapsedMs }];
    });
}

export const elapsed = (timer: Timer, now: number): number =>
    timer.elapsedMs + (timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt));

/** Time to log for a timer: the nearest half hour, and at least one. */
export const loggableTime = (elapsedMs: number): number =>
    Math.max(HALF_HOUR_MS, Math.round(elapsedMs / HALF_HOUR_MS) * HALF_HOUR_MS);

export function timerLabel(notes: string): string {
    const text = notes.trim().replace(/\s+/g, ' ');
    if (!text) return '(no notes)';
    return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}
