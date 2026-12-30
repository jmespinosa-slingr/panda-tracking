interface ImportMetaEnv {
    /** Solutions environment to use instead of `prod`. */
    readonly VITE_SOLUTIONS_ENV?: string;
}

declare module '@joplin/turndown-plugin-gfm' {
    import type { Plugin } from 'turndown';
    export const gfm: Plugin;
}
