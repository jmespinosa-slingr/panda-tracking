import { useState } from 'react';
import { formatDayTitle } from '@/shared/lib/dates';
import { AppModal } from '@/shared/ui/AppModal';
import { ProjectSelect } from '../components/ProjectSelect';
import { RelatedEntries } from '../components/RelatedEntries';
import { ScopeButtons } from '../components/ScopeButtons';
import { WorkItemField } from '../components/WorkItemField';
import { useDashboard } from '../hooks/useDashboard';
import { applyTargetChange, useInitialTarget } from '../hooks/useTargetForm';
import { isComplete, type Target } from '../model/drafts';
import { logTodo } from '../state/actions';
import { useTrackingUi, type Dialog } from '../state/ui';
import { focusFirstField, type DialogProps } from './dialogProps';

type NewTodo = Extract<Dialog, { type: 'newTodo' }>;

function NewTodoForm({ date, onHide }: { date: string; onHide: () => void }) {
    const { projects } = useDashboard();
    const saving = useTrackingUi(state => state.saving);
    const [target, setTarget] = useState(useInitialTarget());
    const [notes, setNotes] = useState('');
    const update = (change: Partial<Target>) => setTarget(applyTargetChange(target, change));

    const submit = () => {
        if (!target.projectId) return;
        void logTodo({
            project: target.projectId,
            scope: target.scope,
            task: target.scope === 'task' ? target.taskId : null,
            ticket: target.scope === 'supportTicket' ? target.ticketId : null,
            date,
            timeSpent: 0,
            notes,
        });
    };

    return (
        <>
            <div className="modal-body">
                <div className="mb-3">
                    <label className="form-label" htmlFor="todo-project">Project <span className="text-danger">*</span></label>
                    <ProjectSelect id="todo-project" label="Project" projects={projects} value={target.projectId} disabled={saving} onChange={projectId => update({ projectId })} />
                </div>
                <div className="mb-3">
                    <label className="form-label d-block">Scope</label>
                    <ScopeButtons id="todo" label="To-Do scope" value={target.scope} disabled={saving} onChange={scope => update({ scope })} />
                </div>
                {target.scope !== 'global' && (
                    <div className="mb-3"><WorkItemField id="todo" target={target} labelSuffix=" for To-Do" disabled={saving} onChange={update} /></div>
                )}
                <div className="mb-3"><RelatedEntries target={target} /></div>
                <div className="mb-3">
                    <label className="form-label" htmlFor="todo-notes">Notes <span className="text-danger">*</span></label>
                    <textarea id="todo-notes" name="notes" className="form-control" rows={5} aria-label="To-Do notes" placeholder="What needs to be done?" value={notes} onChange={event => setNotes(event.target.value)} />
                    <div className="form-text">To-Dos have no logged time. Confirm one when you're ready to add hours.</div>
                </div>
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-secondary" disabled={saving} onClick={onHide}>Close</button>
                <button type="button" className="btn btn-primary" data-confirm disabled={!isComplete(target, notes) || saving} onClick={submit}>Log To-Do</button>
            </div>
        </>
    );
}

export function NewTodoDialog({ dialog, show, onHide }: DialogProps<NewTodo>) {
    return (
        <AppModal id="newTodoModal" title={`New To-Do for ${formatDayTitle(dialog.date)}`} show={show} onHide={onHide} size="lg" fullscreen="md-down" onEntered={() => focusFirstField('newTodoModal')}>
            <NewTodoForm date={dialog.date} onHide={onHide} />
        </AppModal>
    );
}
