import { lazy } from 'react';
import type { AppModule } from '@/shared/module';

export const backlogModule: AppModule = {
    id: 'backlog',
    page: { path: '/backlog', label: 'Backlog', icon: 'bi-list-task', Component: lazy(() => import('./BacklogPage')) },
};
