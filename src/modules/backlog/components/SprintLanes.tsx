import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { HOURS_PER_POINT, storyPoints, type Task } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';
import { loadNote, MINIMUM, type Lane, type LoadNote } from '../model/planner';
import { dragOver, NOBODY, useDrag } from '../state/drag';
import { setBacklogPreferences, useBacklogPreferences } from '../state/preferences';
import { TaskRow, type RowActions } from './TaskRow';

const NOTES: Record<LoadNote['tone'], { icon: string; color: string }> = {
    low: { icon: 'bi-arrow-down-short', color: 'text-warning-emphasis' },
    high: { icon: 'bi-arrow-up-short', color: 'text-warning-emphasis' },
    fine: { icon: 'bi-check-lg', color: 'text-success-emphasis' },
};

function LoadBar({ points, next, usual, scale, minimum }: { points: number; next: number; usual: number | null; scale: number; minimum: boolean }) {
    const at = (value: number): CSSProperties => ({ left: `${value / scale * 100}%` });
    const to = (value: number): CSSProperties => ({ width: `${Math.min(100, value / scale * 100)}%` });
    // The lower mark has its name on the left and the higher one on the right, so they never overlap.
    const marks = [...(minimum ? [{ name: 'min', value: MINIMUM }] : []), ...(usual !== null ? [{ name: 'usual', value: usual }] : [])].sort((a, b) => a.value - b.value);
    return (
        <div className="load-bar" aria-hidden="true">
            <span className="load-next" style={to(next)} />
            <span className="load-now" style={to(points)} />
            {marks.map(({ name, value }, index) => <span key={name} className={`load-mark ${index === 0 && value > 0 ? 'before' : ''}`} style={at(value)}><span>{name} {value}</span></span>)}
        </div>
    );
}

interface DropLaneProps {
    id: string;
    title: string;
    letter?: string | undefined;
    note?: LoadNote | null;
    tasks: readonly Task[];
    points: number;
    empty: string;
    bar?: (next: number) => ReactNode;
    extra?: ReactNode;
    current: string | undefined;
    open: string | undefined;
    actions: RowActions;
    onDrop: () => void;
}

function DropLane({ id, title, letter, note, tasks, points, empty, bar, extra, current, open, actions, onDrop }: DropLaneProps) {
    const incoming = useDrag(drag => drag.over === id && drag.from !== id ? drag.tasks : null);
    const next = points + storyPoints(incoming?.filter(task => !tasks.some(item => item.id === task.id)) ?? []);
    const person = id === NOBODY ? NOBODY : id;
    return (
        <section
            className={`lane ${incoming ? 'drop-target' : ''}`}
            aria-label={title}
            onDragOver={event => { if (useDrag.getState().tasks.length) { event.preventDefault(); dragOver(id); } }}
            onDrop={event => { event.preventDefault(); onDrop(); }}
        >
            <header>
                <h3 className="h6 mb-0">{title}</h3>
                {letter && <kbd>{letter.toUpperCase()}</kbd>}
                <span className="small text-body-secondary">{tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}</span>
                {note && <span className={`small ${NOTES[note.tone].color}`}><i className={`bi ${NOTES[note.tone].icon}`} aria-hidden="true" />{note.text}</span>}
                <span className="ms-auto lane-points">{next !== points && <>{points} → </>}<strong>{next}</strong> pts · {next * HOURS_PER_POINT}h</span>
            </header>
            {bar?.(next)}
            {extra}
            <ul className="plan-rows">
                {tasks.map(task => <TaskRow key={task.id} task={task} person={person} current={current === task.id} open={open === task.id} {...actions} />)}
                {tasks.length === 0 && <li className="small text-body-secondary p-2">{empty}</li>}
            </ul>
        </section>
    );
}

interface SprintLanesProps {
    lanes: readonly Lane[];
    unassigned: readonly Task[];
    letters: ReadonlyMap<string, string> | null;
    current: string | undefined;
    open: string | undefined;
    actions: RowActions;
    onDrop: (person: Ref | null) => void;
}

/** The sprint by developer. While dragging, the lists of tasks hide so every developer is within reach. */
export function SprintLanes({ lanes, unassigned, letters, onDrop, ...rest }: SprintLanesProps) {
    const dragging = useDrag(({ tasks }) => tasks.length > 0);
    const hidden = useBacklogPreferences(state => state.hideSprintTasks);
    const [compact, setCompact] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const element = box.current;
        if (!dragging || !element) return;
        const top = element.scrollTop;
        // Chrome cancels the drag when the page changes in the same moment it starts.
        const timer = setTimeout(() => setCompact(true), 50);
        return () => {
            clearTimeout(timer);
            setCompact(false);
            requestAnimationFrame(() => { element.scrollTop = top; });
        };
    }, [dragging]);
    const scale = Math.max(MINIMUM * 1.5, ...lanes.flatMap(({ points, usual }) => [points, usual ?? 0])) * 1.15;
    return (
        <section className="planner-column" aria-label="Sprint by developer">
            <div className="planner-head">
                <h2 className="h6 mb-0">Sprint</h2>
                <button type="button" className="btn btn-sm btn-outline-secondary py-0 ms-auto" aria-pressed={hidden} onClick={() => setBacklogPreferences({ hideSprintTasks: !hidden })}>{hidden ? 'Show tasks' : 'Hide tasks'}</button>
            </div>
            <div ref={box} className={`planner-scroll ${compact || hidden ? 'compact' : ''}`}>
                {lanes.map(lane => (
                    <DropLane
                        key={lane.person.id}
                        id={lane.person.id}
                        title={lane.person.label}
                        letter={letters?.get(lane.person.id)}
                        note={loadNote(lane)}
                        tasks={lane.tasks}
                        points={lane.points}
                        empty="Drop tasks here"
                        bar={next => <LoadBar points={lane.points} next={next} usual={lane.usual} scale={scale} minimum={lane.person.developer} />}
                        extra={lane.pending > 0 && <div className="small text-body-secondary">Also {lane.pending} points to finish in earlier sprints</div>}
                        onDrop={() => onDrop(lane.person)}
                        {...rest}
                    />
                ))}
                <DropLane id={NOBODY} title="Nobody yet" tasks={unassigned} points={storyPoints(unassigned)} empty="Drop tasks here to decide later" onDrop={() => onDrop(null)} {...rest} />
            </div>
        </section>
    );
}
