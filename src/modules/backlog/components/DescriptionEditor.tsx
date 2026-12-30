import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { markdown } from '@codemirror/lang-markdown';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { keymap } from '@codemirror/view';
import { vim } from '@replit/codemirror-vim';
import { basicSetup, EditorView } from 'codemirror';
import { DescriptionChangedError, saveDescription } from '@/entities/tasks/api';
import { useAppPreferences } from '@/shared/preferences/appPreferences';
import { CheckField } from '@/shared/ui/CheckField';
import { SafeHtml } from '@/shared/ui/SafeHtml';
import { addToast } from '@/shared/ui/toasts';
import { lostFormatting, toHtml, toMarkdown } from '../model/markdown';
import { drafts } from '../state/drafts';
import { setBacklogPreferences, useBacklogPreferences } from '../state/preferences';

/** Edits a description as Markdown. What isn't changed is never saved, since converting it could alter it. */
export default function DescriptionEditor({ taskId, html, onClose }: { taskId: string; html: string; onClose: () => void }) {
    const [draft] = useState(() => drafts.get(taskId));
    // A draft remembers the description it started from, to notice when someone else changed it.
    const edited = draft?.edited ?? html;
    const original = useMemo(() => toMarkdown(edited), [edited]);
    const lost = useMemo(() => lostFormatting(edited), [edited]);
    const [text, setText] = useState(draft?.text ?? original);
    const [preview, setPreview] = useState(false);
    const [saving, setSaving] = useState(false);
    const dark = useAppPreferences(state => state.theme === 'dark');
    const vimKeys = useBacklogPreferences(state => state.vimKeys);
    const box = useRef<HTMLDivElement>(null);
    const view = useRef<EditorView>(null);
    const [look] = useState(() => new Compartment());
    const [keys] = useState(() => new Compartment());
    const changed = text !== original;

    const update = (value: string) => {
        setText(value);
        if (value === original) drafts.delete(taskId);
        else drafts.set(taskId, { text: value, edited });
    };
    const save = async () => {
        if (!changed || saving) return;
        setSaving(true);
        try {
            await saveDescription(taskId, toHtml(text), edited);
            drafts.delete(taskId);
            onClose();
        } catch (error) {
            console.error('Could not save the description:', error);
            addToast(error instanceof DescriptionChangedError
                ? 'Someone else changed this description after you opened it. Copy your text, then discard and edit again.'
                : 'Could not save the description. Your text is still here.', 'error');
            setSaving(false);
        }
    };
    const onUpdate = useEffectEvent(update);
    const onSave = useEffectEvent(() => { void save(); });
    const setup = useEffectEvent(() => ({ doc: text, look: dark ? oneDark : [], keys: vimKeys ? vim() : [] }));

    useEffect(() => {
        const start = setup();
        const editor = new EditorView({
            parent: box.current!,
            state: EditorState.create({
                doc: start.doc,
                extensions: [
                    keys.of(start.keys),
                    Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { onSave(); return true; } }])),
                    basicSetup, markdown(), EditorView.lineWrapping, look.of(start.look),
                    EditorView.contentAttributes.of({ 'aria-label': 'Description in Markdown' }),
                    EditorView.updateListener.of(({ docChanged, state }) => { if (docChanged) onUpdate(state.doc.toString()); }),
                ],
            }),
        });
        view.current = editor;
        editor.focus();
        return () => editor.destroy();
    }, [keys, look]);
    useEffect(() => view.current?.dispatch({ effects: look.reconfigure(dark ? oneDark : []) }), [dark, look]);
    useEffect(() => view.current?.dispatch({ effects: keys.reconfigure(vimKeys ? vim() : []) }), [vimKeys, keys]);

    return (
        <>
            <div className="modal-body description-editor">
                {lost.length > 0 && <div className="alert alert-warning small py-2 mb-2" role="alert">Markdown can't keep everything in this description. If you save changes, this is lost: {lost.join(', ')}.</div>}
                <div ref={box} hidden={preview} />
                {preview && <div className="description-preview border rounded p-3"><SafeHtml html={toHtml(text)} /></div>}
            </div>
            <div className="modal-footer">
                <div className="me-auto"><CheckField id="vimKeys" isSwitch label="Vim keys" labelClassName="small" checked={vimKeys} onChange={value => setBacklogPreferences({ vimKeys: value })} /></div>
                {changed && <button type="button" className="btn btn-outline-danger" onClick={() => { drafts.delete(taskId); onClose(); }}>Discard changes</button>}
                <button type="button" className="btn btn-outline-secondary" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Write' : 'Preview'}</button>
                <button type="button" className="btn btn-secondary" title={changed ? 'Your changes stay here until you save or discard them' : undefined} onClick={onClose}>Close</button>
                <button type="button" className="btn btn-primary" disabled={!changed || saving} title="Ctrl+Enter" onClick={() => void save()}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
        </>
    );
}
