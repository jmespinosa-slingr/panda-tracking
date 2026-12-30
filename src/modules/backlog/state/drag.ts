import { create } from 'zustand';
import type { Task } from '@/entities/tasks/model';

export const BACKLOG = 'backlog';
export const NOBODY = 'nobody';

interface Drag {
    tasks: readonly Task[];
    /** The person whose list they come from. */
    from: string | undefined;
    /** Where they would land now: a person's id, `NOBODY` or `BACKLOG`. */
    over: string | null;
}

export const useDrag = create<Drag>()(() => ({ tasks: [], from: undefined, over: null }));
export const endDrag = (): void => useDrag.setState({ tasks: [], from: undefined, over: null });
export function dragOver(over: string | null): void {
    if (useDrag.getState().over !== over) useDrag.setState({ over });
}
