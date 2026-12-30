import type { Page, Route } from '@playwright/test';

export interface Ref { id: string; label: string }
export interface EntryRecord {
    id: string;
    date: string;
    timeSpent: number;
    notes: string;
    project: Ref;
    task?: Ref | null;
    ticket?: Ref | null;
    person: Ref;
    createdAt: number;
}
export interface WriteCall { method: string; path: string; body: Record<string, unknown> | null }

const HOUR = 3_600_000;
export const USER = { id: 'u1', firstName: 'Panda', label: 'Panda Tester', email: 'panda@example.com' };
const person = { id: USER.id, label: USER.label };

export const PROJECTS: Ref[] = [
    { id: 'p1', label: 'Acme Portal' },
    { id: 'p2', label: 'Bamboo Warehouse Management' },
    { id: 'p3', label: 'Internal' },
];
const [acme, bamboo, internal] = PROJECTS as [Ref, Ref, Ref];

export interface TaskRecord {
    id: string; number: number; label: string; title: string; status: string; type: string; project: Ref; assignees: Ref[]; reviewers: Ref[];
    [field: string]: unknown;
}
export const TASKS: TaskRecord[] = [
    { id: 't1', number: 101, label: '101 - Build login', title: 'Build login', status: 'inProgress', type: 'feature', project: acme, assignees: [person], reviewers: [] as Ref[] },
    { id: 't2', number: 102, label: '102 - Fix report', title: 'Fix report', status: 'inReview', type: 'bug', project: bamboo, assignees: [{ id: 'u2', label: 'Other' }], reviewers: [person] },
    { id: 't3', number: 103, label: '103 - Old work', title: 'Old work', status: 'released', type: 'feature', project: acme, assignees: [{ id: 'u2', label: 'Other' }], reviewers: [] as Ref[] },
    { id: 't4', number: 104, label: '104 - Plan sprint', title: 'Plan sprint', status: 'toDo', type: 'other', project: acme, assignees: [person], reviewers: [] as Ref[] },
];
export const TICKETS = [
    { id: 's1', number: 7, label: '7 - Cannot print', title: 'Cannot print', status: 'inProgress', project: acme, assignee: person },
];

function seedEntries(): EntryRecord[] {
    let sequence = 0;
    const entry = (date: string, hours: number, notes: string, project: Ref, link: Partial<EntryRecord> = {}): EntryRecord => ({
        id: `e${++sequence}`, date, timeSpent: hours * HOUR, notes, project, task: null, ticket: null, person, createdAt: sequence, ...link,
    });
    const t1 = { id: 't1', label: '101 - Build login' };
    const t3 = { id: 't3', label: '103 - Old work' };
    const s1 = { id: 's1', label: '7 - Cannot print' };
    return [
        entry('2026-06-01', 8, 'Kickoff #meeting', acme),
        entry('2026-06-02', 5, 'Login form #api', acme, { task: t1 }),
        entry('2026-06-02', 3, 'Printer <b>bug</b>', acme, { ticket: s1 }),
        entry('2026-06-03', 6, 'Warehouse setup', bamboo),
        entry('2026-06-04', 9, 'Long day', bamboo),
        entry('2026-06-05', 8, 'Old things', acme, { task: t3 }),
        entry('2026-06-08', 8, 'Internal chores', internal),
        entry('2026-06-09', 8, 'More login', acme, { task: t1 }),
        entry('2026-06-16', 4, 'Half day', acme),
        entry('2026-06-16', 0, 'Call the client', internal),
        entry('2026-06-17', 2, 'Morning sync #meeting', acme),
        entry('2026-06-17', 0, 'Write the docs', bamboo),
        entry('2026-05-20', 8, 'May work', acme, { task: t1 }),
    ];
}

export class FakeApi {
    entries = seedEntries();
    tasks = TASKS;
    labels: Ref[] = [];
    packages: Ref[] = [];
    members: { user: Ref; role: string }[] = [];
    /** Tasks that can't be saved. */
    lockedTasks: string[] = [];
    writes: WriteCall[] = [];
    reads: string[] = [];
    expired = false;
    holidaysFail = false;
    failWriteNumber: number | null = null;
    private nextId = 100;

    async install(page: Page): Promise<void> {
        await page.route('https://solutions.slingrs.io/**', route => this.solutions(route));
        await page.route('https://api.argentinadatos.com/**', route => this.holidaysFail
            ? route.fulfill({ status: 500, body: 'no' })
            : route.fulfill({ json: [
                { fecha: '2026-05-25', nombre: 'Revolución de Mayo' },
                { fecha: '2026-06-15', nombre: 'Güemes' },
                { fecha: '2026-06-20', nombre: 'Día de la Bandera' },
                { fecha: '2026-07-09', nombre: 'Independencia' },
            ] }));
    }

    day(date: string): EntryRecord[] { return this.entries.filter(entry => entry.date === date); }

