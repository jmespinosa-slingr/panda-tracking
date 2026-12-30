import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/api/queryClient';
import { currentUserId } from '@/api/session';
import { projectMembersQuery } from '@/entities/projects/api';
import { openTasksQuery, releasedTasksQuery, reloadTasks } from '@/entities/tasks/api';
import { isRelease, STORY_POINTS, type Complexity, type Task } from '@/entities/tasks/model';
import type { Ref } from '@/entities/types';
import { useDocumentKeydown } from '@/shared/hooks/useDocumentKeydown';
import { isFieldFocused, isModalOpen } from '@/shared/lib/dom';
import { toggleKeybindings, useAppPreferences } from '@/shared/preferences/appPreferences';
import { addToast } from '@/shared/ui/toasts';
import { filterTasks, type FilterKey } from '../model/filters';
import { lanesOf, peopleOf, referenceSprints, shortcutsOf, usualPoints } from '../model/planner';
import { buildSprints, defaultSprint, releaseNumber, releasesOf } from '../model/sprints';
import { changeTasks, clearUndo, giveTasks, returnTasks, undoLast } from '../state/actions';
import { endDrag, NOBODY, useDrag } from '../state/drag';
import { useBacklogPreferences } from '../state/preferences';
import { Backlog } from './Backlog';
import { BulkBar } from './BulkBar';
import { FieldEditor, type Edit } from './FieldEditor';
import { History } from './History';
import { PlannerBar } from './PlannerBar';
import { SprintLanes } from './SprintLanes';
import { TaskPanel } from './TaskPanel';
import type { RowActions } from './TaskRow';

const NO_TASKS: Task[] = [];
const SIZES = Object.keys(STORY_POINTS) as Complexity[];

