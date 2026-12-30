import { useRef, type ReactNode } from 'react';
import Modal, { type ModalProps } from 'react-bootstrap/Modal';
import { useDocumentKeydown } from '@/shared/hooks/useDocumentKeydown';
import { isFieldFocused } from '@/shared/lib/dom';

interface AppModalProps extends Omit<ModalProps, 'title' | 'onHide'> {
    id: string;
    title?: ReactNode;
    onHide: () => void;
    children: ReactNode;
}

/**
 * Bootstrap modal with the app's keyboard conventions: besides Escape, `q` closes it and
 * Enter presses the button marked with `data-confirm`.
 */
export function AppModal({ id, title, onHide, show, children, ...props }: AppModalProps) {
    const content = useRef<HTMLDivElement>(null);

    useDocumentKeydown(event => {
        const dialog = content.current?.closest('.modal');
        const isTopmost = dialog && dialog === [...document.querySelectorAll('.modal.show')].at(-1);
        if (!isTopmost || isFieldFocused()) return;
        if (event.key === 'q') {
            event.preventDefault();
            onHide();
        } else if (event.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
            event.preventDefault();
            dialog.querySelector<HTMLButtonElement>('[data-confirm]:not(:disabled)')?.click();
        }
    }, show);

    return (
        <Modal {...props} id={id} show={show} onHide={onHide} aria-labelledby={`${id}Label`}>
            <div ref={content} className="d-contents">
                {title !== undefined && (
                    <div className="modal-header">
                        <h5 className="modal-title" id={`${id}Label`}>{title}</h5>
                        <button type="button" className="btn-close" aria-label="Close" onClick={onHide} />
                    </div>
                )}
                {children}
            </div>
        </Modal>
    );
}