    private async solutions(route: Route): Promise<void> {
        const request = route.request();
        const url = new URL(request.url());
        const path = url.pathname.replace('/prod/runtime/api', '');
        const query = url.searchParams;
        const method = request.method();
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const json = (body: unknown, status = 200) => route.fulfill({ status, json: body, headers });
        if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });

        const body = request.postDataJSON() as Record<string, unknown> | null;
        if (path === '/auth/login') {
            return body?.password === 'secret' ? json({ token: 'tok', user: USER }) : json({}, 401);
        }
        if (this.expired) return json({}, 401);
        if (method === 'GET') this.reads.push(`${path}?${query}`);
        else this.writes.push({ method, path, body });
        if (method !== 'GET' && this.failWriteNumber === this.writes.length) return json({}, 500);

        if (path === '/auth/logout') return json({});
        if (path === '/users/current') return json(USER);
        if (path === '/data/projects') return json({ items: PROJECTS });
        if (/^\/data\/projects\/\w+$/.test(path)) return json({ members: this.members });
        if (path === '/data/dev.labels') return json({ items: this.labels });
        if (path === '/data/dev.packages') return json({ items: this.packages });
        const [, changedId, action] = /^\/data\/dev\.tasks\/(\w+)(?:\/(\w+))?$/.exec(path) ?? [];
        if (changedId && method === 'PUT') {
            if (this.lockedTasks.includes(changedId)) return json({}, 403);
            const refs = (list: Ref[], ids: unknown) => (ids as string[]).map(id => this.ref(list, id)!);
            const changes: Partial<TaskRecord> = action
                ? action === 'readyForDevelopment'
                    // Like Solutions: a list of assignees replaces the one it has.
                    ? { status: 'toDo', ...(body?.assignees ? { assignees: refs(this.members.map(({ user }) => user), body.assignees) } : {}) }
                    : { status: 'new' }
                : Object.fromEntries(Object.entries(body ?? {}).map(([key, value]) => [key,
                    key === 'labels' ? refs(this.labels, value)
                        : key === 'assignees' ? refs(this.members.map(({ user }) => user), value)
                            : key === 'package' ? this.ref(this.packages, value) : value]));
            this.tasks = this.tasks.map(task => task.id === changedId ? { ...task, ...changes } : task);
            return json(this.tasks.find(({ id }) => id === changedId));
        }
        const taskId = /^\/data\/dev\.tasks\/(\w+)$/.exec(path)?.[1];
        if (taskId && method === 'GET') {
            const task = this.tasks.find(({ id }) => id === taskId);
            return task ? json(task) : json({}, 404);
        }
        if (path === '/data/dev.tasks') {
            const found = this.tasks.filter(task => (!query.get('project') || task.project.id === query.get('project'))
                && (!query.get('status') || query.get('status')!.split(',').includes(task.status))
                && (!query.get('assignees') || task.assignees.some(item => item.id === query.get('assignees')))
                && (!query.get('reviewers') || task.reviewers.some(item => item.id === query.get('reviewers'))));
            // Like Solutions: never more than a page, and an offset even on the last one.
            const start = Number(query.get('_offset') ?? 0);
            const items = found.slice(start, start + Number(query.get('_size') ?? 20));
            return json({ total: found.length, offset: String(start + items.length), items });
        }
        if (path === '/data/support.tickets') {
            return json({ items: TICKETS.filter(ticket => (!query.get('project') || ticket.project.id === query.get('project'))
                && (!query.get('status') || ticket.status === query.get('status'))) });
        }
        if (path === '/data/timeTracking' && method === 'GET') {
            const date = query.get('date');
            const range = date?.match(/^between\((\d+),(\d+)\)$/);
            const items = this.entries.filter(entry => {
                if (query.get('task') && entry.task?.id !== query.get('task')) return false;
                if (query.get('ticket') && entry.ticket?.id !== query.get('ticket')) return false;
                if (range) {
                    const time = new Date(`${entry.date}T00:00:00-03:00`).getTime();
                    return time >= Number(range[1]) && time <= Number(range[2]);
                }
                return !date || entry.date === date;
            });
            const direction = query.get('_sortType') === 'desc' ? -1 : 1;
            return json({ items: items.sort((a, b) => direction * (a.date.localeCompare(b.date) || a.createdAt - b.createdAt)) });
        }
        if (path === '/data/timeTracking/logTime' && body) {
            const id = `n${++this.nextId}`;
            const created: EntryRecord = { id, date: String(body.date), timeSpent: Number(body.timeSpent), notes: String(body.notes), project: this.ref(PROJECTS, body.project)!, task: this.ref(TASKS, body.task), ticket: this.ref(TICKETS, body.ticket), person, createdAt: this.nextId };
            this.entries.push(created);
            return json(created);
        }
        const entry = this.entries.find(item => path === `/data/timeTracking/${item.id}`);
        if (entry && method === 'GET') return json(entry);
        if (entry && method === 'DELETE') {
            this.entries = this.entries.filter(item => item !== entry);
            return json({});
        }
        if (entry && method === 'PUT' && body) {
            if ('task' in body) entry.task = this.ref(TASKS, body.task);
            if ('ticket' in body) entry.ticket = this.ref(TICKETS, body.ticket);
            if ('timeSpent' in body) entry.timeSpent = Number(body.timeSpent);
            if ('notes' in body) entry.notes = String(body.notes);
            if ('date' in body) entry.date = String(body.date);
            return json(entry);
        }
        return json({ path }, 404);
    }

    private ref(list: Ref[], value: unknown): Ref | null {
        const id = value && typeof value === 'object' && 'id' in value ? String(value.id) : value;
        const found = list.find(item => item.id === id);
        return found ? { id: found.id, label: found.label } : null;
    }
}
