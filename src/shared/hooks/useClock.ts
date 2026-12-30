import { useEffect, useState } from 'react';
import { toDateString } from '@/shared/lib/dates';

/** The current time, refreshed every second. */
export function useNow(): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);
    return now;
}

/** Today's date, which rolls over at midnight in a tab left open. */
export function useToday(): string {
    const [today, setToday] = useState(() => toDateString(new Date()));
    useEffect(() => {
        const id = setInterval(() => setToday(toDateString(new Date())), 60_000);
        return () => clearInterval(id);
    }, []);
    return today;
}
