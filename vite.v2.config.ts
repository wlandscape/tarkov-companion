import { mergeConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import current from './vite.config.ts';

// Builds the new version into dist/v2 without touching the files of the
// current one. Run it after the current version has been built.
export default defineConfig((env) =>
  mergeConfig(current(env), {
    build: {
      emptyOutDir: false,
      assetsDir: 'v2/assets',
      license: { fileName: 'v2/THIRD_PARTY_LICENSES.md' },
      rolldownOptions: { input: 'v2/index.html' },
    },
  }),
);
