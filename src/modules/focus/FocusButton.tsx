import { useEffect } from 'react';
import { useDocumentKeydown } from '@/shared/hooks/useDocumentKeydown';
import { isFieldFocused, isModalOpen } from '@/shared/lib/dom';
import { useAppPreferences } from '@/shared/preferences/appPreferences';
import { FocusDialog } from './FocusDialog';
import { formatRemaining, openFocus, useFocus } from './state';

const BLANK_ICON = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const TITLE = document.title;

/** Counts down in the tab's title and blinks its icon when the session ends. */
function useTabStatus(running: boolean, time: string, finished: boolean): void {
    useEffect(() => {
        document.title = running ? `${time} - ${TITLE}` : TITLE;
    }, [running, time]);

    useEffect(() => {
        const icon = document.querySelector<HTMLLinkElement>('#runtimeAppFavicon');
        if (!finished || !icon) return;
        const original = icon.href;
        const id = setInterval(() => { icon.href = icon.href === original ? BLANK_ICON : original; }, 500);
        return () => {
            clearInterval(id);
            icon.href = original;
        };
    }, [finished]);
}

/** Navbar button of the focus timer, with its dialog and `p` shortcut. */
export function FocusButton() {
    const { open, endsAt, remaining, finished } = useFocus();
    const theme = useAppPreferences(state => state.theme);
    const running = endsAt !== null;
    const time = formatRemaining(remaining);
    useTabStatus(running, time, finished);
    useDocumentKeydown(event => {
        if (event.key !== 'p' || event.ctrlKey || event.metaKey || isFieldFocused() || isModalOpen()) return;
        event.preventDefault();
        openFocus();
    });

    const color = finished ? 'btn-danger' : running ? 'btn-warning' : theme === 'dark' ? 'btn-outline-light' : 'btn-outline-dark';
    return (
        <>
            <button type="button" className={`btn btn-sm navbar-action ${color}`} title="Focus Mode (Pomodoro)" aria-label="Open focus timer" onClick={openFocus}>
                <i className="bi bi-stopwatch" aria-hidden="true" />
                <span>{running && !open ? time : 'Focus'}</span>
            </button>
            <FocusDialog />
        </>
    );
}
