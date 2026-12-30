/** True while the user is typing or choosing in a form field, when shortcuts must not fire. */
export function isFieldFocused(): boolean {
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName ?? '');
}

export function blurActiveElement(): void {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export const isModalOpen = (): boolean => document.body.classList.contains('modal-open');
