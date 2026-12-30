import { queryOptions } from '@tanstack/react-query';
import type { Ref } from '../types';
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

export interface Member extends Ref { role?: string }

export const projectMembersQuery = (id: string) => queryOptions({
    queryKey: ['projects', id, 'members'],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Member[]> => {
        const { members } = await solutions.get<{ members?: { user?: Ref | null; role?: string }[] }>(`/data/projects/${id}`);
        return (members ?? []).flatMap(({ user, role }) => user ? [{ id: user.id, label: user.label, role }] : [])
            .sort((a, b) => a.label.localeCompare(b.label));
    },
});
