import { useMemo } from 'react';
import DOMPurify from 'dompurify';

const purifier = DOMPurify();
purifier.addHook('afterSanitizeAttributes', node => {
    if (node.tagName !== 'A') return;
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
});

/** Removes anything that could run code, imitate the app or break its look. */
export const sanitizeHtml = (html: string): string => purifier.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'select', 'textarea', 'dialog'],
    FORBID_ATTR: ['style', 'class', 'id'],
});

/** Shows HTML written by someone else. */
export function SafeHtml({ html, className = '' }: { html: string; className?: string }) {
    const clean = useMemo(() => sanitizeHtml(html), [html]);
    return <div className={`safe-html ${className}`} dangerouslySetInnerHTML={{ __html: clean }} />;
}
