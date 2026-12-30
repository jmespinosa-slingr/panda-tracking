export interface DialogProps<T> {
    dialog: T;
    show: boolean;
    onHide: () => void;
}

/** Focuses the project of a form that has none yet, or else its notes. */
export function focusFirstField(modalId: string): void {
    const modal = document.getElementById(modalId);
    const project = modal?.querySelector<HTMLSelectElement>('select[aria-label^="Project"]:not(:disabled)');
    (project?.value === '' ? project : modal?.querySelector<HTMLElement>('textarea'))?.focus();
}
