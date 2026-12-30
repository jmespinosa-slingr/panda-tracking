import { queryOptions } from '@tanstack/react-query';
import { solutions } from '@/api/client';
import { currentUserId } from '@/api/session';

export interface Project { id: string; name: string }

export const projectsQuery = queryOptions({
    queryKey: ['projects'],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Project[]> => {
        const items = await solutions.list<{ id: string; label?: string; name?: string }>('projects', {
            'members.user': currentUserId(), _sortField: 'name', _sortType: 'asc',
        });
        return items.map(item => ({ id: item.id, name: item.label || item.name || 'Unnamed project' }));
    },
});
