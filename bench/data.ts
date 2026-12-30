/** The same busy workspace for every version: six entries per weekday, 20 projects and 200 tasks. */
const HOUR = 3_600_000;
const pad = (value: number): string => String(value).padStart(2, '0');

export const user = { id: 'u1', firstName: 'Panda', label: 'Panda Tester', email: 'panda@example.com' };
const person = { id: user.id, label: user.label };
export const projects = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, label: `Project number ${i}` }));
export const tasks = Array.from({ length: 200 }, (_, i) => ({
    id: `t${i}`, number: i, label: `${i} - Task with a realistic title`, title: 'Task with a realistic title', status: 'released',
    project: projects[i % 20], assignees: [person], reviewers: [],
}));

const now = new Date();
const thisMonth = now.getMonth();
/** The months the benchmark visits: the current one and a neighbor in the same year. */
export const months = { current: thisMonth, other: thisMonth > 0 ? thisMonth - 1 : 1 };
export const ENTRIES_PER_DAY = 6;
export const SEARCH = 'needle';

export function monthEntries(month: number) {
    const year = now.getFullYear();
    return Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => new Date(year, month, i + 1))
        .filter(date => date.getDay() % 6 !== 0)
        .flatMap((date, day) => Array.from({ length: ENTRIES_PER_DAY }, (_, i) => {
            const task = i % 2 ? tasks[(day * 7 + i) % 200] : null;
            return {
                id: `m${month}-${day}-${i}`,
                date: `${year}-${pad(month + 1)}-${pad(date.getDate())}`,
                timeSpent: HOUR,
                notes: `Worked on item ${i} #dev ${i === 0 ? SEARCH : ''}`,
                project: task?.project ?? projects[(day + i) % 20],
                task: task && { id: task.id, label: task.label },
                ticket: null,
                person,
                createdAt: day * 10 + i,
            };
        }));
}

/** Answers an API request; returns undefined for unknown ones. */
export function respond(method: string, path: string, query: URLSearchParams, body: object | null): unknown {
    if (path === '/users/current') return user;
    if (path === '/data/projects') return { items: projects };
    if (path === '/data/dev.tasks') return { items: tasks.filter(task => query.get('status') === null && task.project?.id === query.get('project')) };
    if (path === '/data/support.tickets') return { items: [] };
    if (path === '/data/timeTracking' && method === 'GET') {
        const date = query.get('date') ?? '';
        const start = /^between\((\d+),/.exec(date)?.[1];
        if (start) return { items: monthEntries(new Date(Number(start)).getMonth()) };
        return { items: monthEntries(months.current).filter(entry => entry.date === date) };
    }
    if (path.startsWith('/data/timeTracking/') && method === 'PUT') {
        const id = path.split('/').at(-1);
        const entry = [months.current, months.other].flatMap(monthEntries).find(item => item.id === id);
        return { ...entry, ...body, id };
    }
    return undefined;
}
