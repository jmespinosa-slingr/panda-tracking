import { AuthError } from '@/api/client';
import { changeTask, moveTask, reloadTasks, type TaskChange } from '@/entities/tasks/api';
import type { Task } from '@/entities/tasks/model';
import { addToast } from '@/shared/ui/toasts';

/** Solutions has no bulk edit that reports each task, so they go one by one, a few at a time. */
const PARALLEL = 4;

/** Runs a change on several tasks. Each one can fail on its own, and the message says which did. */
async function forEachTask(tasks: readonly Task[], change: (task: Task) => Promise<void>): Promise<boolean> {
    const queue = [...tasks];
    const failed: Task[] = [];
    let expired = false;
    const worker = async () => {
        for (let task = queue.shift(); task && !expired; task = queue.shift()) {
            try {
                await change(task);
            } catch (error) {
                console.error(`Could not change task ${task.number}:`, error);
                failed.push(task);
                expired ||= error instanceof AuthError;
            }
        }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    if (expired) return false;
    if (failed.length > 0) {
        addToast(`Could not change ${failed.map(({ number }) => `#${number}`).join(', ')}. ${failed.length === 1 ? 'It keeps its' : 'They keep their'} previous value.`, 'error');
    }
    return failed.length === 0;
}

export async function changeTasks(tasks: readonly Task[], change: TaskChange): Promise<void> {
    const saved = await forEachTask(tasks, task => changeTask(task, change));
    if (saved && tasks.length > 1) addToast(`${tasks.length} tasks updated.`, 'success');
}

export async function moveTasks(tasks: readonly Task[], status: 'new' | 'toDo'): Promise<void> {
    const moved = await forEachTask(tasks, task => moveTask(task, status));
    if (moved) addToast(`${tasks.length === 1 ? `Task #${tasks[0]?.number}` : `${tasks.length} tasks`} moved to ${status === 'toDo' ? 'To Do' : 'New'}.`, 'success');
    // Their position on the board, and so their sprint, is up to Solutions.
    await reloadTasks();
}
