import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Absolute under the deployment prefix, not './'.
//
// Relative asset URLs resolve against the DIRECTORY of the page URL, so they
// only work when the page ends in a slash. Guaranteeing that needed a redirect
// from /vixmix to /vixmix/ in the portfolio — and Next matches
// `source: "/vixmix"` against `/vixmix/` as well, so the slashed URL hit that
// redirect and was sent to itself. A live redirect loop, 50 hops deep.
//
// Prefixing the assets makes the trailing slash irrelevant instead: /vixmix
// and /vixmix/ both render, the portfolio needs one rewrite rule and no
// site-wide trailing-slash flag, and the loop cannot be expressed at all.
//
// The cost is that the build is pinned to this path, so the project's own
// *.vercel.app origin no longer renders it at the root. That origin is only
// ever the rewrite target; `npm run dev` and the path-prefix check in
// DEPLOY.md remain the ways to look at the thing directly.
export default defineConfig({
  base: '/vixmix/',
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
