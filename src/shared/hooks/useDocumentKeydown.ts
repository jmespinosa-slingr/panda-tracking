import { useEffect, useEffectEvent } from 'react';

/** Listens to key presses anywhere on the page while `enabled`. */
export function useDocumentKeydown(handler: (event: KeyboardEvent) => void, enabled = true): void {
    const onKeydown = useEffectEvent(handler);
    useEffect(() => {
        if (!enabled) return;
        const listener = (event: KeyboardEvent) => onKeydown(event);
        document.addEventListener('keydown', listener);
        return () => document.removeEventListener('keydown', listener);
    }, [enabled]);
}
