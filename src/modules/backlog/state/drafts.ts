/** Descriptions being written, by task. Closing the editor or opening another task doesn't lose them. */
export const drafts = new Map<string, { text: string; edited: string }>();
