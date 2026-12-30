import { create } from 'zustand';
import { MINUTE_MS } from '@/shared/lib/duration';
import { notifyFinished, playChime, prepareAudio, requestNotificationPermission } from './alerts';

export const MIN_DURATION = MINUTE_MS;
export const MAX_DURATION = 480 * MINUTE_MS;

interface FocusState {
    open: boolean;
    durationMs: number;
    /** When the running session ends, or null while stopped. It keeps counting past the end. */
    endsAt: number | null;
    /** Seconds left; negative after the end. */
    remaining: number;
    finished: boolean;
}

const DEFAULT_DURATION = 50 * MINUTE_MS;

export const useFocus = create<FocusState>()(() => ({
    open: false, durationMs: DEFAULT_DURATION, endsAt: null, remaining: DEFAULT_DURATION / 1000, finished: false,
}));

export const openFocus = (): void => useFocus.setState({ open: true });
export const closeFocus = (): void => useFocus.setState({ open: false });

export function setDuration(durationMs: number): void {
    useFocus.setState({ durationMs, remaining: durationMs / 1000 });
}

let interval: ReturnType<typeof setInterval> | undefined;

/** Reads the clock instead of counting ticks, which browsers slow down in background tabs. */
function tick(): void {
    const { endsAt, finished } = useFocus.getState();
    if (endsAt === null) return;
    const remaining = Math.ceil((endsAt - Date.now()) / 1000);
    useFocus.setState({ remaining });
    if (remaining > 0 || finished) return;
    useFocus.setState({ finished: true, open: true });
    playChime();
    notifyFinished(openFocus);
}

function begin(): void {
    const { durationMs } = useFocus.getState();
    useFocus.setState({ endsAt: Date.now() + durationMs, remaining: durationMs / 1000, finished: false });
}

export function startFocus(): void {
    if (useFocus.getState().endsAt !== null) return;
    prepareAudio();
    requestNotificationPermission();
    begin();
    interval = setInterval(tick, 1000);
}

export function restartFocus(): void {
    if (useFocus.getState().endsAt !== null) begin();
}

export function stopFocus(): void {
    clearInterval(interval);
    useFocus.setState(({ durationMs }) => ({ open: false, endsAt: null, remaining: durationMs / 1000, finished: false }));
}

export function formatRemaining(seconds: number): string {
    const total = Math.abs(seconds);
    return `${seconds < 0 ? '-' : ''}${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
