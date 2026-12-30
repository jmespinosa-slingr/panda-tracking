import { gfm } from '@joplin/turndown-plugin-gfm';
import { marked } from 'marked';
import TurndownService from 'turndown';
import { sanitizeHtml } from '@/shared/ui/SafeHtml';

const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-', emDelimiter: '*' });
turndown.use(gfm);
// Markdown has no marks for these, but it accepts them as HTML.
turndown.keep(['u', 'sub', 'sup']);
// Addresses become links as they are, so escaping their underscores would break them.
const escapeText = turndown.escape.bind(turndown);
turndown.escape = text => text.split(/((?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+\.\S+)/).map((part, index) => index % 2 ? part : escapeText(part)).join('');

/** The character next to an element, inside its own paragraph. */
function besides(node: Node, side: 'previousSibling' | 'nextSibling'): string {
    const text = node[side]?.textContent ?? '';
    return (side === 'nextSibling' ? text[0] : text.at(-1)) ?? ' ';
}
const isWord = (character: string | undefined): boolean => /[\p{L}\p{N}]/u.test(character ?? '');
const MARKED = /^(B|STRONG|I|EM|S|DEL)$/;
const isMarked = (node: Node | null): boolean => MARKED.test(node?.nodeName ?? '');
/** Markdown ignores marks between a letter and a symbol, as in `**Note:**text`, or next to others. HTML works there. */
for (const [tags, mark, tag] of [[['strong', 'b'], '**', 'strong'], [['em', 'i'], '*', 'em'], [['del', 's'], '~~', 'del']] as const) {
    turndown.addRule(tag, {
        filter: [...tags],
        replacement: (content, node) => {
            if (!content.trim()) return content;
            const works = !isMarked(node.previousSibling) && !isMarked(node.nextSibling)
                && (isWord(content[0]) || !isWord(besides(node, 'previousSibling'))) && (isWord(content.at(-1)) || !isWord(besides(node, 'nextSibling')));
            return works ? `${mark}${content}${mark}` : `<${tag}>${content}</${tag}>`;
        },
    });
}
// By default it puts three spaces after the marker, which nobody writes by hand.
turndown.addRule('listItem', {
    filter: 'li',
    replacement: (content, node, { bulletListMarker }) => {
        const list = node.parentElement;
        const start = Number(list?.getAttribute('start') ?? 1);
        const marker = list?.tagName === 'OL' ? `${start + [...list.children].indexOf(node)}. ` : `${bulletListMarker} `;
        return `${marker}${content.trim().replace(/\n/g, `\n${' '.repeat(marker.length)}`)}${node.nextSibling ? '\n' : ''}`;
    },
});

/** Solutions keeps descriptions as HTML. */
export const toMarkdown = (html: string): string => turndown.turndown(sanitizeHtml(html));
export const toHtml = (markdown: string): string => sanitizeHtml(marked.parse(markdown, { async: false, gfm: true, breaks: true })).trim();

const parse = (html: string): Document => new DOMParser().parseFromString(html, 'text/html');
const textOf = (html: string): string => (parse(html).body.textContent ?? '').replace(/\s/g, '');

const STYLES: [string, RegExp][] = [
    ['colors', /(^|[\s;-])color\s*:|background/i],
    ['font sizes', /font-(size|family)|font\s*:/i],
    ['alignment', /text-align\s*:\s*(center|right|justify)/i],
];

/** Formatting of a description that would be gone after editing it as Markdown. */
export function lostFormatting(html: string): string[] {
    const { body } = parse(html);
    const styles = [...body.querySelectorAll('[style]')].map(element => element.getAttribute('style') ?? '').join(';');
    const lost = STYLES.filter(([, pattern]) => pattern.test(styles)).map(([name]) => name);
    if (body.querySelector('[colspan]:not([colspan="1"]), [rowspan]:not([rowspan="1"])')) lost.push('merged table cells');
    if (body.querySelector('iframe, video, audio')) lost.push('embedded media');
    if (textOf(sanitizeHtml(html)) !== textOf(toHtml(toMarkdown(html)))) lost.push('the exact form of some text');
    return lost;
}
