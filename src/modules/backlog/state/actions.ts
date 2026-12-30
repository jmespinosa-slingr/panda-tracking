import { create } from 'zustand';
import { AuthError } from '@/api/client';
import { changeTask, planTask, reloadOpenTasks, unplanTask, type TaskChange } from '@/entities/tasks/api';
import type { Task } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';
import { addToast } from '@/shared/ui/toasts';

interface Step { label: string; undo: () => Promise<void> }

/** What can be undone, oldest first. */
export const useUndo = create<{ steps: readonly Step[] }>()(() => ({ steps: [] }));
export const clearUndo = (): void => useUndo.setState({ steps: [] });

export async function undoLast(): Promise<void> {
    const { steps } = useUndo.getState();
    useUndo.setState({ steps: steps.slice(0, -1) });
    await steps.at(-1)?.undo();
}

/**
 * Saves a change that can be undone. The step is there from the start, so undoing right after a change
 * never undoes the one before it; it waits for the change to be saved.
 */
async function withUndo(label: string, saving: Promise<Task[]>, undo: (task: Task) => Promise<void>, moves: boolean): Promise<Task[]> {
    const step: Step = { label, undo: async () => { await forEachTask(await saving, undo, moves); } };
    useUndo.setState(({ steps }) => ({ steps: [...steps, step] }));
    const saved = await saving;
    if (saved.length === 0) useUndo.setState(({ steps }) => ({ steps: steps.filter(item => item !== step) }));
    return saved;
}

const named = (tasks: readonly Task[]): string => tasks.length === 1 ? `#${tasks[0]?.number}` : `${tasks.length} tasks`;

/** Solutions has no bulk edit that reports each task, so they go one by one, a few at a time. */
const PARALLEL = 4;
let moving = 0;

/** Runs a change on several tasks and returns the ones it worked for. The message says which failed. */
async function forEachTask(tasks: readonly Task[], change: (task: Task) => Promise<void>, moves: boolean): Promise<Task[]> {
    const queue = [...tasks];
    const failed: Task[] = [];
    const done: Task[] = [];
    let expired = false;
    const worker = async () => {
        for (let task = queue.shift(); task && !expired; task = queue.shift()) {
            try {
                await change(task);
                done.push(task);
            } catch (error) {
                console.error(`Could not change task ${task.number}:`, error);
                failed.push(task);
                expired ||= error instanceof AuthError;
            }
        }
    };
    if (moves) moving++;
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (moves) moving--;
    if (expired) return done;
    if (failed.length > 0) {
        addToast(`Could not change ${failed.map(({ number }) => `#${number}`).join(', ')}. ${failed.length === 1 ? 'It stays as it was' : 'They stay as they were'}.`, 'error');
    }
    // Where a moved task lands on the board, and so its sprint, is up to Solutions. Reloading before
    // the last move is saved would show that one in its old place for a moment.
    if (moves && moving === 0) await reloadOpenTasks();
    return done;
}

/** The change that leaves a task's field as it was. */
function inverse(task: Task, change: TaskChange): TaskChange {
    if ('add' in change) {
        const had = task[change.field] ?? [];
        return {
            field: change.field,
            add: had.filter(({ id }) => change.remove.includes(id)),
            remove: change.add.map(({ id }) => id).filter(id => !had.some(item => item.id === id)),
        };
    }
    if (change.field === 'complexity') return { field: 'complexity', value: task.complexity ?? null };
    if (change.field === 'priority') return { field: 'priority', value: task.priority ?? null };
    return { field: 'package', value: task.package ?? null };
}

export async function changeTasks(tasks: readonly Task[], change: TaskChange): Promise<void> {
    if (tasks.length === 0) return;
    await withUndo(`${change.field} of ${named(tasks)}`, forEachTask(tasks, task => changeTask(task, change), false), task => changeTask(task, inverse(task, change)), false);
}

const setAssignees = (task: Task, assignees: readonly Ref[]): Promise<void> => changeTask(task, {
    field: 'assignees', add: [...assignees], remove: (task.assignees ?? []).map(({ id }) => id).filter(id => !assignees.some(item => item.id === id)),
});

/**
 * Gives tasks to someone, or to nobody. The ones in New join the sprint at the same time.
 * A task that is already in it only changes hands: `from` stops having it, and other assignees keep it.
 */
export async function giveTasks(tasks: readonly Task[], person: Ref | null, from?: string): Promise<void> {
    const next = (task: Task): Ref[] => {
        if (!person) return [];
        if (task.status === 'new') return [person];
        const others = (task.assignees ?? []).filter(({ id }) => id !== person.id && id !== from);
        return [...others, person];
    };
    const same = (task: Task) => {
        const ids = next(task).map(({ id }) => id).sort().join();
        return task.status !== 'new' && ids === (task.assignees ?? []).map(({ id }) => id).sort().join();
    };
    const given = tasks.filter(task => !same(task));
    if (given.length === 0) return;
    const joins = given.some(({ status }) => status === 'new');
    const saving = forEachTask(given, task => task.status === 'new' ? planTask(task, next(task)) : setAssignees(task, next(task)), joins);
    await withUndo(`${named(given)} to ${person?.label ?? 'nobody'}`, saving, async task => {
        if (task.status === 'new') await unplanTask(task);
        await setAssignees({ ...task, assignees: next(task) }, task.assignees ?? []);
    }, joins);
}

/** Takes tasks out of the sprint. Only the ones nobody has started. */
export async function returnTasks(tasks: readonly Task[]): Promise<void> {
    const started = tasks.filter(({ status }) => status !== 'toDo' && status !== 'new');
    if (started.length > 0) addToast(`${named(started)} already started, so ${started.length === 1 ? 'it stays' : 'they stay'} in the sprint.`, 'warning');
    const returned = tasks.filter(({ status }) => status === 'toDo');
    if (returned.length === 0) return;
    await withUndo(`${named(returned)} to the backlog`, forEachTask(returned, unplanTask, true), task => planTask(task, task.assignees ?? []), true);
}
