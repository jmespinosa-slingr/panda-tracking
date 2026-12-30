import { codecs, createPreferences } from './createPreferences';

export type Theme = 'dark' | 'light';

export interface AppPreferences {
    theme: Theme;
    keybindingsEnabled: boolean;
}

const pageTheme: Theme = document.documentElement.getAttribute('data-bs-theme') === 'light' ? 'light' : 'dark';

/** Preferences every tool shares. */
export const useAppPreferences = createPreferences<AppPreferences>({
    theme: codecs.option<Theme>(['dark', 'light'], pageTheme),
    keybindingsEnabled: codecs.boolean(false),
});

useAppPreferences.subscribe(({ theme }, previous) => {
    if (theme !== previous.theme) document.documentElement.setAttribute('data-bs-theme', theme);
});

export function toggleTheme(): void {
    useAppPreferences.setState(({ theme }) => ({ theme: theme === 'dark' ? 'light' : 'dark' }));
}

export function toggleKeybindings(): void {
    useAppPreferences.setState(({ keybindingsEnabled }) => ({ keybindingsEnabled: !keybindingsEnabled }));
}
