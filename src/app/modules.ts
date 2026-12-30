import { backlogModule } from '@/modules/backlog';
import { focusModule } from '@/modules/focus';
import { trackingModule } from '@/modules/tracking';
import type { AppModule } from '@/shared/module';

/** Every tool in the app, in navbar order. Add new ones here. */
export const modules: AppModule[] = [trackingModule, backlogModule, focusModule];

export const pages = modules.flatMap(({ id, page }) => page ? [{ id, ...page }] : []);
