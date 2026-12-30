import { useAppPreferences } from '@/shared/preferences/appPreferences';
import { useCalendar } from '../hooks/useCalendar';

/** Calendar to choose one weekday. */
export function DatePicker({ onChange }: { onChange: (date: string | null) => void }) {
    const selectedTheme = useAppPreferences(state => state.theme);
    const container = useCalendar({
        onClickDate: self => onChange(self.context.selectedDates[0] ?? null),
        selectionDatesMode: 'single',
        disableWeekdays: [0, 6],
    }, { selectedTheme });
    return <div ref={container} />;
}
