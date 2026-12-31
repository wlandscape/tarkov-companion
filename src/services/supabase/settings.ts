export interface SupabaseEnvironment {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

export interface SupabaseSettings {
  url: string;
  publishableKey: string;
}

export type ModeSettings =
  | { mode: 'local' }
  | { mode: 'supabase'; settings: SupabaseSettings }
  | { mode: 'supabase'; error: string };

export function readMode(env: SupabaseEnvironment): ModeSettings {
  const url = env.VITE_SUPABASE_URL?.trim();
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url && !publishableKey) return { mode: 'local' };

  if (
    !url ||
    !publishableKey ||
    !/^sb_publishable_[\w-]+$/.test(publishableKey)
  ) {
    return {
      mode: 'supabase',
      error: 'Supabase URL と公開用キー (sb_publishable_) を設定してください。',
    };
  }

  try {
    const endpoint = new URL(url);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(
      endpoint.hostname,
    );
    if (
      !(
        endpoint.protocol === 'https:' ||
        (loopback && endpoint.protocol === 'http:')
      ) ||
      endpoint.username ||
      endpoint.password ||
      endpoint.pathname !== '/' ||
      endpoint.search ||
      endpoint.hash
    ) {
      throw new Error('Invalid endpoint');
    }
    return {
      mode: 'supabase',
      settings: { url: endpoint.origin, publishableKey },
    };
  } catch {
    return {
      mode: 'supabase',
      error:
        'Supabase URL を確認してください。HTTPS またはローカル HTTP を指定できます。',
    };
  }
}
