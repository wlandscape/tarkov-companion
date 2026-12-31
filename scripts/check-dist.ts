import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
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
  'Lighthouse',
  'Reserve',
  'Shoreline',
  'StreetsOfTarkov',
  'Terminal',
  'Woods',
];

/**
 * The current version is at the top, and the new one in v2. During the trial
 * without login the new one must not know the shared server at all.
 */
function check(
  folder: string,
  others: string[],
  drawings: string[],
  shared: boolean,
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
  const wanted = ['https://json.tarkov.dev'].concat(
    shared ? [url, url.replace(/^https:/, 'wss:')] : [],
  );
  if (
    !html.includes('Content-Security-Policy') ||
    allowed !== wanted.join(' ')
  ) {
    throw new Error(folder + ' の CSP の接続先が一致しません。');
  }

  let configured = false;
  const found: string[] = [];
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
      !shared &&
      /^ibm-plex-sans-jp-[\w-]+\.woff2$/.test(file.name)
    )
      continue;
    if (!file.isFile() || !/^[\w.-]+\.(js|css)$/.test(file.name)) {
      throw new Error(folder + ' で配信対象外の資産を検出しました。');
    }
    if (file.name.endsWith('.js')) {
      const code = readFileSync(join(folder, 'assets', file.name), 'utf8');
      if (!shared && (code.includes(url) || code.includes(publishableKey)))
        throw new Error(folder + ' に共有サーバーの設定が含まれています。');
      if (code.includes(url) && code.includes(publishableKey))
        configured = true;
    }
  }
  if (found.sort().join('/') !== drawings.join('/'))
    throw new Error(folder + ' の地図画像が一致しません。');
  if (shared && !configured)
    throw new Error(folder + ' の配信物に公開設定がありません。');
}

check('dist', ['v2'], [], true);
check('dist/v2', [], maps, false);
console.log('配信ファイル、CSP、公開設定を確認しました。');
