import { appendFileSync, readFileSync } from 'node:fs';
import { loadEnv, mergeConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import { readMode } from './src/services/supabase/settings.ts';
import { pictureHosts, sheetHost } from './src/v2/pictures/hosts.ts';
import { trackerHosts } from './src/v2/data/trackerHosts.ts';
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

// Builds the new version into dist/v2 without touching the files of the
// current one. Run it after the current version has been built.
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
                [sheetHost, ...trackerHosts].join(' ') +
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
      // The page policy allows neither fonts inside the style sheet nor
      // encrypted pictures inside the script.
      assetsInlineLimit: (file: string) =>
        /\.(woff2|bin)$/.test(file) ? false : undefined,
      license: { fileName: 'v2/THIRD_PARTY_LICENSES.md' },
      rolldownOptions: { input: 'v2/index.html' },
    },
  });
});
