import { useEffect, useEffectEvent, useRef } from 'react';
import { Calendar, type Options } from 'vanilla-calendar-pro';

/**
 * Mounts a Vanilla Calendar inside an element. `options` are read when it is created, and `current` are applied on every change.
 * The calendar gets an element of its own, because destroying it replaces the element it was given.
 */
export function useCalendar(options: Options, current: Options) {
    const container = useRef<HTMLDivElement>(null);
    const calendar = useRef<Calendar | null>(null);
    const create = useEffectEvent((element: HTMLElement) => new Calendar(element, { ...options, ...current }));
    const update = useEffectEvent(() => calendar.current?.set(current));

    useEffect(() => {
        const parent = container.current;
        if (!parent) return;
        const element = parent.appendChild(document.createElement('div'));
        const created = create(element);
        created.init();
        calendar.current = created;
        return () => {
            created.destroy();
            parent.replaceChildren();
        };
    }, []);

    const version = JSON.stringify(current);
    const applied = useRef(version);
    useEffect(() => {
        if (applied.current === version) return;
        applied.current = version;
        update();
    }, [version]);

    return container;
}
