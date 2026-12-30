import type { Scope } from '@/entities/timeEntries/model';

/** How each scope looks across cards, charts and forms. */
export const SCOPE_STYLES: Record<Scope, { icon: string; text: string; background: string; color: string }> = {
    global: { icon: 'bi-globe-americas', text: 'text-primary', background: 'bg-primary', color: 'rgb(13, 110, 253)' },
    task: { icon: 'bi-journal-check', text: 'text-success', background: 'bg-success', color: 'rgb(25, 135, 84)' },
    supportTicket: { icon: 'bi-receipt', text: 'text-danger', background: 'bg-danger', color: 'rgb(220, 53, 69)' },
};
