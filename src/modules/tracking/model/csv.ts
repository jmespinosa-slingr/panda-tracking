import { SCOPE_NAMES, scopeOf, targetLabel } from '@/entities/timeEntries/model';
import { formatDuration } from '@/shared/lib/duration';
import type { VisibleWeek } from './filters';

const quote = (text: string): string => `"${text.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;

/** CSV with the entries on screen, or null when there are none. */
export function buildCsv(weeks: readonly VisibleWeek[]): string | null {
    const rows = weeks.flatMap(({ days }) => days).flatMap(({ day, entries }) => entries.map(entry => [
        day.dateStr,
        quote(entry.project.label),
        quote(SCOPE_NAMES[scopeOf(entry)]),
        quote(targetLabel(entry)),
        quote(formatDuration(entry.timeSpent)),
        quote(entry.notes ?? ''),
    ].join(',')));
    return rows.length ? ['Date,Project,Scope,Task/Ticket,Duration,Notes', ...rows].join('\r\n') : null;
}
