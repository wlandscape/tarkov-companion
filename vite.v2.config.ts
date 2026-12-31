import { appendFileSync, readFileSync } from 'node:fs';
import { mergeConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import current from './vite.config.ts';

// Builds the new version into dist/v2 without touching the files of the
// current one. Run it after the current version has been built.
export default defineConfig((env) =>
  mergeConfig(current(env), {
    plugins: [
      {
        // Trial without login: the page may not reach the shared server.
        name: 'v2-no-server',
        transformIndexHtml: {
          order: 'post' as const,
          handler(html: string) {
            const closed = html.replace(
              /(https:\/\/json\.tarkov\.dev)[^;]*;/,
              '$1;',
            );
            if (closed === html) throw new Error('CSP not found.');
            return closed;
          },
        },
      },
      {
        // The list only knows npm packages. The floor heights are copied.
        name: 'v2-copied-licenses',
        writeBundle() {
          appendFileSync(
            'dist/v2/THIRD_PARTY_LICENSES.md',
            '\n## tarkov-dev, floor heights and map positions (MIT)\n\n' +
              readFileSync('src/v2/map/tarkov-dev-LICENSE.txt', 'utf8'),
          );
        },
      },
    ],
    build: {
      emptyOutDir: false,
      assetsDir: 'v2/assets',
      license: { fileName: 'v2/THIRD_PARTY_LICENSES.md' },
      rolldownOptions: { input: 'v2/index.html' },
    },
  }),
);
