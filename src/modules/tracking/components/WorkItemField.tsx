import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TASK_STATUSES } from '@/entities/tasks/model';
import { workItemOptionsQuery, type WorkItemOption } from '@/entities/workItems/api';
import { CheckField } from '@/shared/ui/CheckField';
import { SearchSelect } from '@/shared/ui/SearchSelect';
import { addToast } from '@/shared/ui/toasts';
import type { Target } from '../model/drafts';

const STATUS_OPTIONS = [{ value: 'all', text: 'All' }, ...TASK_STATUSES] as const;

interface WorkItemFieldProps {
    id: string;
    target: Target;
    onChange: (change: Partial<Target>) => void;
    disabled: boolean;
    /** The item already chosen, which the list may not include (e.g. one assigned to somebody else). */
    known?: WorkItemOption | null;
    /** Added to the accessible names, e.g. ` for entry 2`. */
    labelSuffix?: string;
    /** Puts the status filter below the label instead of beside it. */
    stackFilter?: boolean;
}

/** Task or ticket picker with its filters. Renders nothing for the global scope. */
export function WorkItemField({ id, target, onChange, disabled, known, labelSuffix = '', stackFilter = false }: WorkItemFieldProps) {
    const { scope, projectId, status, assignedToMe } = target;
    const { data, isFetching, isError } = useQuery(workItemOptionsQuery(
        scope !== 'global' && projectId ? { kind: scope, projectId, status, assignedToMe } : null,
    ));
    useEffect(() => {
        if (isError) addToast('Error loading tasks/tickets', 'error');
    }, [isError]);
    if (scope === 'global') return null;

    const isTask = scope === 'task';
    const selected = isTask ? target.taskId : target.ticketId;
    const items = data ?? [];
    const options = known && known.id === selected && !items.some(item => item.id === known.id) ? [...items, known] : items;
    const name = isTask ? 'Task' : 'Support ticket';

    return (
        <>
            <CheckField id={`${id}-assigned`} label="Only show assigned to me" isSwitch className="mb-2" labelClassName="small text-muted" checked={assignedToMe} disabled={disabled} onChange={checked => onChange({ assignedToMe: checked })} />
            <label className="form-label" htmlFor={`${id}-item`}>{name} <span className="text-danger">*</span></label>
            {isTask && (
                <div className={`mb-2 ${stackFilter ? '' : 'd-inline'}`}>
                    <div className={`btn-group btn-group-sm flex-wrap ${stackFilter ? '' : 'mb-2 ms-1'}`} role="group" aria-label={`Task status filter${labelSuffix}`}>
                        {STATUS_OPTIONS.flatMap(({ value, text }) => [
                            <input key={`${value}-input`} type="radio" className="btn-check" name={`${id}-status`} id={`${id}-status-${value}`} checked={status === value} disabled={disabled} onChange={() => onChange({ status: value })} />,
                            <label key={`${value}-label`} className="btn btn-outline-secondary" htmlFor={`${id}-status-${value}`}>{text}</label>,
                        ])}
                    </div>
                </div>
            )}
            {options.length > 0 && (
                <SearchSelect
                    id={`${id}-item`}
                    label={`${name}${labelSuffix}`}
                    placeholder={`Select ${name.toLowerCase()}...`}
                    options={options}
                    value={selected}
                    disabled={disabled}
                    onChange={value => onChange(isTask ? { taskId: value } : { ticketId: value })}
                />
            )}
            {options.length === 0 && projectId && (isFetching
                ? <div className="form-text"><span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />Loading {isTask ? 'tasks' : 'support tickets'}...</div>
                : <div className="form-text">No {isTask ? 'tasks' : 'support tickets'} for this project.</div>)}
        </>
    );
}
