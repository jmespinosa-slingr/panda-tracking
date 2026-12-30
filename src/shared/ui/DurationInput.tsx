import { useState } from 'react';
import { formatDuration, parseDuration } from '@/shared/lib/duration';

interface DurationInputProps {
    id?: string;
    /** Milliseconds. */
    value: number;
    onChange: (value: number) => void;
    /** Amount the buttons add or subtract. */
    step: number;
    /** Typed values are rounded to a multiple of this. */
    roundTo: number;
    min: number;
    max: number;
    /** Whether a step past a limit stops at the limit instead of being ignored. */
    stopAtLimits?: boolean;
    disabled?: boolean;
    placeholder: string;
    label: string;
    describedBy?: string;
}

/** Text field for durations such as `1h 30m`, with buttons to adjust it. */
export function DurationInput({ id, value, onChange, step, roundTo, min, max, stopAtLimits = false, disabled, placeholder, label, describedBy }: DurationInputProps) {
    const [draft, setDraft] = useState<string | null>(null);
    const minutes = step / 60_000;

    const adjust = (amount: number) => {
        setDraft(null);
        const next = value + amount;
        if (amount < 0 && next < min) return stopAtLimits && onChange(min);
        if (amount > 0 && next > max) return stopAtLimits && onChange(max);
        onChange(next);
    };
    const commit = () => {
        if (draft === null) return;
        const typed = parseDuration(draft);
        setDraft(null);
        if (typed > 0) onChange(Math.max(min, Math.min(Math.round(typed / roundTo) * roundTo, max)));
    };
    const button = (sign: '-' | '+', amount: number, verb: string, limit: boolean) => (
        <button className="btn btn-secondary" type="button" aria-label={`${verb} ${minutes} minutes`} disabled={disabled || limit} onClick={() => adjust(amount)}>
            <span className="d-none d-sm-inline">{sign}{minutes}m</span>
            <span className="d-inline d-sm-none">{sign}</span>
        </button>
    );

    return (
        <div className="input-group">
            {button('-', -step, 'Subtract', stopAtLimits && value <= min)}
            <input
                id={id}
                type="text"
                className="form-control text-center fw-bold"
                aria-label={label}
                aria-describedby={describedBy}
                placeholder={placeholder}
                disabled={disabled}
                value={draft ?? formatDuration(value)}
                onChange={event => setDraft(event.target.value)}
                onBlur={commit}
                onKeyDown={event => { if (event.key === 'Enter') commit(); }}
            />
            {button('+', step, 'Add', stopAtLimits && value >= max)}
        </div>
    );
}
