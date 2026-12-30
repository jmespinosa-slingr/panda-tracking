import './tracking.css';
import { lazy } from 'react';
import type { AppModule } from '@/shared/module';
import { TimerPanel } from './components/TimerPanel';

export const trackingModule: AppModule = {
    id: 'tracking',
    page: { path: '/', label: 'Time tracking', icon: 'bi-calendar-week', Component: lazy(() => import('./TrackingPage')) },
    Overlay: TimerPanel,
};
