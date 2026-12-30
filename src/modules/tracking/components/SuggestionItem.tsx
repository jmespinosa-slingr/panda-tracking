import type { Suggestion } from '../model/suggestions';
import { dismissSuggestion } from '../state/suggestions';
import { openDialog, useTrackingUi } from '../state/ui';

export function SuggestionItem({ suggestion }: { suggestion: Suggestion }) {
    const saving = useTrackingUi(state => state.saving);
    const { targetName } = suggestion;
    return (
        <li className="list-group-item px-0 suggested-entry">
            <div className="d-flex justify-content-between align-items-center">
                <div>
                    <div className="fw-bold">
                        <i className="bi bi-lightbulb-fill text-warning me-2" title="Suggested entry" aria-label="Suggested entry" />{' '}
                        <span>{suggestion.projectName}</span> <span className="text-muted small ms-2">{targetName}</span>
                    </div>
                </div>
                <div className="d-flex align-items-center flex-shrink-0">
                    <i className="bi bi-stopwatch me-1" aria-hidden="true" /><strong>1h</strong>
                </div>
            </div>
            <div className="d-flex justify-content-between align-items-start mt-2">
                <p style={{ whiteSpace: 'pre-wrap' }} className="text-muted small mb-0 me-3">{suggestion.note}</p>
                <div className="flex-shrink-0">
                    <div className="btn-group btn-group-sm" role="group" aria-label={`Actions for suggestion ${targetName}`}>
                        <button type="button" className="btn btn-outline-success" disabled={saving} title={`Log one hour for ${targetName}`} aria-label={`Log one hour for ${targetName}`} onClick={() => openDialog({ type: 'newEntry', date: suggestion.date, suggestion })}>
                            <i className="bi bi-plus-circle" aria-hidden="true" />
                        </button>
                        <button type="button" className="btn btn-outline-secondary" disabled={saving} title={`Discard suggestion for ${targetName}`} aria-label={`Discard suggestion for ${targetName}`} onClick={() => dismissSuggestion(suggestion)}>
                            <i className="bi bi-x-circle" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </div>
        </li>
    );
}
