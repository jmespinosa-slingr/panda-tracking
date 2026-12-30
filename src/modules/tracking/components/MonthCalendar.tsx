import type { Range } from 'vanilla-calendar-pro';
import { useAppPreferences } from '@/shared/preferences/appPreferences';
import { useCalendar } from '../hooks/useCalendar';
import { showMonth, useTrackingUi } from '../state/ui';

/** Month picker that decides which month the dashboard shows. */
export function MonthCalendar() {
    const selectedTheme = useAppPreferences(state => state.theme);
    const selectedYear = useTrackingUi(state => state.year);
    const selectedMonth = useTrackingUi(state => state.month) as Range<12>;
    const container = useCalendar({
        type: 'month',
        onClickMonth: self => showMonth(useTrackingUi.getState().year, self.context.selectedMonth),
        onClickYear: self => showMonth(self.context.selectedYear, useTrackingUi.getState().month),
    }, { selectedMonth, selectedYear, selectedTheme });

    return <div id="calendar" ref={container} />;
}
