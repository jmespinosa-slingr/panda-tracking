import { useQueries, type UseQueryResult } from '@tanstack/react-query';

/** Argentina public holidays by date. */
export type Holidays = ReadonlyMap<string, string>;

async function fetchHolidays(year: number): Promise<Holidays> {
    const response = await fetch(`https://api.argentinadatos.com/v1/feriados/${year}`);
    if (!response.ok) throw new Error(`Holiday API returned ${response.status}`);
    const items: unknown = await response.json();
    if (!Array.isArray(items)) throw new Error('Unexpected holiday API response');
    return new Map((items as Array<{ fecha?: string; nombre?: string }>)
        .flatMap(({ fecha, nombre }) => fecha && nombre ? [[fecha, nombre] as const] : []));
}

export interface HolidayYears {
    holidays: Holidays;
    loading: boolean;
    failed: boolean;
    retry: () => void;
}

/** Defined once so the result keeps its identity between renders while nothing changes. */
const combine = (results: Array<UseQueryResult<Holidays>>): HolidayYears => ({
    holidays: new Map(results.flatMap(result => [...(result.data ?? [])])),
    loading: results.some(result => result.isPending && result.isFetching),
    failed: results.some(result => result.isError && !result.isFetching),
    retry: () => results.forEach(result => { if (result.isError) void result.refetch(); }),
});

/** Holidays for all the given years; empty while disabled. */
export function useHolidays(years: readonly number[], enabled: boolean): HolidayYears {
    return useQueries({
        queries: (enabled ? years : []).map(year => ({
            queryKey: ['holidays', year],
            staleTime: Infinity,
            queryFn: () => fetchHolidays(year),
        })),
        combine,
    });
}
