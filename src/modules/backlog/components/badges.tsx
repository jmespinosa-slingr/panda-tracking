import { reviewsOf, STORY_POINTS, type Feedback, type Task, type TaskPriority } from '@/entities/tasks/model';

const PRIORITY_COLORS: Record<TaskPriority, string> = {
    hotfix: 'text-bg-danger', high: 'text-bg-warning', medium: 'text-bg-info', low: 'text-bg-secondary',
};
const FEEDBACK: Record<Feedback, { label: string; color: string; icon: string }> = {
    pending: { label: 'pending', color: 'text-bg-warning', icon: 'bi-hourglass-split' },
    approved: { label: 'approved', color: 'text-bg-success', icon: 'bi-check-lg' },
    changesRequested: { label: 'changes requested', color: 'text-bg-danger', icon: 'bi-arrow-counterclockwise' },
};
const PLAIN = 'badge bg-body-tertiary text-body border';

/** Type, priority and complexity. Releases only have a type. */
export function TaskBadges({ task: { type, priority, complexity } }: { task: Task }) {
    return (
        <>
            {type && <span className={type === 'release' ? 'badge text-bg-primary' : PLAIN}>{type}</span>}
            {type !== 'release' && (
                <>
                    {priority && <span className={`badge ${PRIORITY_COLORS[priority]}`}>{priority}</span>}
                    {complexity
                        ? <span className={PLAIN} title={`Complexity ${complexity.toUpperCase()}: ${STORY_POINTS[complexity]} story points`}>{complexity.toUpperCase()}</span>
                        : <span className="badge border border-warning-subtle text-warning-emphasis" title="This task has no complexity">?</span>}
                </>
            )}
        </>
    );
}

export function ReviewBadges({ task }: { task: Task }) {
    return reviewsOf(task).map(({ reviewer, feedback }) => {
        const { label, color, icon } = FEEDBACK[feedback];
        return <span key={reviewer.id} className={`badge ${color}`}><i className={`bi ${icon} me-1`} aria-hidden="true" />{reviewer.label}: {label}</span>;
    });
}
