import { useLast } from '@/shared/hooks/useLast';
import { closeDialog, useTrackingUi } from '../state/ui';
import { DayEntriesDialog } from './DayEntriesDialog';
import { EditEntryDialog } from './EditEntryDialog';
import { EntryDateDialog, RemoveEntryDialog } from './EntryActionDialogs';
import { HelpDialog } from './HelpDialog';
import { NewEntryDialog } from './NewEntryDialog';
import { NewTodoDialog } from './NewTodoDialog';
import { SettingsDialog } from './SettingsDialog';


function CurrentDialog() {
    const open = useTrackingUi(state => state.dialog);
    const dialog = useLast(open);
    if (!dialog) return null;
    const props = { show: open !== null, onHide: closeDialog };
    switch (dialog.type) {
        case 'newEntry': return <NewEntryDialog dialog={dialog} {...props} />;
        case 'newTodo': return <NewTodoDialog dialog={dialog} {...props} />;
        case 'edit': return <EditEntryDialog dialog={dialog} {...props} />;
        case 'remove': return <RemoveEntryDialog dialog={dialog} {...props} />;
        case 'copy':
        case 'move': return <EntryDateDialog dialog={dialog} {...props} />;
        case 'settings': return <SettingsDialog {...props} />;
        case 'help': return <HelpDialog {...props} />;
    }
}

export function Dialogs() {
    return (
        <>
            <DayEntriesDialog />
            <CurrentDialog />
        </>
    );
}
