import { Fragment, type ReactNode } from 'react';
import { AppModal } from '@/shared/ui/AppModal';

interface Shortcut { action: string; keys: ReactNode; when?: string }
interface Group { title: string; shortcuts: Shortcut[]; last?: boolean }

const K = ({ children }: { children: string }) => <kbd>{children}</kbd>;
const close = <><K>Esc</K> or <K>q</K></>;
const ctrl = (key: string) => <><K>Ctrl</K>+<K>{key}</K></>;

const COLUMNS: Group[][] = [
    [
        {
            title: 'General',
            shortcuts: [
                { action: 'Toggle Keybindings', keys: <K>v</K> },
                { action: 'Show this Help', keys: <K>h</K> },
                { action: 'Open Pomodoro Timer', keys: <K>p</K> },
                { action: 'Close Modal / Unfocus', keys: close },
                { action: 'Full Page Refresh', keys: ctrl('r') },
            ],
        },
        {
            title: 'Navigation',
            last: true,
            shortcuts: [
                { action: 'Move Selection', keys: <><K>j</K> <K>k</K> or <K>↓</K> <K>↑</K></> },
                { action: 'Go to First/Last Item', keys: <><K>g</K> / <K>G</K></> },
                { action: 'Go to Today', keys: <K>T</K>, when: 'Day Mode' },
                { action: 'Switch to Entry Mode', keys: <K>Enter</K>, when: 'Day Mode' },
                { action: 'Return to Day Mode', keys: close, when: 'Entry Mode' },
            ],
        },
    ],
    [
        {
            title: 'Actions',
            shortcuts: [
                { action: 'Add New Entry', keys: <K>a</K> },
                { action: 'Add New To-Do', keys: <K>t</K>, when: 'Day Mode' },
                { action: 'Edit Selected Entry', keys: <K>e</K>, when: 'Entry Mode' },
                { action: 'Remove Selected Entry', keys: <K>r</K>, when: 'Entry Mode' },
                { action: 'Start / Pause / Resume Selected Timer', keys: <K>s</K>, when: 'Entry Mode · Today' },
                { action: 'Stop Selected Timer and Log Time', keys: <K>x</K>, when: 'Entry Mode · Today' },
                { action: 'Discard Selected Timer', keys: <K>d</K>, when: 'Entry Mode · Today' },
                { action: 'Adjust Entry Time (+/- 30m)', keys: <><K>+</K> / <K>-</K></>, when: 'Entry Mode' },
                { action: 'Refresh Day Data', keys: <K>r</K>, when: 'Day Mode' },
            ],
        },
        {
            title: 'Clipboard',
            shortcuts: [
                { action: 'Copy Entry', keys: ctrl('c'), when: 'Entry Mode' },
                { action: 'Cut Entry', keys: ctrl('x'), when: 'Entry Mode' },
                { action: 'Paste Entry', keys: ctrl('v') },
            ],
        },
        {
            title: 'Pomodoro Timer (in modal)',
            last: true,
            shortcuts: [
                { action: 'Start Timer', keys: <K>Enter</K>, when: 'Not Running' },
                { action: 'Stop Timer', keys: <K>s</K>, when: 'Running' },
                { action: 'Restart Timer', keys: <K>r</K>, when: 'Running' },
                { action: 'Hide Timer', keys: <K>h</K> },
            ],
        },
    ],
];

export function HelpDialog({ show, onHide }: { show: boolean; onHide: () => void }) {
    return (
        <AppModal id="keybindingsHelpModal" title={<><i className="bi bi-keyboard-fill me-2" />Keybindings Help</>} show={show} onHide={onHide} size="lg" fullscreen="md-down">
            <div className="modal-body">
                <div className="row">
                    {COLUMNS.map((groups, column) => (
                        <div key={column} className="col-md-6">
                            {groups.map(({ title, shortcuts, last }) => (
                                <Fragment key={title}>
                                    <h5 className="mb-3">{title}</h5>
                                    <ul className={`list-group list-group-flush ${last ? '' : 'mb-4'}`}>
                                        {shortcuts.map(({ action, keys, when }) => (
                                            <li key={action} className="list-group-item d-flex justify-content-between align-items-center">
                                                {action}
                                                <span className="text-end">
                                                    {when && <span className="badge bg-secondary-subtle text-secondary-emphasis me-2">{when}</span>}
                                                    <span>{keys}</span>
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </Fragment>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={onHide}>Close</button>
            </div>
        </AppModal>
    );
}
