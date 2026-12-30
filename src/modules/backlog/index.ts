import { lazy } from 'react';
import type { AppModule } from '@/shared/module';

export const backlogModule: AppModule = {
    id: 'backlog',
    page: { path: '/backlog', label: 'Planning', icon: 'bi-kanban', Component: lazy(() => import('./BacklogPage')) },
};
