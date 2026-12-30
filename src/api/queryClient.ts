import { QueryClient } from '@tanstack/react-query';

/** Data only reloads when the user asks for it or changes something, as it always has in this app. */
export const queryClient = new QueryClient({
    defaultOptions: {
        queries: { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false },
    },
});
