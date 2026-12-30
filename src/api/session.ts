import { create } from 'zustand';
import { readStored, writeStored } from '@/shared/preferences/createPreferences';
import { addToast } from '@/shared/ui/toasts';
import { AuthError, solutions } from './client';
import { queryClient } from './queryClient';

export interface User { id: string; firstName?: string; label?: string; email?: string }

interface Session {
    user: User | null;
    /** True while signing in or checking a saved session. */
    pending: boolean;
}

export const useSession = create<Session>()(() => ({ user: null, pending: false }));

export const storedEmail = (): string => readStored('email') ?? '';

function forgetToken(): void {
    solutions.token = null;
    writeStored('token', null);
}

function signedIn(user: User): void {
    useSession.setState({ user });
    addToast('Logged in');
}

/** Resumes the session saved in this browser, if there is one. */
export async function restoreSession(): Promise<void> {
    const token = readStored('token');
    if (!token) return;
    solutions.token = token;
    useSession.setState({ pending: true });
    try {
        signedIn(await solutions.get<User>('/users/current'));
    } catch (error) {
        console.warn('Could not resume the saved session:', error);
        if (error instanceof AuthError) {
            forgetToken();
            addToast('Your saved session expired. Please sign in again.', 'warning');
        } else {
            addToast('Could not reach Solutions. Your saved session is kept; check your connection and retry.', 'error');
        }
    } finally {
        useSession.setState({ pending: false });
    }
}

export async function login(email: string, password: string): Promise<void> {
    useSession.setState({ pending: true });
    solutions.token = null;
    try {
        const token = await solutions.login(email, password);
        const user = await solutions.get<User>('/users/current');
        writeStored('email', email);
        writeStored('token', token);
        signedIn(user);
    } catch (error) {
        console.error('Login failed:', error);
        forgetToken();
        addToast(error instanceof TypeError
            ? 'Could not connect to Solutions. Check your connection and try again.'
            : error instanceof AuthError
                ? 'Your session could not be verified. Please sign in again.'
                : 'Login failed. Check your credentials and try again.', 'error');
    } finally {
        useSession.setState({ pending: false });
    }
}

function endSession(): void {
    forgetToken();
    useSession.setState({ user: null });
    queryClient.clear();
}

export function logout(): void {
    if (solutions.token) solutions.post('/auth/logout').catch(() => {});
    endSession();
    addToast('Logged out successfully.', 'success');
}

/** Signs out when any request that loads data is rejected because the session is no longer valid. */
queryClient.getQueryCache().subscribe(event => {
    if (event.type !== 'updated' || event.action.type !== 'error') return;
    if (!(event.action.error instanceof AuthError) || !useSession.getState().user) return;
    endSession();
    addToast('Your session expired. Please log in again.', 'warning');
});

/** The signed-in user's id. Only call it from code that runs behind the login screen. */
export function currentUserId(): string {
    const { user } = useSession.getState();
    if (!user) throw new AuthError('Not logged in');
    return user.id;
}
