import type { ComponentType } from 'react';

/** What a tool in `src/modules` provides to the app. See the README to add one. */
export interface AppModule {
    id: string;
    /** The page the tool adds, and how the navbar shows it. */
    page?: { path: string; label: string; icon: string; Component: ComponentType };
    /** Button next to the settings menu. Shown even before signing in. */
    NavbarAction?: ComponentType;
    /** Always on screen while signed in, whatever the page. */
    Overlay?: ComponentType;
}
