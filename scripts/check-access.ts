import { readMode } from '../src/services/supabase/settings.ts';

// Explicit opt-in only. Do not log headers, response bodies or user identifiers.
async function verify() {
  const mode = readMode({
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  });
  if (
    !('settings' in mode) ||
    mode.settings.url !== process.env.SUPABASE_EXPECTED_URL
  ) {
    throw new Error('対象プロジェクトの接続設定を確認してください。');
  }
  const { url, publishableKey } = mode.settings;
  const read = (path: string) =>
    fetch(url + path, {
      method: 'GET',
      headers: { apikey: publishableKey },
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
  const response = await read('/auth/v1/settings');
  if (!response.ok) throw new Error('Auth 設定を取得できません。');
  const auth = await response.json();
  const ok =
    auth?.disable_signup === true &&
    auth.external?.anonymous_users === false &&
    auth.external?.email === true;
  if (!ok)
    throw new Error(
      '一般登録 OFF、匿名ログイン OFF、メール認証 ON の設定を確認してください。',
    );
  console.log('一般登録 OFF / 匿名ログイン OFF / メール認証 ON');
  for (const target of [
    'rooms',
    'room_members',
    'raid_books',
    'player_positions',
    'rpc/my_access',
    'rpc/list_companion_users',
  ]) {
    const result = await read(
      '/rest/v1/' + target + (target.startsWith('rpc/') ? '' : '?limit=0'),
    );
    if (
      ![401, 403].includes(result.status) ||
      (await result.json())?.code !== '42501'
    ) {
      throw new Error(
        '匿名アクセスの拒否を確認できませんでした。対象 ' + target,
      );
    }
    console.log('匿名アクセス拒否を確認 · ' + target);
  }
}

verify().catch((error: unknown) => {
  console.error(
    error instanceof Error && error.constructor === Error
      ? error.message
      : '通信または応答形式を確認してください。',
  );
  process.exitCode = 1;
});
