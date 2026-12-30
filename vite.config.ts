import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // Port 8080 matches the previous dev server, so sessions and preferences saved there carry over.
    server: { port: 8080, strictPort: true, open: true },
    build: { chunkSizeWarningLimit: 700 },
    test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], env: { TZ: 'America/Argentina/Buenos_Aires' } },
});
