/** True while the user is typing or choosing in a form field, when shortcuts must not fire. */
export function isFieldFocused(): boolean {
    const active = document.activeElement;
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(active?.tagName ?? '') || (active instanceof HTMLElement && active.isContentEditable);
}

export function blurActiveElement(): void {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export const isModalOpen = (): boolean => document.body.classList.contains('modal-open');
