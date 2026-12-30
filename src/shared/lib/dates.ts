/** Local calendar date as `YYYY-MM-DD`, the format the Solutions API uses. */
export function toDateString(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

/** Parses `YYYY-MM-DD` as a local date; returns null when it is not a real date. */
export function parseLocalDate(value: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return toDateString(date) === value ? date : null;
}

export function monthKey(year: number, month: number): string {
    return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(year: number, month: number): string {
    return new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

/** e.g. `Wed, Jun 17, 2026` */
export function formatShortDate(value: string): string {
    return (parseLocalDate(value) ?? new Date(value)).toLocaleDateString(undefined, {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
    });
}

export function isWeekend(date: Date): boolean {
    return date.getDay() === 0 || date.getDay() === 6;
}

/** e.g. `Wed, June 17, 2026` */
export function formatDayTitle(value: string): string {
    return (parseLocalDate(value) ?? new Date(value)).toLocaleDateString(undefined, {
        weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
    });
}
