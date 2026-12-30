import { useEffect, useState } from 'react';

export function BackToTop() {
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const update = () => setVisible(document.documentElement.scrollTop > 100);
        window.addEventListener('scroll', update, { passive: true });
        return () => window.removeEventListener('scroll', update);
    }, []);
    return (
        <button type="button" id="back-to-top-btn" className="btn btn-primary rounded-circle shadow-lg" style={{ display: visible ? 'flex' : 'none' }} title="Back to top" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <i className="bi bi-arrow-up fs-5" />
        </button>
    );
}

export function Footer() {
    return (
        <footer className="text-center text-body-secondary py-3 mt-5 border-top">
            <p className="mb-0">
                Made with <i className="bi bi-heart-fill text-danger" /> by a tired panda{' '}
                <span className="mx-2">|</span>{' '}
                <a href="https://github.com/jmespinosa-slingr/panda-tracking" target="_blank" rel="noopener noreferrer" className="text-body-secondary"><i className="bi bi-github" /> Contribute</a>{' '}
                <span className="mx-2">|</span>{' '}
                <a href="https://chat.google.com/room/AAQA-RXr0wk?cls=7" target="_blank" rel="noopener noreferrer" className="text-body-secondary"><i className="bi bi-chat-left-quote-fill" /> Contact</a>
            </p>
        </footer>
    );
}
