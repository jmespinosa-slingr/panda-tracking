import { reviewsOf, STORY_POINTS, type Complexity, type Feedback, type Task, type TaskPriority } from '@/entities/tasks/model';

export const PRIORITY_COLORS: Record<TaskPriority, string> = {
    hotfix: 'text-bg-danger', high: 'text-bg-warning', medium: 'text-bg-info', low: 'text-bg-secondary',
};
const FEEDBACK: Record<Feedback, { label: string; color: string; icon: string }> = {
    pending: { label: 'pending', color: 'text-bg-warning', icon: 'bi-hourglass-split' },
    approved: { label: 'approved', color: 'text-bg-success', icon: 'bi-check-lg' },
    changesRequested: { label: 'changes requested', color: 'text-bg-danger', icon: 'bi-arrow-counterclockwise' },
};
export const PLAIN = 'bg-body-tertiary text-body border';
export const MISSING = 'border border-warning-subtle text-warning-emphasis';

export const complexityLabel = (complexity: Complexity): string => `${complexity.toUpperCase()} · ${STORY_POINTS[complexity]} pt`;

/** Type, priority and complexity. Releases only have a type. */
export function TaskBadges({ task: { type, priority, complexity } }: { task: Task }) {
    return (
        <>
            {type && <span className={`badge ${type === 'release' ? 'text-bg-primary' : PLAIN}`}>{type}</span>}
            {type !== 'release' && (
                <>
                    {priority && <span className={`badge ${PRIORITY_COLORS[priority]}`}>{priority}</span>}
                    <span className={`badge ${complexity ? PLAIN : MISSING}`}>{complexity ? complexityLabel(complexity) : 'No complexity'}</span>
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
