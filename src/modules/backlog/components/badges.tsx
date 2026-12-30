import { reviewsOf, type Feedback, type Task, type TaskPriority } from '@/entities/tasks/model';

export const PRIORITIES: readonly TaskPriority[] = ['hotfix', 'high', 'medium', 'low'];
/** The color of a priority. Hotfix is also round, so color isn't all that tells it apart. */
export function PriorityMark({ priority }: { priority: TaskPriority | null | undefined }) {
    const name = priority ? `${priority} priority` : 'No priority';
    return <span className={`priority-mark ${priority ?? ''}`} role="img" aria-label={name} title={name} />;
}

const FEEDBACK: Record<Feedback, { label: string; color: string; icon: string }> = {
    pending: { label: 'pending', color: 'text-bg-warning', icon: 'bi-hourglass-split' },
    approved: { label: 'approved', color: 'text-bg-success', icon: 'bi-check-lg' },
    changesRequested: { label: 'changes requested', color: 'text-bg-danger', icon: 'bi-arrow-counterclockwise' },
};
export function ReviewBadges({ task }: { task: Task }) {
    return reviewsOf(task).map(({ reviewer, feedback }) => {
        const { label, color, icon } = FEEDBACK[feedback];
        return <span key={reviewer.id} className={`badge ${color}`}><i className={`bi ${icon} me-1`} aria-hidden="true" />{reviewer.label}: {label}</span>;
    });
}
