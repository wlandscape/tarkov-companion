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
const names = readdirSync('dist').sort();
if (
  names.join('/') !== 'THIRD_PARTY_LICENSES.md/assets/index.html' ||
  !lstatSync('dist/assets').isDirectory() ||
  !lstatSync('dist/index.html').isFile() ||
  !lstatSync('dist/THIRD_PARTY_LICENSES.md').isFile()
) {
  throw new Error('配信ファイルの構成を確認してください。');
}

const html = readFileSync('dist/index.html', 'utf8');
if (
  !html.includes('Content-Security-Policy') ||
  !html.includes(url + ' ' + url.replace(/^https:/, 'wss:'))
) {
  throw new Error('CSP の接続先が一致しません。');
}

let configured = false;
for (const file of readdirSync('dist/assets', { withFileTypes: true })) {
  if (!file.isFile() || !/^[\w.-]+\.(js|css)$/.test(file.name)) {
    throw new Error('配信対象外の資産を検出しました。');
  }
  if (file.name.endsWith('.js')) {
    const code = readFileSync(join('dist/assets', file.name), 'utf8');
    if (code.includes(url) && code.includes(publishableKey)) configured = true;
  }
}
if (!configured) throw new Error('配信物に公開設定がありません。');
console.log('配信ファイル、CSP、公開設定を確認しました。');