/** Says so when Solutions put a task in another sprint than the one on screen. */
function reportSprint(projectId: string, tasks: readonly Task[], sprintId: string): void {
    const releases = releasesOf(queryClient.getQueryData(openTasksQuery(projectId).queryKey) ?? NO_TASKS);
    const elsewhere = tasks.flatMap(({ id, number }) => {
        const release = releases.get(id);
        return release && release.id !== sprintId ? [{ number, release: releaseNumber(release) }] : [];
    });
    const [first] = elsewhere;
    if (first) addToast(`${elsewhere.map(({ number }) => `#${number}`).join(', ')} moved to To Do, where the board puts ${elsewhere.length === 1 ? 'it' : 'them'} in Release ${first.release}.`);
}

/** A project's backlog and sprint side by side, with the task being looked at. */
export function ProjectBoard({ projectId, projectPicker }: { projectId: string; projectPicker: ReactNode }) {
    const { data = NO_TASKS, isPending, isError, refetch } = useQuery(openTasksQuery(projectId));
    const released = useQuery(releasedTasksQuery(projectId));
    const { data: members } = useQuery(projectMembersQuery(projectId));
    const view = useBacklogPreferences(state => state.planningView);
    const shortcuts = useAppPreferences(state => state.keybindingsEnabled);
    const [sprintId, setSprintId] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [filters, setFilters] = useState<readonly FilterKey[]>([]);
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
    const [currentId, setCurrentId] = useState<string>();
    const [openId, setOpenId] = useState<string>();
    const [edit, setEdit] = useState<Edit | null>(null);
    const searchBox = useRef<HTMLInputElement>(null);
    const clearSelection = () => setSelected(new Set());
    useEffect(() => clearUndo, []);

    const sprints = useMemo(() => buildSprints(data, released.data ?? NO_TASKS), [data, released.data]);
    const people = useMemo(() => peopleOf(members ?? [], sprints), [members, sprints]);
    const unreleased = sprints.filter(({ status }) => status !== 'released');
    // `buildSprints` always leaves a sprint to plan.
    const sprint = unreleased.find(({ id }) => id === sprintId) ?? defaultSprint(unreleased)!;
    const lanes = useMemo(() => lanesOf(people, sprints, sprint), [people, sprints, sprint]);
    const team = lanes.map(({ person }) => person);
    const letters = shortcutsOf(team);
    const unassigned = sprint.items.filter(task => !task.assignees?.length);
    const waiting = useMemo(() => data.filter(task => task.status === 'new' && !isRelease(task)), [data]);
    const backlog = useMemo(() => filterTasks(waiting, search, filters, currentUserId()), [waiting, search, filters]);
    // Only what is on screen can be changed, never a selected task that a filter hides.
    const chosen = backlog.filter(({ id }) => selected.has(id));
    const open = data.find(({ id }) => id === openId);
    /** Every task in the order it is on screen. A shared one is in several lists but counts once. */
    const order = [...new Map([...backlog, ...lanes.flatMap(({ tasks }) => tasks), ...unassigned].map(task => [task.id, task])).values()];
    const current = order.find(({ id }) => id === currentId) ?? order[0];

    const focusTask = (task: Task | undefined) => {
        if (!task) return;
        setCurrentId(task.id);
        if (open) setOpenId(task.id);
        requestAnimationFrame(() => document.querySelector(`[data-task="${task.id}"]`)?.scrollIntoView({ block: 'nearest' }));
    };
    const neighbor = (step: 1 | -1, from = open ?? current): Task | undefined => order[order.findIndex(({ id }) => id === from?.id) + step];
    /** Before tasks leave a list, moves on to the next one that stays. */
    const leave = (tasks: readonly Task[]) => {
        if (open || !current || !tasks.some(({ id }) => id === current.id)) return;
        const rest = order.slice(order.indexOf(current)).find(task => !tasks.some(({ id }) => id === task.id));
        if (rest) setCurrentId(rest.id);
    };
    const give = async (tasks: readonly Task[], person: Ref | null, from?: string) => {
        const joining = tasks.filter(({ status }) => status === 'new');
        leave(joining);
        if (joining.length > 0) clearSelection();
        await giveTasks(tasks, person, from);
        reportSprint(projectId, joining, sprint.id);
    };
    const takeOut = (tasks: readonly Task[]) => {
        leave(tasks);
        void returnTasks(tasks);
    };

    const drop = (target: Ref | null | 'backlog') => {
        const { tasks, from } = useDrag.getState();
        endDrag();
        if (tasks.length === 0) return;
        if (target !== 'backlog') void give(tasks, target, from);
        else if (from !== undefined) takeOut(tasks);
    };
    // Rows only redraw when their task changes, so what they call has to stay the same.
    const latest = useRef(chosen);
    useEffect(() => { latest.current = chosen; });
    const onDrag = useCallback((task: Task, from?: string) => {
        const group = latest.current;
        useDrag.setState({ tasks: from === undefined && group.some(({ id }) => id === task.id) ? group : [task], from: from === NOBODY ? NOBODY : from });
    }, []);
    const onOpen = useCallback((task: Task) => {
        setCurrentId(task.id);
        setOpenId(id => id === task.id ? undefined : task.id);
    }, []);
    const onSelect = useCallback((task: Task, value: boolean) => {
        setCurrentId(task.id);
        setSelected(ids => {
            const next = new Set(ids);
            if (value) next.add(task.id); else next.delete(task.id);
            return next;
        });
    }, []);
    const actions = useMemo<RowActions>(() => ({ onOpen, onSelect, onEdit: setEdit, onDrag }), [onOpen, onSelect, onDrag]);

    useDocumentKeydown(event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || isModalOpen() || edit) return;
        const target = document.activeElement;
        const checkbox = target instanceof HTMLInputElement && target.type === 'checkbox';
        if (isFieldFocused() && !checkbox) return;
        const onButton = target instanceof HTMLButtonElement || target instanceof HTMLAnchorElement;
        const targets = open ? [open] : chosen.length > 0 ? chosen : current ? [current] : [];
        const key = event.key.toLowerCase();
        const size = SIZES[Number(key) - 1];
        const person = team.find(({ id }) => letters.get(id) === key);
        if (key === 'escape') {
            if (open) setOpenId(undefined); else clearSelection();
        } else if (key === 'j' || key === 'arrowdown') focusTask(neighbor(1));
        else if (key === 'k' || key === 'arrowup') focusTask(neighbor(-1));
        else if (key === '/') searchBox.current?.focus();
        else if (key === 'z') void undoLast();
        else if (key === ' ' && !onButton && !checkbox) {
            if (current?.status === 'new') onSelect(current, !selected.has(current.id));
        } else if (key === 'enter' && !onButton && current) onOpen(current);
        else if (size && targets.length > 0) {
            const next = open && neighbor(1);
            void changeTasks(targets, { field: 'complexity', value: size });
            focusTask(next);
        } else if (person && targets.length > 0) void give(targets, person);
        else if (key === 'x' && targets.length > 0) takeOut(targets);
        else return;
        event.preventDefault();
    }, shortcuts && view === 'plan');

    // Released sprints take longer to load. The plan works without them.
    if (isPending) return <div className="text-center p-5"><span className="spinner-border" role="status" aria-label="Loading tasks" /></div>;
    const failed = isError && (
        <div className="alert alert-warning py-2 d-flex align-items-center justify-content-between" role="alert">
            <span>The tasks could not be {data === NO_TASKS ? 'loaded' : 'refreshed'}.</span>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => void refetch()}>Retry</button>
        </div>
    );
    if (data === NO_TASKS) return <div className="planner"><div className="planner-pickers mb-3">{projectPicker}</div>{failed}</div>;
    return (
        <div className="planner" onDragEnd={endDrag}>
            <PlannerBar
                projectPicker={projectPicker}
                sprints={unreleased}
                sprint={sprint}
                developers={people.filter(({ developer }) => developer).length}
                usual={usualPoints(referenceSprints(sprints, sprint))}
                loadingHistory={released.isPending}
                onSprint={setSprintId}
                onRefresh={() => void reloadTasks()}
            />
            {failed}
            {view === 'history' ? (
                <History sprints={sprints} sprint={sprint} people={people} loading={released.isPending} failed={released.isError && !released.data} onRetry={() => void released.refetch()} />
            ) : (
                <>
                    <div className={`planner-columns ${open ? 'with-panel' : ''}`}>
                        <Backlog
                            tasks={backlog}
                            total={waiting.length}
                            search={search}
                            searchBox={searchBox}
                            filters={filters}
                            selected={selected}
                            current={shortcuts ? current?.id : undefined}
                            open={openId}
                            actions={actions}
                            onSearch={setSearch}
                            onFilter={key => setFilters(keys => keys.includes(key) ? keys.filter(item => item !== key) : [...keys, key])}
                            onSelectAll={value => setSelected(new Set(value ? backlog.map(({ id }) => id) : []))}
                            onDrop={() => drop('backlog')}
                        />
                        <SprintLanes lanes={lanes} unassigned={unassigned} letters={shortcuts ? letters : null} current={shortcuts ? current?.id : undefined} open={openId} actions={actions} onDrop={drop} />
                        {open && <TaskPanel task={open} people={team} shortcuts={shortcuts} onGive={(tasks, person) => void give(tasks, person)} onEdit={setEdit} onStep={step => focusTask(neighbor(step))} onClose={() => setOpenId(undefined)} />}
                    </div>
                    <BulkBar tasks={chosen} people={team} onEdit={setEdit} onGive={person => void give(chosen, person)} onClear={clearSelection} />
                    <div className="planner-keys">
                        {shortcuts ? (
                            <>
                                <span><kbd>J</kbd> <kbd>K</kbd> move</span><span><kbd>1</kbd>–<kbd>6</kbd> complexity</span><span><kbd>letter</kbd> give to that person</span><span><kbd>X</kbd> back to the backlog</span>
                                <span><kbd>Space</kbd> select</span><span><kbd>Enter</kbd> open</span><span><kbd>/</kbd> search</span><span><kbd>Z</kbd> undo</span>
                            </>
                        ) : <button type="button" className="btn btn-link btn-sm p-0" onClick={toggleKeybindings}>Turn on keyboard shortcuts</button>}
                    </div>
                </>
            )}
            <FieldEditor key={edit && `${edit.field}-${edit.tasks.map(({ id }) => id).join()}`} projectId={projectId} edit={edit} onClose={() => setEdit(null)} />
        </div>
    );
}
