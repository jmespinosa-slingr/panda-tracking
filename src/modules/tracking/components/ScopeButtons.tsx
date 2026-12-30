import { SCOPES, type Scope } from '@/entities/timeEntries/model';
import { SCOPE_STYLES } from './scopes';

const NAMES: Record<Scope, string> = { global: 'Global', task: 'Task', supportTicket: 'Support ticket' };

interface ScopeButtonsProps {
    id: string;
    label: string;
    value: Scope;
    onChange: (scope: Scope) => void;
    disabled: boolean;
    /** Shows only icons, filling the available width. */
    compact?: boolean;
}

export function ScopeButtons({ id, label, value, onChange, disabled, compact = false }: ScopeButtonsProps) {
    return (
        <div className={`btn-group ${compact ? 'w-100' : ''}`} role="group" aria-label={label}>
            {SCOPES.flatMap(scope => [
                <input key={`${scope}-input`} type="radio" className="btn-check" name={`${id}-scope`} id={`${id}-scope-${scope}`} autoComplete="off" checked={value === scope} disabled={disabled} onChange={() => onChange(scope)} />,
                <label key={`${scope}-label`} className="btn btn-outline-primary" htmlFor={`${id}-scope-${scope}`} title={compact ? NAMES[scope] : undefined}>
                    <i className={`bi ${SCOPE_STYLES[scope].icon} ${compact ? '' : 'me-1'}`} aria-hidden="true" />
                    {compact ? <span className="visually-hidden">{NAMES[scope]}</span> : scope === 'global' ? 'Global to project' : NAMES[scope]}
                </label>,
            ])}
        </div>
    );
}
