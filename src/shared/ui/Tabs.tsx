import type { KeyboardEvent } from 'react';

export interface TabItem<T extends string> { value: T; label: string; id: string; panelId: string }

interface TabsProps<T extends string> {
    label: string;
    tabs: readonly TabItem<T>[];
    active: T;
    onChange: (value: T) => void;
}

/** Tab list with arrow key, Home and End navigation. */
export function Tabs<T extends string>({ label, tabs, active, onChange }: TabsProps<T>) {
    const onKeyDown = (event: KeyboardEvent, index: number) => {
        const targets: Record<string, number> = {
            ArrowRight: (index + 1) % tabs.length,
            ArrowLeft: (index + tabs.length - 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1,
        };
        const next = tabs[targets[event.key] ?? -1];
        if (!next) return;
        event.preventDefault();
        onChange(next.value);
        document.getElementById(next.id)?.focus();
    };
    return (
        <ul className="nav nav-tabs mb-3" role="tablist" aria-label={label}>
            {tabs.map((tab, index) => {
                const selected = tab.value === active;
                return (
                    <li key={tab.value} className="nav-item" role="presentation">
                        <button
                            id={tab.id}
                            className={`nav-link ${selected ? 'active' : ''}`}
                            type="button"
                            role="tab"
                            aria-controls={tab.panelId}
                            aria-selected={selected}
                            tabIndex={selected ? 0 : -1}
                            onClick={() => onChange(tab.value)}
                            onKeyDown={event => onKeyDown(event, index)}
                        >
                            {tab.label}
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
