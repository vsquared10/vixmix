import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// base: './' is a Global Constraint — the built site must work under any path
// prefix (e.g. victorvuleau.com/vixmix) with no absolute asset paths.
export default defineConfig({
  base: './',
  // Vite copies `publicDir` into dist verbatim, and its default is `public/`
  // — which in this repo is the entire legacy 2017 tree. That shipped
  // keys.json and all 23 retail .otf fonts into every build: a licensing
  // violation and a credential leak, in a directory nobody would think to
  // look at. Every asset this app uses goes through the bundler, so there is
  // nothing to copy.
  publicDir: false,
  plugins: [react()],
  // @react-three/fiber's package `main` is CJS, and resolving it that way
  // pulls three through its deprecated CJS shim. The browser build already
  // takes the ESM entry; this makes the test runner agree.
  resolve: { mainFields: ['module', 'browser', 'jsnext:main', 'main'], dedupe: ['three', 'react'] },
  ssr: { resolve: { mainFields: ['module', 'browser', 'jsnext:main', 'main'] } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    server: {
      // Without this, @react-three/fiber is loaded through its CJS entry under
      // Vitest and three.js prints a deprecation warning on every run.
      // Inlining keeps them on their ESM paths, as in the browser build.
      deps: { inline: ['three', '@react-three/fiber'] },
    },
  },
});
