import { describe, expect, it } from 'vitest';
import { lostFormatting, toHtml, toMarkdown } from './markdown';

describe('descriptions as Markdown', () => {
    it('converts both ways', () => {
        const html = '<h2>Goal</h2><p>Keep <strong>this</strong> and <u>that</u></p><ul><li>One<ul><li>Two</li></ul></li></ul><pre><code>a &lt; b</code></pre><table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table><p><a href="https://example.com">link</a></p>';
        const markdown = toMarkdown(html);
        expect(markdown).toContain('## Goal');
        expect(markdown).toContain('**this** and <u>that</u>');
        expect(markdown).toMatch(/\| A +\|/);
        expect(markdown).toContain('- One\n  - Two');
        expect(toMarkdown('<ol><li>One</li><li>Two</li></ol>')).toBe('1. One\n2. Two');
        expect(toMarkdown(toHtml(markdown))).toBe(markdown);
        expect(lostFormatting(html)).toEqual([]);
    });
    it('keeps line breaks', () => {
        expect(toHtml(toMarkdown('<p>one<br>two</p>'))).toMatch(/^<p>one<br>\s*two<\/p>$/);
    });
    it('keeps addresses and marks that Markdown would break', () => {
        for (const html of ['<p>See https://example.com/a_b_c?d=_e and a_b</p>', '<p><strong>Note:</strong>text <del>(old)</del>new</p>', '<p><b>One</b><b>two</b> some_one_x@example.com</p>']) {
            expect(lostFormatting(html)).toEqual([]);
        }
        expect(toHtml(toMarkdown('<p>https://example.com/a_b_c</p>'))).toContain('href="https://example.com/a_b_c"');
        expect(toHtml(toMarkdown('<p><strong>Note:</strong>text</p>'))).toBe('<p><strong>Note:</strong>text</p>');
    });
    it('says what would be lost', () => {
        expect(lostFormatting('<p style="color: red; text-align: center">Hi</p>')).toEqual(['colors', 'alignment']);
        expect(lostFormatting('<table><tr><td colspan="2">Hi</td></tr></table>')).toContain('merged table cells');
    });
    it('never writes anything that could run', () => {
        expect(toHtml('<img src=x onerror="x()"><script>x()</script> [a](javascript:x())')).not.toMatch(/onerror|script/);
    });
});
