import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import guide from '../src/v2/help/pictures/frames.json' with { type: 'json' };
import { readMode } from '../src/services/supabase/settings.ts';

const mode = readMode({
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
});
if (
  !('settings' in mode) ||
  mode.settings.url !== process.env.SUPABASE_EXPECTED_URL ||
  !mode.settings.url.startsWith('https://')
)
  throw new Error('公開先の設定が不正です。');

const { url, publishableKey } = mode.settings;
const maps = [
  'Customs',
  'Factory',
  'GroundZero',
  'Interchange',
  'Labs',
  'Lighthouse',
  'Reserve',
  'Shoreline',
  'StreetsOfTarkov',
  'Terminal',
  'Woods',
];

const socket = url.replace(/^https:/, 'wss:');

/**
 * V1 stays in v1. The default V2 app has no
 * login and must not know the shared server at all. Only with rooms it knows
 * the address, and its page may open the connection for messages, no other.
 * It may also show pictures that players keep on a few hosts, and read the
 * lists of them, and the progress that a player has at TarkovTracker.
 */
const lists = 'https://docs.google.com https://tarkovtracker.io';
const pictures =
  ' https://lh3.googleusercontent.com https://raw.githubusercontent.com https://i.imgur.com';

function check(
  folder: string,
  others: string[],
  drawings: string[],
  server: 'all' | 'messages' | 'none',
) {
  const names = readdirSync(folder).sort();
  if (
    names.join('/') !==
      ['THIRD_PARTY_LICENSES.md', 'assets', 'index.html', ...others].join(
        '/',
      ) ||
    !lstatSync(join(folder, 'assets')).isDirectory() ||
    !lstatSync(join(folder, 'index.html')).isFile() ||
    !lstatSync(join(folder, 'THIRD_PARTY_LICENSES.md')).isFile()
  ) {
    throw new Error(folder + ' の配信ファイルの構成を確認してください。');
  }

  const html = readFileSync(join(folder, 'index.html'), 'utf8');
  const allowed = /connect-src (?:'|&#39;)self(?:'|&#39;) ([^;]*);/.exec(
    html,
  )?.[1];
  const shown = /img-src (?:'|&#39;)self(?:'|&#39;) blob: data:([^;]*);/.exec(
    html,
  )?.[1];
  const wanted = ['https://json.tarkov.dev'].concat(
    { all: [url, socket], messages: [lists, socket], none: [lists] }[server],
  );
  if (
    !html.includes('Content-Security-Policy') ||
    allowed !== wanted.join(' ') ||
    shown !== (server === 'all' ? '' : pictures)
  ) {
    throw new Error(folder + ' の CSP の接続先が一致しません。');
  }

  let configured = false;
  const found: string[] = [],
    shots: string[] = [];
  for (const file of readdirSync(join(folder, 'assets'), {
    withFileTypes: true,
  })) {
    const drawing = /^([A-Za-z]+)-[\w-]+\.svg$/.exec(file.name)?.[1];
    if (file.isFile() && drawing && drawings.includes(drawing)) {
      found.push(drawing);
      continue;
    }
    if (
      file.isFile() &&
      server !== 'all' &&
      // Pictures of the wiki are only there encrypted.
      /^((ibm-plex-sans-jp|chakra-petch)-[\w-]+\.woff2|icon-[\w-]+\.svg|(index|[0-9a-f]{16})-[\w-]+\.bin)$/.test(
        file.name,
      )
    )
      continue;
    // Pictures of the site itself, which explain how to use it.
    const shot = /^(\w+)-[\w-]+\.webp$/.exec(file.name)?.[1];
    if (file.isFile() && server !== 'all' && shot && shot in guide) {
      shots.push(shot);
      continue;
    }
    if (!file.isFile() || !/^[\w.-]+\.(js|css)$/.test(file.name)) {
      throw new Error(folder + ' で配信対象外の資産を検出しました。');
    }
    if (file.name.endsWith('.js')) {
      const code = readFileSync(join(folder, 'assets', file.name), 'utf8');
      if (
        server === 'none' &&
        (code.includes(url) || code.includes(publishableKey))
      )
        throw new Error(folder + ' に共有サーバーの設定が含まれています。');
      if (code.includes(url) && code.includes(publishableKey))
        configured = true;
    }
  }
  if (found.sort().join('/') !== drawings.join('/'))
    throw new Error(folder + ' の地図画像が一致しません。');
  if (server !== 'all' && shots.length !== Object.keys(guide).length)
    throw new Error(folder + ' の使い方の画像が一致しません。');
  if (server !== 'none' && !configured)
    throw new Error(folder + ' の配信物に公開設定がありません。');
}

check('dist/v1', [], [], 'all');
if (
  readdirSync('dist/v2').sort().join('/') !== 'index.html/sw.js' ||
  !['index.html', 'sw.js'].every((name) =>
    lstatSync(join('dist/v2', name)).isFile(),
  ) ||
  !readFileSync('dist/v2/index.html', 'utf8').includes(
    'Content-Security-Policy',
  ) ||
  !lstatSync('dist/sw.js').isFile()
)
  throw new Error('旧 URL の転送ページと Service Worker を確認してください。');
check(
  'dist',
  ['sw.js', 'v1', 'v2'],
  maps,
  process.env.V2_ROOMS === 'on' ? 'messages' : 'none',
);
console.log('配信ファイル、CSP、公開設定を確認しました。');
