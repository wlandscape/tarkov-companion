import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { loadEnv, mergeConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import { readMode } from './src/services/supabase/settings.ts';
import { pictureHosts, sheetHost } from './src/v2/pictures/hosts.ts';
import { trackerHost } from './src/v2/data/trackerHost.ts';
import current from './vite.config.ts';

/**
 * Rooms pass encrypted messages through the shared server. They stay off until
 * its owner has agreed: V2_ROOMS=on, together with the server's settings.
 */
function roomServer(mode: string) {
  const env = loadEnv(mode, process.cwd(), ['V2_ROOMS', 'VITE_SUPABASE_']);
  const target = readMode(env);
  if (env.V2_ROOMS !== 'on') return null;
  if (!('settings' in target))
    throw new Error('V2_ROOMS=on には共有サーバーの設定が必要です。');
  return target.settings;
}

// The first build writes V1 into dist/v1. Keep it isolated from the V2 assets.
export default defineConfig((env) => {
  const server = roomServer(env.mode);
  return mergeConfig(current(env), {
    define: { __V2_ROOMS__: JSON.stringify(server) },
    plugins: [
      {
        // Trial without login: the page may not reach the data on the shared
        // server. With rooms, it may open the connection for messages.
        name: 'v2-no-server',
        transformIndexHtml: {
          order: 'post' as const,
          handler(html: string) {
            const closed = html.replace(
              /(https:\/\/json\.tarkov\.dev)[^;]*;/,
              '$1 ' +
                [sheetHost, trackerHost].join(' ') +
                (server ? ' ' + server.url.replace(/^http/, 'ws') : '') +
                ';',
            );
            // The typeface comes from this site, not from a font service.
            // Pictures of places stay with their owners, on a few hosts.
            const styled = closed.replace(
              /img-src .*? data:/,
              (own) => "font-src 'self'; " + [own, ...pictureHosts].join(' '),
            );
            if (closed === html || styled === closed)
              throw new Error('CSP not found.');
            return styled;
          },
        },
      },
      {
        // The copy for times without a connection has to know its files.
        name: 'v2-offline',
        writeBundle(_: unknown, bundle: object) {
          const names = Object.keys(bundle).flatMap((n) =>
            n.startsWith('assets/') ? n : [],
          );
          // Fonts come in hundreds of parts, and pictures are large. Both are
          // kept once they have been shown.
          const first = (n: string) => /\.(js|css|svg)$/.test(n);
          const html = readFileSync('dist/index.html', 'utf8');
          // Retire the old, narrower worker after the last old tab closes.
          writeFileSync(
            'dist/v2/sw.js',
            readFileSync('src/v2/offline/retire.js'),
          );
          const page = /assets\/index-[\w-]+\.js/.exec(html)![0];
          writeFileSync(
            'dist/sw.js',
            '// ' +
              createHash('sha256').update(html).digest('hex').slice(0, 16) +
              '\n' +
              readFileSync('src/v2/offline/worker.js', 'utf8').replace(
                '__V2_FILES__',
                JSON.stringify({
                  page,
                  files: [...names.filter(first), 'v2/index.html'],
                  others: names.filter((n) => !first(n)),
                }),
              ),
          );
        },
      },
      {
        // The list only knows scripts from npm. It misses copies and fonts.
        name: 'v2-copied-licenses',
        writeBundle() {
          appendFileSync(
            'dist/THIRD_PARTY_LICENSES.md',
            '\n## tarkov-dev, floor heights and map positions (MIT)\n\n' +
              readFileSync('src/v2/map/tarkov-dev-LICENSE.txt', 'utf8') +
              ['Chakra Petch', 'IBM Plex Sans JP']
                .map(
                  (font) =>
                    `\n## ${font}, web font (OFL-1.1)\n\n` +
                    readFileSync(
                      `node_modules/@fontsource/${font.toLowerCase().replaceAll(' ', '-')}/LICENSE`,
                      'utf8',
                    ),
                )
                .join(''),
          );
        },
      },
    ],
    build: {
      emptyOutDir: false,
      assetsDir: 'assets',
      // The page policy allows neither fonts inside the style sheet nor
      // encrypted pictures inside the script.
      assetsInlineLimit: (file: string) =>
        /\.(woff2|bin)$/.test(file) ? false : undefined,
      license: { fileName: 'THIRD_PARTY_LICENSES.md' },
      rolldownOptions: {
        input: { index: 'index.html', redirect: 'v2/index.html' },
      },
    },
  });
});
