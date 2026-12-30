import { describe, expect, it } from 'vitest';
import { reviewsOf, storyPoints, type Task } from '@/entities/tasks/model';
import { sanitizeHtml } from '@/shared/ui/SafeHtml';
import { filterTasks } from './filters';

const me = { id: 'me', label: 'Panda' };
const other = { id: 'other', label: 'Red Panda' };
const tasks: Task[] = [
    { id: 'a', number: 1, title: 'Build login', status: 'new', type: 'feature', complexity: 'm', assignees: [me], package: { id: 'k', label: 'Security' } },
    { id: 'b', number: 12, title: 'Fix report', status: 'inReview', type: 'bug', reviewStatus: 'pending', reviewers: [me, other], reviewFeedbacks: [{ reviewer: other, feedback: 'approved' }] },
    { id: 'c', number: 13, title: 'Release 7', status: 'toDo', type: 'release' },
    { id: 'd', number: 14, title: 'Done report', status: 'inReview', complexity: 'xl', reviewStatus: 'approved' },
];
const ids = (search: string, ...filters: Parameters<typeof filterTasks>[2]) => filterTasks(tasks, search, filters, 'me').map(({ id }) => id);

describe('backlog filters', () => {
    it('searches every word in any field', () => {
        expect(ids('')).toEqual(['a', 'b', 'c', 'd']);
        expect(ids('REPORT bug')).toEqual(['b']);
        expect(ids('security')).toEqual(['a']);
        expect(ids('#12')).toEqual(['b']);
    });
    it('combines filters', () => {
        expect(ids('', 'myTasks')).toEqual(['a']);
        expect(ids('', 'missingComplexity')).toEqual(['b']);
        expect(ids('', 'missingLabels', 'myTasks')).toEqual(['a']);
        expect(ids('', 'highPriority')).toEqual([]);
        expect(ids('', 'myTasks', 'missingComplexity')).toEqual([]);
    });
});

it('adds up story points', () => expect(storyPoints(tasks)).toBe(11));

it('treats reviewers without feedback as pending', () => {
    expect(reviewsOf(tasks[1]!).map(({ feedback }) => feedback)).toEqual(['pending', 'approved']);
});

it('removes dangerous HTML and keeps formatting', () => {
    expect(sanitizeHtml('<p onclick="x()" style="position:fixed" class="modal">Hi <b>you</b><script>x()</script><img src="x" onerror="x()"></p>'))
        .toBe('<p>Hi <b>you</b><img src="x"></p>');
    expect(sanitizeHtml('<a href="javascript:x()">a</a><form><input></form>')).not.toMatch(/javascript|form|input/);
    expect(sanitizeHtml('<a href="https://example.com">a</a>')).toContain('rel="noopener noreferrer"');
});
