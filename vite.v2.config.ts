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
            // The typeface comes from this site, not from a font service.
            const styled = closed.replace(/(?=img-src )/, "font-src 'self'; ");
            if (closed === html || styled === closed)
              throw new Error('CSP not found.');
            return styled;
          },
        },
      },
      {
        // The list only knows scripts from npm. It misses copies and fonts.
        name: 'v2-copied-licenses',
        writeBundle() {
          appendFileSync(
            'dist/v2/THIRD_PARTY_LICENSES.md',
            '\n## tarkov-dev, floor heights and map positions (MIT)\n\n' +
              readFileSync('src/v2/map/tarkov-dev-LICENSE.txt', 'utf8') +
              '\n## IBM Plex Sans JP, web font (OFL-1.1)\n\n' +
              readFileSync(
                'node_modules/@fontsource/ibm-plex-sans-jp/LICENSE',
                'utf8',
              ),
          );
        },
      },
    ],
    build: {
      emptyOutDir: false,
      assetsDir: 'v2/assets',
      // The page policy allows no fonts inside the style sheet.
      assetsInlineLimit: (file: string) =>
        file.endsWith('.woff2') ? false : undefined,
      license: { fileName: 'v2/THIRD_PARTY_LICENSES.md' },
      rolldownOptions: { input: 'v2/index.html' },
    },
  }),
);
