import { useState } from 'react';
import Toast from 'react-bootstrap/Toast';
import { create } from 'zustand';

export type ToastType = 'info' | 'success' | 'warning' | 'error';
interface ToastMessage { id: number; type: ToastType; title: string; message: string }

const TITLES: Record<ToastType, string> = { info: 'Info', success: 'Success', warning: 'Warning', error: 'Error' };
const ICONS: Record<ToastType, string> = {
    info: 'bi-info-circle-fill text-info',
    warning: 'bi-exclamation-triangle-fill text-warning',
    error: 'bi-x-circle-fill text-danger',
    success: 'bi-check-circle-fill text-success',
};

const useToasts = create<{ toasts: ToastMessage[] }>()(() => ({ toasts: [] }));
let sequence = 0;

export function addToast(message: string, type: ToastType = 'info', title = TITLES[type]): void {
    const toast = { id: ++sequence, type, title, message };
    useToasts.setState(({ toasts }) => ({ toasts: [...toasts, toast] }));
}

function removeToast(id: number): void {
    useToasts.setState(({ toasts }) => ({ toasts: toasts.filter(toast => toast.id !== id) }));
}

function ToastItem({ toast }: { toast: ToastMessage }) {
    const [show, setShow] = useState(true);
    const error = toast.type === 'error';
    return (
        <Toast
            show={show}
            onClose={() => setShow(false)}
            onExited={() => removeToast(toast.id)}
            autohide={!error}
            delay={5000}
            role={error ? 'alert' : 'status'}
            aria-live={error ? 'assertive' : 'polite'}
        >
            <div className="toast-header">
                <i className={`bi me-2 ${ICONS[toast.type]}`} />
                <strong className="me-auto">{toast.title}</strong>
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setShow(false)} />
            </div>
            <Toast.Body>{toast.message}</Toast.Body>
        </Toast>
    );
}

export function ToastContainer() {
    const toasts = useToasts(state => state.toasts);
    return (
        <div className="toast-container position-fixed end-0 p-3 app-toast-container" style={{ zIndex: 1090 }}>
            {toasts.map(toast => <ToastItem key={toast.id} toast={toast} />)}
        </div>
    );
}
