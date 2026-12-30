interface CheckFieldProps {
    id: string;
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    isSwitch?: boolean;
    disabled?: boolean;
    className?: string;
    labelClassName?: string;
    describedBy?: string;
}

/** Labelled checkbox or switch. */
export function CheckField({ id, label, checked, onChange, isSwitch, disabled, className = '', labelClassName = '', describedBy }: CheckFieldProps) {
    return (
        <div className={`form-check ${isSwitch ? 'form-switch' : ''} ${className}`}>
            <input
                className="form-check-input"
                type="checkbox"
                role={isSwitch ? 'switch' : undefined}
                id={id}
                checked={checked}
                disabled={disabled}
                aria-describedby={describedBy}
                onChange={event => onChange(event.target.checked)}
            />
            <label className={`form-check-label ${labelClassName}`} htmlFor={id}>{label}</label>
        </div>
    );
}
