import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base: './' is a Global Constraint — the built site must work under any path
// prefix (e.g. victorvuleau.com/vixmix) with no absolute asset paths.
export default defineConfig({
  base: './',
  plugins: [react()],
  assetsInclude: ['**/*.frag', '**/*.vert'],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
